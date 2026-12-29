package mysql

import (
	"context"
	"fmt"

	"github.com/0Whisperos/whisper/im-server/internal/global"
	"github.com/0Whisperos/whisper/im-server/internal/model/entity"
	"gorm.io/gorm"
)

// Application history exposes both profiles for all statuses, including rejected.
// Exact-account lookup authorizes only its single result on a separate path.
func visibleAvatarsQuery(db *gorm.DB, viewer uint64, targets []uint64) *gorm.DB {
	return db.Table("users AS u").
		Select("u.id, u.avatar_object_key").
		Where("u.id IN ? AND u.avatar_object_key IS NOT NULL", targets).
		Where(`(
			EXISTS (SELECT 1 FROM friendships f WHERE f.user_id = ? AND f.friend_user_id = u.id AND f.friendship_state = 'active')
			OR EXISTS (SELECT 1 FROM friend_requests r WHERE r.sender_user_id = ? AND r.recipient_user_id = u.id)
			OR EXISTS (SELECT 1 FROM friend_requests r WHERE r.recipient_user_id = ? AND r.sender_user_id = u.id)
		)`, viewer, viewer, viewer)
}

func ListVisibleAvatars(ctx context.Context, viewer uint64, targets []uint64) ([]entity.User, error) {
	if global.MysqlDB == nil {
		return nil, ErrNotInitialized
	}
	var users []entity.User
	if err := visibleAvatarsQuery(global.MysqlDB.WithContext(ctx), viewer, targets).Find(&users).Error; err != nil {
		return nil, fmt.Errorf("query visible avatar keys: %w", err)
	}
	return users, nil
}
