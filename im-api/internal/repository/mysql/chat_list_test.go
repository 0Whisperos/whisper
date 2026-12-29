package mysql

import (
	"strings"
	"testing"

	"github.com/0Whisperos/whisper/im-server/internal/model/entity"
	mysqlDriver "gorm.io/driver/mysql"
	"gorm.io/gorm"
)

// Render GORM's actual MySQL query with fixed test inputs and no connection.
func renderListQuery(t *testing.T, query func(*gorm.DB) *gorm.DB) string {
	t.Helper()
	db, err := gorm.Open(mysqlDriver.New(mysqlDriver.Config{
		DSN: "test@tcp(127.0.0.1:1)/fixture", SkipInitializeWithVersion: true,
	}), &gorm.Config{DisableAutomaticPing: true, DryRun: true})
	if err != nil {
		t.Fatal(err)
	}
	conn, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = conn.Close() })
	sql := db.ToSQL(query)
	if !strings.HasPrefix(sql, "SELECT ") || strings.Contains(sql, "?") {
		t.Fatalf("invalid SQL: %s", sql)
	}
	return strings.Join(strings.Fields(sql), " ")
}

func requirePredicates(t *testing.T, sql string, predicates ...string) {
	t.Helper()
	for _, predicate := range predicates {
		if !strings.Contains(sql, predicate) {
			t.Fatalf("missing %q in MySQL query %s", predicate, sql)
		}
	}
}

func TestVisibleAvatarsIncludesRejectedApplicationsInBothDirections(t *testing.T) {
	// 测试目标：验证授权只覆盖当前用户的有效好友和收发申请，包含双方的已拒绝记录。
	// 构造方法：构造 1 的好友、各状态申请和第三方的申请，执行正式批量权限查询。
	// 输入数据：目标 2–10，其中 8 是第三方、9 仅有过期好友关系、10 无头像，11 是未请求的好友。
	// 预期行为：仅返回有效好友 2 及待处理、通过和已拒绝的申请对方 3–7。
	const fixture = `
CREATE TEMPORARY TABLE users(id INTEGER PRIMARY KEY,avatar_object_key TEXT);
INSERT INTO users VALUES(2,'friend'),(3,'outgoing'),(4,'incoming'),(5,'rejected-out'),(6,'rejected-in'),(7,'accepted'),(8,'unrelated'),(9,'removed'),(10,NULL),(11,'other');
CREATE TEMPORARY TABLE friendships(user_id INTEGER,friend_user_id INTEGER,friendship_state TEXT);
INSERT INTO friendships VALUES(1,2,'active'),(1,9,'removed'),(1,10,'active'),(1,11,'active'),(2,8,'active');
CREATE TEMPORARY TABLE friend_requests(sender_user_id INTEGER,recipient_user_id INTEGER,status TEXT);
INSERT INTO friend_requests VALUES(1,3,'pending'),(4,1,'pending'),(1,5,'rejected'),(6,1,'rejected'),(7,1,'accepted'),(8,2,'rejected');
CREATE TEMPORARY TABLE incoming_requests AS SELECT * FROM friend_requests;`
	sql := renderListQuery(t, func(db *gorm.DB) *gorm.DB {
		return visibleAvatarsQuery(db, 1, []uint64{2, 3, 4, 5, 6, 7, 8, 9, 10}).Order("u.id").Find(&[]entity.User{})
	})
	requirePredicates(t, sql,
		"SELECT u.id, u.avatar_object_key", "u.id IN (2,3,4,5,6,7,8,9,10)", "u.avatar_object_key IS NOT NULL",
		"f.user_id = 1 AND f.friend_user_id = u.id AND f.friendship_state = 'active'",
		"OR EXISTS (SELECT 1 FROM friend_requests r WHERE r.sender_user_id = 1 AND r.recipient_user_id = u.id)",
		"OR EXISTS (SELECT 1 FROM friend_requests r WHERE r.recipient_user_id = 1 AND r.sender_user_id = u.id)")
	if strings.Contains(sql, "r.status") {
		t.Fatalf("a request status must not hide an avatar: %s", sql)
	}
	checkMySQLFixture(t, fixture, sql, "2|friend\n3|outgoing\n4|incoming\n5|rejected-out\n6|rejected-in\n7|accepted")
}

