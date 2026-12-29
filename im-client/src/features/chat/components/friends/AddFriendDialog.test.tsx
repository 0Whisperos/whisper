import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { ChatApiError } from "../../api";
import { createFriendRequest, searchUserByAccount } from "../../friendRequestsApi";
import type { useFriendRequests } from "../../hooks/useFriendRequests";
import { chatMockData } from "../../mockData";
import { AddFriendDialog } from "./AddFriendDialog";

vi.mock("../../friendRequestsApi", () => ({
  createFriendRequest: vi.fn(),
  searchUserByAccount: vi.fn(),
}));

const friend = { ...chatMockData.contacts[0], account: "00100002" };
const props = {
  apiBaseUrl: "https://api.test", accessToken: "token", self: chatMockData.self,
  friendRequests: { incoming: [], outgoing: [], refresh: vi.fn(async () => undefined) } as unknown as ReturnType<typeof useFriendRequests>,
  onRefreshFriends: vi.fn(async () => undefined), onEnterConversation: vi.fn(), onList: vi.fn(), onClose: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(searchUserByAccount).mockResolvedValue({
    userId: friend.userId, account: friend.account, nickname: friend.name, avatarObjectKey: null, signature: "",
  });
});

async function attemptRequest() {
  const user = userEvent.setup();
  const view = render(<AddFriendDialog {...props} contacts={[]} />);
  await user.type(screen.getByLabelText("对方账号"), friend.account);
  await user.click(screen.getByRole("button", { name: "搜索" }));
  await user.click(screen.getByRole("button", { name: "添加好友" }));
  await user.click(screen.getByRole("button", { name: "发送申请" }));
  return { user, view };
}

it("returns to the searched profile if a friendship was established during verification", async () => {
  // 测试目标：好友关系在搜索后改变时，不得把已成为好友错误显示为等待处理。
  // 构造方法：提交申请时模拟已是好友，先保持联系人缓存为空，再让刷新结果到达并点击发消息。
  // 输入数据：账号 00100002、错误 already_friends、刷新后的同账号联系人及其会话。
  // 预期行为：回到搜索并更新好友与申请，不允许重复添加；数据到达后可直接发消息。
  vi.mocked(createFriendRequest).mockRejectedValueOnce(new ChatApiError("already_friends"));
  const { user, view } = await attemptRequest();
  expect(props.onList).not.toHaveBeenCalled();
  expect(props.onRefreshFriends).toHaveBeenCalledOnce();
  expect(props.friendRequests.refresh).toHaveBeenCalledOnce();
  expect(screen.getByLabelText("对方账号")).toHaveValue(friend.account);
  expect(screen.queryByRole("button", { name: "添加好友" })).not.toBeInTheDocument();
  expect(screen.getByText(/你们已是好友/)).toBeInTheDocument();
  view.rerender(<AddFriendDialog {...props} contacts={[friend]} />);
  await user.click(screen.getByRole("button", { name: "发消息" }));
  expect(props.onEnterConversation).toHaveBeenCalledWith(friend);
  expect(createFriendRequest).toHaveBeenCalledOnce();
});

it("opens the outgoing list if a request was already pending", async () => {
  // 测试目标：既有待处理申请仍跳转到已发列表，不会伪装成已成为好友。
  // 构造方法：用空的初始收发申请搜索，模拟发送时服务器发现重复的待处理申请。
  // 输入数据：账号 00100002、错误 friend_request_pending。
  // 预期行为：刷新申请并进入发出的申请，仅提交一次，不进入聊天。
  vi.mocked(createFriendRequest).mockRejectedValueOnce(new ChatApiError("friend_request_pending"));
  await attemptRequest();
  expect(props.onList).toHaveBeenCalledWith("outgoing");
  expect(props.friendRequests.refresh).toHaveBeenCalledOnce();
  expect(props.onEnterConversation).not.toHaveBeenCalled();
  expect(createFriendRequest).toHaveBeenCalledOnce();
});
