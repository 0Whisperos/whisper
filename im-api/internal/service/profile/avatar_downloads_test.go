package profile

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/0Whisperos/whisper/im-server/internal/model/entity"
	"github.com/0Whisperos/whisper/im-server/internal/storage"
)

type recordingAvatarStore struct {
	fakeStore
	keys    []string
	failKey string
}

func (store *recordingAvatarStore) PresignGet(_ context.Context, key string) (storage.PresignedRequest, error) {
	store.keys = append(store.keys, key)
	if key == store.failKey {
		return storage.PresignedRequest{}, errors.New("signing unavailable")
	}
	return storage.PresignedRequest{URL: "https://store/" + key, ExpiresAt: time.Unix(100, 0)}, nil
}

func installBatchAvatars(t *testing.T) *recordingAvatarStore {
	t.Helper()
	store := &recordingAvatarStore{}
	installProfileTestDependencies(t, store)
	original := listVisibleAvatars
	t.Cleanup(func() { listVisibleAvatars = original })
	return store
}

func TestAvatarDownloadsSignOnlyVisibleCurrentKeysOnce(t *testing.T) {
	// 测试目标：批量签名只允许查到的当前头像，混入过时 key、无权目标和重复请求时不泄露信息。
	// 构造方法：模拟当前用户可见的好友和申请，检查对象存储收到的所有签名目标。
	// 输入数据：用户 1 请求 2 的新旧 key、3 的重复 key、4 的越权 key 和 5 的空头像。
	// 预期行为：只签发用户 2 和 3 的当前头像，授权结果带正确 URL 和有效期。
	store := installBatchAvatars(t)
	a, b := testCommittedAvatarKey(2, ".png"), testCommittedAvatarKey(3, ".png")
	listVisibleAvatars = func(_ context.Context, viewer uint64, ids []uint64) ([]entity.User, error) {
		if viewer != 1 || !reflect.DeepEqual(ids, []uint64{2, 3, 4, 5}) {
			t.Fatalf("unexpected lookup %d %v", viewer, ids)
		}
		return []entity.User{{ID: 3, AvatarObjectKey: &b}, {ID: 2, AvatarObjectKey: &a}, {ID: 5}}, nil
	}
	got, err := AuthorizeAvatarDownloads(t.Context(), 1, []AvatarTarget{
		{2, testOldAvatarKey(2, ".png")}, {2, a}, {3, b}, {4, b}, {3, b}, {5, a},
	})
	if err != nil || len(got) != 2 || !reflect.DeepEqual(store.keys, []string{a, b}) ||
		got[0].UserID != 2 || got[0].ObjectKey != a || got[0].URL != "https://store/"+a ||
		got[1].UserID != 3 || got[1].ObjectKey != b || !got[1].ExpiresAt.Equal(time.Unix(100, 0)) {
		t.Fatalf("authorizations=%+v keys=%v err=%v", got, store.keys, err)
	}
}

func TestAvatarDownloadsValidateInputBeforeQuery(t *testing.T) {
	// 测试目标：无效批次在访问仓储和签名存储之前被拒绝。
	// 构造方法：仓储替身被调用即报错，依次提交长度或要素异常的批次。
	// 输入数据：空数组、51 项、零 ID、空白 key、超过数据库长度的 key。
	// 预期行为：所有批次都返回 ErrInvalidAvatarBatch，未读取或签发任何对象。
	store := installBatchAvatars(t)
	listVisibleAvatars = func(context.Context, uint64, []uint64) ([]entity.User, error) {
		t.Fatal("invalid input reached repository")
		return nil, nil
	}
	large := make([]AvatarTarget, 51)
	for i := range large {
		large[i] = AvatarTarget{2, "current"}
	}
	for _, batch := range [][]AvatarTarget{
		// 测试目标：下限。构造方法：移除所有项。输入数据：nil。预期行为：拒绝。
		nil,
		// 测试目标：去重前限制批量数。构造方法：重复相同元素。输入数据：51 项。预期行为：拒绝。
		large,
		// 测试目标：无效用户。构造方法：缺少 ID。输入数据：0、current。预期行为：拒绝。
		{{0, "current"}},
		// 测试目标：空标识。构造方法：传入空格。输入数据：2、空格。预期行为：拒绝。
		{{2, " "}},
		// 测试目标：限制标识长度。构造方法：重复字符。输入数据：2、256 个 a。预期行为：拒绝。
		{{2, strings.Repeat("a", 256)}},
	} {
		if _, err := AuthorizeAvatarDownloads(t.Context(), 1, batch); !errors.Is(err, ErrInvalidAvatarBatch) {
			t.Fatalf("error=%v", err)
		}
	}
	if len(store.keys) != 0 {
		t.Fatalf("unexpected signatures %v", store.keys)
	}
}

func TestAvatarDownloadsMaximumBatchAndPartialFailure(t *testing.T) {
	// 测试目标：允许上限批次，单个对象签名失败时保留其他可用授权。
	// 构造方法：模拟 50 位已授权用户，设置第一位用户的签名失败，提交完整批次。
	// 输入数据：用户 2 至 51 各自当前的 PNG 对象标识。
	// 预期行为：签名 50 次，返回 49 个有效授权，首个成功用户为 3。
	store := installBatchAvatars(t)
	batch := make([]AvatarTarget, 50)
	users := make([]entity.User, 50)
	for i := range batch {
		id := uint64(i + 2)
		key := testCommittedAvatarKey(id, ".png")
		batch[i] = AvatarTarget{id, key}
		users[i] = entity.User{ID: id, AvatarObjectKey: &key}
	}
	listVisibleAvatars = func(context.Context, uint64, []uint64) ([]entity.User, error) { return users, nil }
	store.failKey = batch[0].ObjectKey
	got, err := AuthorizeAvatarDownloads(t.Context(), 1, batch)
	if err != nil || len(got) != 49 || got[0].UserID != 3 || len(store.keys) != 50 {
		t.Fatalf("got=%v err=%v", got, err)
	}
}

func TestAvatarDownloadsPropagateRepositoryCancellation(t *testing.T) {
	// 测试目标：保留仓储取消语义，禁止在授权查询失败时直接用输入 key 签名。
	// 构造方法：将已取消的请求上下文送进仓储并返回其错误。
	// 输入数据：用户 1、目标 2、key=current。
	// 预期行为：errors.Is 可识别 context.Canceled，签名调用为空。
	store := installBatchAvatars(t)
	listVisibleAvatars = func(ctx context.Context, _ uint64, _ []uint64) ([]entity.User, error) { return nil, ctx.Err() }
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	_, err := AuthorizeAvatarDownloads(ctx, 1, []AvatarTarget{{2, "current"}})
	if !errors.Is(err, context.Canceled) || len(store.keys) != 0 {
		t.Fatalf("keys=%v err=%v", store.keys, err)
	}
}