const unreadFixture = `
CREATE TEMPORARY TABLE conversations(id INTEGER PRIMARY KEY, conversation_type TEXT);
INSERT INTO conversations VALUES(10,'direct'),(11,'direct'),(12,'direct'),(13,'direct'),(14,'direct'),(15,'group'),(16,'direct'),(17,'direct');
CREATE TEMPORARY TABLE friendships(user_id INTEGER,friend_user_id INTEGER,friendship_state TEXT);
INSERT INTO friendships VALUES(1,2,'active'),(1,3,'active'),(1,4,'active'),(1,5,'removed'),(1,6,'active'),(1,7,'active'),(1,8,'active');
CREATE TEMPORARY TABLE conversation_members(conversation_id INTEGER,user_id INTEGER,member_state TEXT);
INSERT INTO conversation_members VALUES(10,1,'active'),(10,2,'active'),(11,1,'active'),(11,3,'active'),(12,1,'active'),(12,4,'active'),(13,1,'active'),(13,5,'active'),(14,1,'left'),(14,6,'active'),(15,1,'active'),(15,7,'active'),(16,1,'active'),(16,8,'left'),(17,1,'active'),(17,2,'active');
CREATE TEMPORARY TABLE peer_members AS SELECT * FROM conversation_members;
CREATE TEMPORARY TABLE conversation_member_cursors(conversation_id INTEGER,user_id INTEGER,read_seq INTEGER);
INSERT INTO conversation_member_cursors VALUES(10,1,2),(10,2,5),(11,3,99);
CREATE TEMPORARY TABLE messages(conversation_id INTEGER,conversation_seq INTEGER,sender_user_id INTEGER,recalled_at TEXT);
INSERT INTO messages VALUES(10,1,2,NULL),(10,2,2,NULL),(10,3,2,NULL),(10,4,1,NULL),(10,5,2,'2026-01-01'),(10,6,2,NULL),(11,1,3,NULL),(17,1,2,NULL);`

func TestUnreadCountsRespectMembershipAndCursors(t *testing.T) {
	// 测试目标：核对未读数、空会话、未建游标和会话可见范围，不按序号差估算。
	// 构造方法：执行正式计数 SQL，混入已读、己方、撤回、空会话和无权会话。
	// 输入数据：用户 1，10 已读至 2，11 本人无游标，12 为空，13–17 分别无效、群聊或重复私聊。
	// 预期行为：只返回会话 10、11、12，计数分别为 2、1、0，选择与好友列表相同的首个单聊。
	sql := renderListQuery(t, func(db *gorm.DB) *gorm.DB {
		return unreadCountsQuery(db, 1, nil).Find(&[]entity.ConversationUnreadCount{})
	})
	requirePredicates(t, sql,
		"SELECT visible.conversation_id, COUNT(m.conversation_seq) AS unread_count",
		"MIN(c.id) AS conversation_id", "c.conversation_type = 'direct'",
		"me.user_id = 1 AND me.member_state = 'active'", "peer.user_id <> me.user_id AND peer.member_state = 'active'",
		"f.user_id = me.user_id AND f.friend_user_id = peer.user_id AND f.friendship_state = 'active'",
		"LEFT JOIN conversation_member_cursors mc ON mc.conversation_id = visible.conversation_id AND mc.user_id = 1",
		"LEFT JOIN messages m ON m.conversation_id = visible.conversation_id AND m.conversation_seq > COALESCE(mc.read_seq, 0)",
		"m.sender_user_id = visible.peer_id AND m.recalled_at IS NULL")
	if strings.Contains(sql, "conversation_id IN") || strings.Contains(sql, "m.content") {
		t.Fatalf("unexpected filter or message content: %s", sql)
	}
	checkMySQLFixture(t, unreadFixture, sql, "10|2\n11|1\n12|0")
}

func TestUnreadCountsFilterNeverExpandsVisibility(t *testing.T) {
	// 测试目标：按会话刷新时仍校验完整的可见关系，重复 ID 不使计数翻倍。
	// 构造方法：对相同的私聊、重复会话和已退出的会话进行联合过滤。
	// 输入数据：用户 1 请求 10、10、14、17 和不存在的 99。
	// 预期行为：仅返回合法会话 10，未读仍为 2。
	sql := renderListQuery(t, func(db *gorm.DB) *gorm.DB {
		return unreadCountsQuery(db, 1, []uint64{10, 10, 14, 17, 99}).Find(&[]entity.ConversationUnreadCount{})
	})
	requirePredicates(t, sql, "me.user_id = 1 AND me.member_state = 'active'", "WHERE visible.conversation_id IN (10,10,14,17,99)")
	checkMySQLFixture(t, unreadFixture, sql, "10|2")
}
