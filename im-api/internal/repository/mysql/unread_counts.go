package mysql

import (
	"context"
	"fmt"

	"github.com/0Whisperos/whisper/im-server/internal/global"
	"github.com/0Whisperos/whisper/im-server/internal/model/entity"
	"gorm.io/gorm"
)

func unreadCountsQuery(db *gorm.DB, viewer uint64, conversationIDs []uint64) *gorm.DB {
	// Match FindDirectConversationID even if a pair has more than one
	// conversation. Apply the optional ID filter after that choice.
	visible := db.Session(&gorm.Session{NewDB: true}).Table("conversation_members AS me").
		Select("MIN(c.id) AS conversation_id, peer.user_id AS peer_id").
		Joins("JOIN conversations c ON c.id = me.conversation_id AND c.conversation_type = 'direct'").
		Joins("JOIN conversation_members peer ON peer.conversation_id = c.id AND peer.user_id <> me.user_id AND peer.member_state = 'active'").
		Joins("JOIN friendships f ON f.user_id = me.user_id AND f.friend_user_id = peer.user_id AND f.friendship_state = 'active'").
		Where("me.user_id = ? AND me.member_state = 'active'", viewer).
		Group("peer.user_id")
	// Filter in the JOIN, not the WHERE clause, to keep explicit zero counts.
	query := db.Table("(?) AS visible", visible).
		Select("visible.conversation_id, COUNT(m.conversation_seq) AS unread_count").
		Joins("LEFT JOIN conversation_member_cursors mc ON mc.conversation_id = visible.conversation_id AND mc.user_id = ?", viewer).
		Joins(`LEFT JOIN messages m ON m.conversation_id = visible.conversation_id
			AND m.conversation_seq > COALESCE(mc.read_seq, 0)
			AND m.sender_user_id = visible.peer_id AND m.recalled_at IS NULL`).
		Group("visible.conversation_id").
		Order("visible.conversation_id ASC")
	if len(conversationIDs) != 0 {
		query = query.Where("visible.conversation_id IN ?", conversationIDs)
	}
	return query
}

func ListUnreadCounts(ctx context.Context, viewer uint64, conversationIDs []uint64) ([]entity.ConversationUnreadCount, error) {
	if global.MysqlDB == nil {
		return nil, ErrNotInitialized
	}
	var counts []entity.ConversationUnreadCount
	if err := unreadCountsQuery(global.MysqlDB.WithContext(ctx), viewer, conversationIDs).Find(&counts).Error; err != nil {
		return nil, fmt.Errorf("query conversation unread counts: %w", err)
	}
	return counts, nil
}
