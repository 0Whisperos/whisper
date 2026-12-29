package handler

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/0Whisperos/whisper/im-server/internal/model/entity"
	"github.com/0Whisperos/whisper/im-server/internal/service/profile"
	"github.com/0Whisperos/whisper/im-server/internal/storage"
	"github.com/gin-gonic/gin"
)

func listRequest(method, path, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	engine := gin.New()
	engine.Use(func(c *gin.Context) { c.Set("authenticated_user_id", uint64(1)) })
	engine.POST("/avatars/download-authorizations", AuthorizeAvatarDownloads)
	engine.GET("/users/by-account/:account", SearchUserByAccount)
	engine.GET("/conversations/unread-counts", ConversationUnreadCounts)
	rec := httptest.NewRecorder()
	engine.ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
	return rec
}

func sampleDownload() profile.DownloadAuthorization {
	return profile.DownloadAuthorization{ObjectKey: "key", PresignedRequest: storage.PresignedRequest{
		URL: "https://storage/photo", ExpiresAt: time.Unix(100, 0).UTC(),
	}}
}

func TestBatchAvatarWireFormat(t *testing.T) {
	// 测试目标：验证批量头像字段、当前请求身份与有效期序列化。
	// 构造方法：挂载已登录用户 1 的接口，替换授权服务并核对输入，返回用户 2 的签名。
	// 输入数据：用户 2、头像 key，以及伪造的请求人 9。
	// 预期行为：只按中间件用户 1 请求，响应包含扁平授权项且禁止 HTTP 缓存。
	old := authorizeAvatarDownloads
	t.Cleanup(func() { authorizeAvatarDownloads = old })
	authorizeAvatarDownloads = func(_ context.Context, viewer uint64, targets []profile.AvatarTarget) ([]profile.UserAvatarDownload, error) {
		if viewer != 1 || !reflect.DeepEqual(targets, []profile.AvatarTarget{{UserID: 2, ObjectKey: "key"}}) {
			t.Fatalf("%d %+v", viewer, targets)
		}
		return []profile.UserAvatarDownload{{UserID: 2, DownloadAuthorization: sampleDownload()}}, nil
	}
	rec := listRequest(http.MethodPost, "/avatars/download-authorizations", `{"user_id":9,"avatars":[{"user_id":2,"avatar_object_key":"key"}]}`)
	want := `{"avatars":[{"user_id":2,"object_key":"key","download_url":"https://storage/photo","expires_at":"1970-01-01T00:01:40Z"}]}`
	if rec.Code != 200 || rec.Body.String() != want || !strings.Contains(rec.Header().Get("Cache-Control"), "no-store") {
		t.Fatalf("response=%d %s", rec.Code, rec.Body)
	}
}

func TestSearchIncludesOnlyExactResultAvatar(t *testing.T) {
	// 测试目标：精确账号搜索陌生人时也可见头像，且只能为查询结果的数据库标识签名。
	// 构造方法：注入账号查询结果和对象签名操作，检查 URL 附带的其他 key 被忽略。
	// 输入数据：完整账号 00100002、结果用户 2 的 key、伪造的查询参数 other。
	// 预期行为：保留用户资料，新增 avatar_download_authorization，包含结果的原始 key。
	oldFind, oldSign := searchByAccount, signSearchAvatar
	t.Cleanup(func() { searchByAccount, signSearchAvatar = oldFind, oldSign })
	key := "key"
	searchByAccount = func(account string) (entity.User, error) {
		if account != "00100002" {
			t.Fatalf("account=%s", account)
		}
		return entity.User{ID: 2, Account: account, Nickname: "小明", AvatarObjectKey: &key}, nil
	}
	signSearchAvatar = func(_ context.Context, user entity.User) (profile.DownloadAuthorization, error) {
		if user.ID != 2 || user.AvatarObjectKey == nil || *user.AvatarObjectKey != "key" {
			t.Fatalf("user=%v", user)
		}
		return sampleDownload(), nil
	}
	rec := listRequest(http.MethodGet, "/users/by-account/00100002?avatar_object_key=other", "")
	want := `{"user_id":2,"account":"00100002","nickname":"小明","signature":"","avatar_object_key":"key","avatar_download_authorization":{"object_key":"key","download_url":"https://storage/photo","expires_at":"1970-01-01T00:01:40Z"}}`
	if rec.Code != 200 || rec.Body.String() != want || !strings.Contains(rec.Header().Get("Cache-Control"), "no-store") {
		t.Fatalf("response=%d %s", rec.Code, rec.Body)
	}
}

