package profile

import (
	"context"
	"fmt"
	"strings"
	"unicode/utf8"

	"github.com/0Whisperos/whisper/im-server/internal/model/entity"
	"github.com/0Whisperos/whisper/im-server/internal/repository/mysql"
)

const maxAvatarBatchSize = 50

var listVisibleAvatars = mysql.ListVisibleAvatars

type AvatarTarget struct {
	UserID    uint64
	ObjectKey string
}

type UserAvatarDownload struct {
	UserID uint64
	DownloadAuthorization
}

// AuthorizeAvatarDownloads omits stale and inaccessible targets alike. The
// requested key identifies a profile version, never an object to fetch directly.
func AuthorizeAvatarDownloads(ctx context.Context, viewer uint64, targets []AvatarTarget) ([]UserAvatarDownload, error) {
	if len(targets) == 0 || len(targets) > maxAvatarBatchSize {
		return nil, ErrInvalidAvatarBatch
	}
	ids := make([]uint64, 0, len(targets))
	seen := make(map[uint64]bool, len(targets))
	for _, target := range targets {
		if target.UserID == 0 || strings.TrimSpace(target.ObjectKey) == "" || utf8.RuneCountInString(target.ObjectKey) > 255 {
			return nil, ErrInvalidAvatarBatch
		}
		if !seen[target.UserID] {
			ids = append(ids, target.UserID)
			seen[target.UserID] = true
		}
	}
	users, err := listVisibleAvatars(ctx, viewer, ids)
	if err != nil {
		return nil, fmt.Errorf("list visible avatars: %w", err)
	}
	visible := make(map[uint64]entity.User, len(users))
	for _, user := range users {
		visible[user.ID] = user
	}
	downloads := make([]UserAvatarDownload, 0, len(users))
	for _, target := range targets {
		user := visible[target.UserID]
		if user.AvatarObjectKey == nil || *user.AvatarObjectKey != target.ObjectKey {
			continue
		}
		delete(visible, target.UserID)
		authorization, err := SignProfileAvatar(ctx, user)
		if err != nil {
			if ctx.Err() != nil {
				return nil, ctx.Err()
			}
			// Let other photos load when signing a single object fails.
			continue
		}
		downloads = append(downloads, UserAvatarDownload{UserID: user.ID, DownloadAuthorization: authorization})
	}
	return downloads, nil
}
