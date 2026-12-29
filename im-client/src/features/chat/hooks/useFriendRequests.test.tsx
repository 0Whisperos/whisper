import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { loadFriendRequests } from "../friendRequestsApi";
import type { FriendRequestPageDto } from "../types";
import { useFriendRequests } from "./useFriendRequests";

vi.mock("../friendRequestsApi", () => ({ loadFriendRequests: vi.fn() }));
const load = vi.mocked(loadFriendRequests);
const page = (account: string): FriendRequestPageDto => ({
  requests: [{
    requestId: account, status: "pending", createdAt: "2026-01-01T00:00:00Z", verificationMessage: "你好",
    sender: { userId: 3, account, nickname: "雨", avatarObjectKey: "avatar/3", signature: "" },
    recipient: { userId: 1, account: "00111111", nickname: "风", avatarObjectKey: null, signature: "" },
  }],
  pendingCount: 2, hasMore: true, nextCursor: "page2",
});
const empty: FriendRequestPageDto = { requests: [], pendingCount: 0, hasMore: false, nextCursor: null };

afterEach(() => vi.resetAllMocks());

it("invalidates cached records and outstanding pages on account change", async () => {
  // 测试目标：验证退出或切换账号后不会显示上一位用户的申请、头像及角标，旧分页响应也不能串入。
  // 构造方法：加载首屏、挂起分页、替换令牌并暂未建立新连接，再返回旧账号分页。
  // 输入数据：账号 A 的两条待处理申请及令牌 token-A，令牌 token-B 的新账号尚未连接。
  // 预期行为：新账号立即看见空列表、无待处理提示，迟到的分页及旧回调不触发新请求或数据变化。
  let release!: (result: FriendRequestPageDto) => void;
  load.mockResolvedValueOnce(page("00000003")).mockResolvedValueOnce(empty)
    .mockReturnValueOnce(new Promise(resolve => { release = resolve; }));
  const view = renderHook(({ token, connected }) => useFriendRequests("https://api.test", token, connected),
    { initialProps: { token: "token-A", connected: true } });
  await waitFor(() => expect(view.result.current.pendingCount).toBe(2));
  const staleRefresh = view.result.current.refresh;
  let previous!: Promise<void>;
  act(() => { previous = view.result.current.loadMore("incoming"); });
  view.rerender({ token: "token-B", connected: false });
  expect(view.result.current.incoming).toHaveLength(0);
  expect(view.result.current.pendingCount).toBe(0);
  await act(async () => {
    release(page("00000004"));
    await previous;
    await staleRefresh();
  });
  expect(view.result.current.incoming).toHaveLength(0);
  expect(view.result.current.pendingCount).toBe(0);
  expect(load).toHaveBeenCalledTimes(3);
});