func TestSearchStillReturnsProfileWithoutSigning(t *testing.T) {
	// 测试目标：头像缺失或存储不可用不影响查找陌生用户。
	// 构造方法：先返回无图用户，再附加当前 key 并让签名失败。
	// 输入数据：用户 2、无头像、带 key 的头像及模拟的内部错误。
	// 预期行为：均返回原有资料且无授权字段，不向客户端暴露内部错误。
	oldFind, oldSign := searchByAccount, signSearchAvatar
	t.Cleanup(func() { searchByAccount, signSearchAvatar = oldFind, oldSign })
	user := entity.User{ID: 2, Account: "00100002"}
	searchByAccount = func(string) (entity.User, error) { return user, nil }
	signSearchAvatar = func(_ context.Context, stored entity.User) (profile.DownloadAuthorization, error) {
		if stored.AvatarObjectKey == nil {
			t.Fatal("tried signing empty profile")
		}
		return profile.DownloadAuthorization{}, errors.New("private storage details")
	}
	check := func() {
		t.Helper()
		rec := listRequest(http.MethodGet, "/users/by-account/00100002", "")
		body := rec.Body.String()
		if rec.Code != 200 || !strings.Contains(body, `"user_id":2`) || strings.Contains(body, "authorization") || strings.Contains(body, "private storage") {
			t.Fatalf("response=%d %s", rec.Code, body)
		}
	}
	check()
	key := "current"
	user.AvatarObjectKey = &key
	check()
}

func TestUnreadWireOnlyIncludesCounts(t *testing.T) {
	// 测试目标：全量和分会话查询严格只提供账号有权限看到的会话 ID 与未读数。
	// 构造方法：注入计数服务核对登录身份和重复查询参数，模拟空列表和两个结果。
	// 输入数据：当前用户 1、全量请求以及 conversation_id=4 和 5。
	// 预期行为：无结果返回 []，计数包括 0，不提供预览、时间或游标，禁用 HTTP 缓存。
	old := listUnreadCounts
	t.Cleanup(func() { listUnreadCounts = old })
	listUnreadCounts = func(_ context.Context, viewer uint64, ids []uint64) ([]entity.ConversationUnreadCount, error) {
		if viewer != 1 {
			t.Fatalf("viewer=%d", viewer)
		}
		if len(ids) == 0 {
			return nil, nil
		}
		if !reflect.DeepEqual(ids, []uint64{4, 5}) {
			t.Fatalf("ids=%v", ids)
		}
		return []entity.ConversationUnreadCount{{ConversationID: 4, UnreadCount: 2}, {ConversationID: 5}}, nil
	}
	rec := listRequest(http.MethodGet, "/conversations/unread-counts", "")
	if rec.Code != 200 || rec.Body.String() != `{"conversations":[]}` {
		t.Fatalf("response=%d %s", rec.Code, rec.Body)
	}
	rec = listRequest(http.MethodGet, "/conversations/unread-counts?conversation_id=4&conversation_id=5", "")
	want := `{"conversations":[{"conversation_id":4,"unread_count":2},{"conversation_id":5,"unread_count":0}]}`
	if rec.Code != 200 || rec.Body.String() != want || !strings.Contains(rec.Header().Get("Cache-Control"), "no-store") {
		t.Fatalf("response=%d %s", rec.Code, rec.Body)
	}
}

func TestInvalidChatListQueries(t *testing.T) {
	// 测试目标：拒绝错误的请求体及非法 ID，防止查询失效后静默返回全量数据。
	// 构造方法：以用户 1 向实际 handler 提交格式错误的请求，不初始化数据库。
	// 输入数据：不完整 JSON、空头像数组、非法或缺失的会话号。
	// 预期行为：HTTP 400，错误码为 invalid_request。
	for _, req := range []struct{ method, path, body string }{
		// 测试目标：坏 JSON。构造方法：截断对象。输入数据：左括号。预期行为：400。
		{"POST", "/avatars/download-authorizations", "{"},
		// 测试目标：拒绝空批次。构造方法：数组无元素。输入数据：avatars=[]。预期行为：400。
		{"POST", "/avatars/download-authorizations", `{"avatars":[]}`},
		// 测试目标：避免空筛选。构造方法：传空参数。输入数据：conversation_id=。预期行为：400。
		{"GET", "/conversations/unread-counts?conversation_id=", ""},
		// 测试目标：拒绝 0。构造方法：正常和错误参数混用。输入数据：1、0。预期行为：400。
		{"GET", "/conversations/unread-counts?conversation_id=1&conversation_id=0", ""},
		// 测试目标：拒绝错误转义。构造方法：URL 含不完整转义。输入数据：%XX。预期行为：400。
		{"GET", "/conversations/unread-counts?conversation_id=%XX", ""},
	} {
		rec := listRequest(req.method, req.path, req.body)
		if rec.Code != 400 || !strings.Contains(rec.Body.String(), `"error_code":"invalid_request"`) {
			t.Fatalf("%s: %d %s", req.path, rec.Code, rec.Body)
		}
	}
}
