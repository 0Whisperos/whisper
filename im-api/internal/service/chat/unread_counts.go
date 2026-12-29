package chat

import (
	"context"
	"fmt"

	"github.com/0Whisperos/whisper/im-server/internal/model/entity"
	"github.com/0Whisperos/whisper/im-server/internal/repository/mysql"
)

// ListUnreadCounts reads only counters. It never loads history or advances
// delivery or read cursors, even when called before a chat has been selected.
func ListUnreadCounts(ctx context.Context, viewer uint64, conversationIDs []uint64) ([]entity.ConversationUnreadCount, error) {
	seen := make(map[uint64]bool, len(conversationIDs))
	ids := make([]uint64, 0, len(conversationIDs))
	for _, id := range conversationIDs {
		if id == 0 {
			return nil, ErrInvalidUnreadQuery
		}
		if !seen[id] {
			seen[id] = true
			ids = append(ids, id)
		}
	}
	counts, err := mysql.ListUnreadCounts(ctx, viewer, ids)
	if err != nil {
		return nil, fmt.Errorf("list unread counts: %w", err)
	}
	return counts, nil
}
