package handler_test

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/0Whisperos/whisper/im-server/internal/router"
)

func TestChatListRoutesRequireAuthentication(t *testing.T) {
	// 测试目标：正式路由的头像及未读接口均要求有效登录。
	// 构造方法：在正式 Gin 路由上发出两个无令牌的请求。
	// 输入数据：POST /v1/avatars/download-authorizations 和 GET /v1/conversations/unread-counts。
	// 预期行为：两次均返回 401，未经身份验证不访问数据。
	engine := router.New(nil)
	for _, req := range []*http.Request{
		// 测试目标：头像权限。构造方法：空认证头。输入数据：POST 头像批查。预期行为：401。
		httptest.NewRequest(http.MethodPost, "/v1/avatars/download-authorizations", nil),
		// 测试目标：未读权限。构造方法：空认证头。输入数据：GET 未读计数。预期行为：401。
		httptest.NewRequest(http.MethodGet, "/v1/conversations/unread-counts", nil),
	} {
		rec := httptest.NewRecorder()
		engine.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("%s status=%d", req.URL, rec.Code)
		}
	}
}
