import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ContactsPanel } from "./ContactsPanel";
import { PeerAvatarProvider } from "./PeerAvatar";
import type { useFriendRequests } from "../hooks/useFriendRequests";
import { chatMockData } from "../mockData";
import { createFriendRequest, respondToFriendRequest, searchUserByAccount } from "../friendRequestsApi";

vi.mock("../friendRequestsApi", () => ({
  createFriendRequest: vi.fn(),
  respondToFriendRequest: vi.fn(),
  searchUserByAccount: vi.fn(),
}));

const refresh = vi.fn(async () => undefined);
const loadMore = vi.fn(async () => undefined);
const refreshFriends = vi.fn(async () => undefined);
const baseRequests = {
  incoming: [], outgoing: [], incomingHasMore: false, outgoingHasMore: false,
  pendingCount: 0, loading: false, error: null, refresh, loadMore,
} as unknown as ReturnType<typeof useFriendRequests>;

function renderPanel(requests = baseRequests) {
  return render(<PeerAvatarProvider apiBaseUrl="https://api.test" accessToken="token" userId={chatMockData.self.userId}><ContactsPanel
    hidden={false} contacts={chatMockData.contacts} sections={chatMockData.contactSections}
    activeContact={null} activeContactId="" statusMessage="" self={chatMockData.self}
    apiBaseUrl="https://api.test" accessToken="token" friendRequests={requests}
    onRefreshFriends={refreshFriends} onSelectContact={vi.fn()} onEnterConversation={vi.fn()}
    onReturnToContacts={vi.fn()} onToolPreview={vi.fn()}
  /></PeerAvatarProvider>);
}

