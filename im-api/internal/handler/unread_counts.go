package handler

import (
	"net/http"
	"net/url"
	"strconv"

	"github.com/0Whisperos/whisper/im-server/internal/middleware"
	"github.com/0Whisperos/whisper/im-server/internal/model/response"
	"github.com/0Whisperos/whisper/im-server/internal/service/chat"
	"github.com/gin-gonic/gin"
)

var listUnreadCounts = chat.ListUnreadCounts

func ConversationUnreadCounts(c *gin.Context) {
	userID, ok := middleware.UserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, response.Error{ErrorCode: "invalid_token", Message: "invalid access token"})
		return
	}
	// A malformed filter must never silently turn into an unfiltered query.
	query, err := url.ParseQuery(c.Request.URL.RawQuery)
	if err != nil {
		writeError(c, chat.ErrInvalidUnreadQuery, chatErrorMappings...)
		return
	}
	var ids []uint64
	for _, raw := range query["conversation_id"] {
		id, err := strconv.ParseUint(raw, 10, 64)
		if err != nil {
			writeError(c, chat.ErrInvalidUnreadQuery, chatErrorMappings...)
			return
		}
		ids = append(ids, id)
	}
	counts, err := listUnreadCounts(c.Request.Context(), userID, ids)
	if writeError(c, err, chatErrorMappings...) {
		return
	}
	result := make([]response.ConversationUnreadCount, 0, len(counts))
	for _, count := range counts {
		result = append(result, response.ConversationUnreadCount{ConversationID: count.ConversationID, UnreadCount: count.UnreadCount})
	}
	c.Header("Cache-Control", "private, no-store")
	c.JSON(http.StatusOK, gin.H{"conversations": result})
}