describe("ContactsPanel friend requests", () => {
  beforeEach(() => vi.clearAllMocks());

  it("scopes the search shortcut to the visible directory or add-friend dialog", async () => {
    // 测试目标：验证好友搜索快捷键只操作当前可见的搜索区域。
    // 构造方法：用快捷键筛选通讯录、移动焦点，再打开添加好友框并切回账号输入框。
    // 输入数据：Ctrl+K、昵称周然、方向键、Esc、数字账号 12345678 和 Ctrl+F。
    // 预期行为：仅匹配周然，Esc 清空筛选，弹窗内快捷键不会把焦点带回通讯录。
    const user = userEvent.setup();
    renderPanel();
    const directory = screen.getByRole("searchbox", { name: "搜索好友" });
    await user.keyboard("{Control>}k{/Control}");
    expect(directory).toHaveFocus();
    await user.keyboard("周然{ArrowDown}");
    expect(screen.getByRole("button", { name: "周然" })).toHaveFocus();
    expect(screen.queryByRole("button", { name: "林晓" })).not.toBeInTheDocument();
    await user.keyboard("{ArrowUp}{Escape}");
    expect(directory).toHaveValue("");
    expect(screen.getByRole("button", { name: "林晓" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "添加好友" }));
    const account = screen.getByLabelText("对方账号");
    await user.type(account, "12345678");
    await user.tab();
    await user.keyboard("{Control>}f{/Control}");
    expect(account).toHaveFocus();
    await user.keyboard("9");
    expect(account).toHaveValue("9");
    expect(directory).toHaveValue("");
  });

  it("validates the complete numeric account before searching", async () => {
    // 测试目标：验证账号格式不符合 8–12 位数字要求时，在客户端拦截搜索。
    // 构造方法：渲染通讯录并打开搜索弹窗，输入非数字账号后提交表单。
    // 输入数据：账号 "abc123"。
    // 预期行为：显示格式错误提示，且不调用账号查询 API。
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByRole("button", { name: "添加好友" }));
    await user.type(screen.getByLabelText("对方账号"), "abc123");
    await user.click(screen.getByRole("button", { name: "搜索" }));
    expect(screen.getByRole("alert")).toHaveTextContent("请输入 8–12 位完整数字账号");
    expect(searchUserByAccount).not.toHaveBeenCalled();
  });

  it("shows the global incoming badge and offers older records when the page has no pending item", async () => {
    // 测试目标：验证当前页只有已处理记录、但全局 pending_count 大于零时仍提示更早处有待处理申请。
    // 构造方法：渲染通讯录，提供一条 accepted incoming 记录、pending_count=4 和 hasMore=true，再打开新的朋友。
    // 输入数据：incoming 首屏仅含 request_id=old-1 的 accepted 记录，pendingCount=4，incomingHasMore=true。
    // 预期行为：入口显示 4，列表保留已处理记录，同时提示较早记录中仍有待处理项并允许继续分页。
    const user = userEvent.setup();
    const processedRequest = { requestId: "old-1", sender: { userId: 2, account: "bob", nickname: "Bob", signature: "", avatarObjectKey: null }, recipient: { userId: 1, account: "alice", nickname: "Alice", signature: "", avatarObjectKey: null }, verificationMessage: "", status: "accepted" as const, createdAt: "2026-10-04T10:00:00Z" };
    renderPanel({ ...baseRequests, incoming: [processedRequest], incomingHasMore: true, pendingCount: 4 });
    expect(screen.queryByText("联系人", { selector: "p" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /新的朋友/ })).not.toHaveTextContent("♧");
    expect(screen.getByRole("searchbox", { name: "搜索好友" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "添加好友" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "好友列表" })).toBeInTheDocument();
    expect(screen.getByLabelText("4 个待处理申请")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /新的朋友/ }));
    expect(screen.getByRole("heading", { name: "好友申请" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "收到的申请" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("已同意")).toBeInTheDocument();
    expect(screen.getByText(/较早的记录中还有 4 条待处理申请/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "加载更早记录" }));
    expect(loadMore).toHaveBeenCalledWith("incoming");
  });

  it("accepts an incoming pending request and refreshes both requests and friends", async () => {
    // 测试目标：验证收到的待处理申请显示同意/拒绝操作，同意后更新申请及好友数据。
    // 构造方法：提供一条 incoming pending 记录，进入新的朋友并点击同意。
    // 输入数据：request_id=req-1、发送者 Bob、验证信息“你好”。
    // 预期行为：调用 accept API，随后重拉收发申请列表和好友列表。
    const user = userEvent.setup();
    const requests = { ...baseRequests, incoming: [{ requestId: "req-1", sender: { userId: 2, account: "bob", nickname: "Bob", signature: "", avatarObjectKey: null }, recipient: { userId: 1, account: "alice", nickname: "Alice", signature: "", avatarObjectKey: null }, verificationMessage: "你好", status: "pending" as const, createdAt: "2026-10-05T10:00:00Z" }], pendingCount: 1 };
    vi.mocked(respondToFriendRequest).mockResolvedValue(undefined);
    renderPanel(requests);
    await user.click(screen.getByRole("button", { name: /新的朋友/ }));
    expect(screen.getByLabelText("验证信息")).toBeInTheDocument();
    expect(screen.getByText("你好")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "同意" }));
    expect(respondToFriendRequest).toHaveBeenCalledWith("https://api.test", "token", "req-1", "accept");
    expect(refresh).toHaveBeenCalled();
    expect(refreshFriends).toHaveBeenCalled();
  });

  it("shows the current account label for self and routes an existing friend to chat", async () => {
    // 测试目标：验证搜索到本人不提供添加操作，搜索到已有好友可从统一的“发消息”入口打开会话。
    // 构造方法：mock 两次账号搜索，分别返回本人和当前好友资料，执行搜索并点击好友操作。
    // 输入数据：当前账号 12345678 与好友账号 12345679。
    // 预期行为：本人结果显示本人提示且不能发起会话；好友结果可用发消息并调用对应联系人会话回调。
    const user = userEvent.setup();
    const onEnterConversation = vi.fn();
    vi.mocked(searchUserByAccount)
      .mockResolvedValueOnce({ userId: chatMockData.self.userId, account: "12345678", nickname: "Alice", signature: "", avatarObjectKey: null })
      .mockResolvedValueOnce({ userId: chatMockData.contacts[0]!.userId, account: "12345679", nickname: chatMockData.contacts[0]!.name, signature: "", avatarObjectKey: null });
    const view = render(<ContactsPanel hidden={false} contacts={chatMockData.contacts} sections={chatMockData.contactSections} activeContact={null} activeContactId="" statusMessage="" self={chatMockData.self} apiBaseUrl="https://api.test" accessToken="token" friendRequests={baseRequests} onRefreshFriends={refreshFriends} onSelectContact={vi.fn()} onEnterConversation={onEnterConversation} onReturnToContacts={vi.fn()} onToolPreview={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "添加好友" }));
    expect(screen.getByLabelText("对方账号")).toHaveFocus();
    await user.type(screen.getByLabelText("对方账号"), "12345678");
    await user.click(screen.getByRole("button", { name: "搜索" }));
    expect(screen.getByText("这是你的账号")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "发消息" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "关闭搜索" }));
    await user.click(screen.getByRole("button", { name: "添加好友" }));
    await user.type(screen.getByLabelText("对方账号"), "12345679");
    await user.click(screen.getByRole("button", { name: "搜索" }));
    expect(screen.getByText("账号 12345679")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "发消息" }));
    expect(onEnterConversation).toHaveBeenCalledWith(chatMockData.contacts[0]);
    view.unmount();
  });

  it("sends an optional verification message from the follow-up dialog", async () => {
    // 测试目标：验证搜索到非好友用户后可填写验证信息并发起申请。
    // 构造方法：mock 账号搜索和申请提交，依次打开搜索与验证信息对话框并提交。
    // 输入数据：目标账号 12345680，验证信息“你好”。
    // 预期行为：POST API 收到目标账号与验证信息，成功后关闭对话框。
    const user = userEvent.setup();
    vi.mocked(searchUserByAccount).mockResolvedValue({ userId: 999, account: "12345680", nickname: "New", signature: "", avatarObjectKey: null });
    vi.mocked(createFriendRequest).mockResolvedValue(undefined);
    renderPanel();
    await user.click(screen.getByRole("button", { name: "添加好友" }));
    await user.type(screen.getByLabelText("对方账号"), "12345680");
    await user.click(screen.getByRole("button", { name: "搜索" }));
    await user.click(within(screen.getByRole("dialog", { name: "添加好友" })).getByRole("button", { name: "添加好友" }));
    await user.type(screen.getByLabelText("验证信息"), "你好");
    refreshFriends.mockClear();
    await user.click(screen.getByRole("button", { name: "发送申请" }));
    expect(createFriendRequest).toHaveBeenCalledWith("https://api.test", "token", "12345680", "你好");
    expect(refreshFriends).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps both rejected participants' avatars visible and filters pending requests", async () => {
    // 测试目标：验证双向申请被拒绝后，双方仍能在历史记录查看头像，筛选只隐藏已处理的记录。
    // 构造方法：模拟已拒绝的收发申请、签名接口和存储下载，切换方向并打开待处理筛选。
    // 输入数据：用户 4「许遥」的真实头像键 4/avatar，收、发申请各一条，状态 rejected。
    // 预期行为：两个方向均展示照片且没有同意或拒绝操作，筛选后显示没有待处理的申请。
    const user = userEvent.setup();
    const person = { userId: 4, account: "00100004", nickname: "许遥", signature: "", avatarObjectKey: "4/avatar" };
    const me = { userId: 1, account: "00100001", nickname: "林澈", signature: "", avatarObjectKey: null };
    const record = { verificationMessage: "你好", status: "rejected" as const, createdAt: "2026-10-05T13:16:44+08:00" };
    vi.stubGlobal("URL", class extends URL {
      static createObjectURL = () => "blob:request-avatar";
      static revokeObjectURL = vi.fn();
    });
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.includes("download-authorizations")
      ? Response.json({ avatars: [{ user_id: 4, object_key: "4/avatar", download_url: "https://store.test/avatar", expires_at: "2099-01-01T00:00:00Z" }] })
      : new Response("png")));
    const view = renderPanel({ ...baseRequests,
      incoming: [{ ...record, requestId: "in", sender: person, recipient: me }],
      outgoing: [{ ...record, requestId: "out", sender: me, recipient: person }] });
    try {
      await user.click(screen.getByRole("button", { name: "新的朋友" }));
      for (const direction of ["收到的申请", "发出的申请"]) {
        await user.click(screen.getByRole("button", { name: direction }));
        const row = within(screen.getByRole("article", { name: "许遥" }));
        expect(await row.findByRole("presentation")).toHaveAttribute("src", "blob:request-avatar");
        expect(row.getByText("已拒绝")).toBeInTheDocument();
        expect(row.queryByRole("button", { name: /^(同意|拒绝)$/ })).not.toBeInTheDocument();
      }
      await user.click(screen.getByRole("checkbox", { name: "只看待处理" }));
      expect(screen.getByText("没有待处理的申请")).toBeVisible();
    } finally {
      view.unmount();
      vi.unstubAllGlobals();
    }
  });

  it("renders outgoing request cards with the verification label and status", async () => {
    // 测试目标：验证发出的申请提供对方资料、验证信息标签、状态和时间记录布局。
    // 构造方法：渲染一条已拒绝的 outgoing 记录，打开新的朋友并切换到发出的申请。
    // 输入数据：目标账号 00100004、验证信息“你好，我想加你为好友。”、状态 rejected。
    // 预期行为：显示对象资料、我发送的验证信息、原验证文本及已拒绝状态。
    const user = userEvent.setup();
    const outgoingRequest = {
      requestId: "out-1",
      sender: { userId: 1, account: "00100001", nickname: "林澈", signature: "", avatarObjectKey: null },
      recipient: { userId: 4, account: "00100004", nickname: "许遥", signature: "", avatarObjectKey: null },
      verificationMessage: "你好，我想加你为好友。",
      status: "rejected" as const,
      createdAt: "2026-10-05T13:16:44+08:00",
    };
    renderPanel({ ...baseRequests, outgoing: [outgoingRequest] });
    await user.click(screen.getByRole("button", { name: /新的朋友/ }));
    await user.click(screen.getByRole("button", { name: "发出的申请" }));
    expect(screen.getByText("许遥")).toBeInTheDocument();
    expect(screen.getByLabelText("我发送的验证信息")).toBeInTheDocument();
    expect(screen.getByText("你好，我想加你为好友。")).toBeInTheDocument();
    expect(screen.getByText("已拒绝")).toBeInTheDocument();
    expect(screen.getByText(/2026\/10\/5/)).toBeInTheDocument();
  });
});
