import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthenticatedShell } from "../components/AuthenticatedShell";
import { chatMockData } from "../mockData";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

function setup(data = chatMockData) {
  // The shared test observer reports all rows immediately. Keep them offscreen
  // here until a test explicitly simulates the message list becoming visible.
  let showRows: ((ratio: number) => void) | undefined;
  vi.stubGlobal("IntersectionObserver", class {
    private targets = new Set<Element>();
    constructor(onChange: IntersectionObserverCallback) {
      showRows = ratio => {
        const entries = [...this.targets].map(target => ({
          target, isIntersecting: ratio > 0, intersectionRatio: ratio, time: performance.now(),
          boundingClientRect: target.getBoundingClientRect(), intersectionRect: target.getBoundingClientRect(), rootBounds: null,
        }));
        onChange(entries, this as unknown as IntersectionObserver);
      };
    }
    observe(target: Element) { this.targets.add(target); }
    unobserve(target: Element) { this.targets.delete(target); }
    disconnect() { this.targets.clear(); }
  });
  const user = userEvent.setup();
  const load = vi.fn(async (_conversationId: number) => null);
  const read = vi.fn();
  render(<AuthenticatedShell data={structuredClone(data)} connectionLabel="在线" canSendMessages
    isLoggingOut={false} onLogout={vi.fn()} onSaveProfile={async () => undefined}
    loadConversationHistory={load} onReadAck={read} />);
  const sidebar = within(screen.getByRole("region", { name: "会话" }));
  const rail = within(screen.getByRole("navigation", { name: "主导航" }));
  const search = () => screen.getByRole("searchbox", { name: "搜索会话" });
  const unread = () => sidebar.getByRole("button", { name: /^未读/ });
  const active = (name: string) => {
    expect(screen.getByRole("heading", { name, level: 1 })).toBeInTheDocument();
    expect(sidebar.getByRole("button", { current: true })).toHaveTextContent(name);
  };
  return { user, read, load, sidebar, rail, search, unread, active, showRows: (ratio: number) => act(() => { showRows?.(ratio); }) };
}

describe("authenticated desktop navigation", () => {
  it("waits for explicit selection before loading history and for visibility before marking read", async () => {
    // 测试目标：工作台首次打开不自动选择会话、拉取历史或发已读回执。
    // 构造方法：渲染有未读的列表，查看初始界面，点击林晓，再模拟消息行真正进入视口。
    // 输入数据：八个会话共十条未读，林晓会话 10002 序号 1、2 的两行先可见 49%，再全部可见。
    // 预期行为：初始显示空白引导且无请求，点击只加载 10002，可见不足一半不上报，全部可见后才读到 2。
    const { user, load, read, rail, sidebar, active, showRows } = setup();
    expect(screen.getByText("选择一个会话开始聊天")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "消息列表" })).toBeNull();
    expect(sidebar.queryByRole("button", { current: true })).toBeNull();
    expect(rail.getByRole("button", { name: "消息" })).toHaveAccessibleDescription("10条未读消息");
    expect(load).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
    await user.click(sidebar.getByText("林晓"));
    active("林晓");
    expect(load).toHaveBeenCalledExactlyOnceWith(10002);
    expect(read).not.toHaveBeenCalled();
    showRows(0.49);
    expect(read).not.toHaveBeenCalled();
    showRows(1);
    expect(read).toHaveBeenCalledExactlyOnceWith(10002, 2);
  });

  it("cycles through every unread conversation without marking unseen rows as read", async () => {
    // 测试目标：未读筛选和“下一条未读”遍历全部有未读的会话，不会在前两项之间反复跳转。
    // 构造方法：开启未读筛选，保持消息行处于视口外，连续点击四次下一条未读。
    // 输入数据：林晓 2 条、产品讨论组 5 条、骑行小队 3 条，其余均已读。
    // 预期行为：仅保留三项，按林晓、产品讨论组、骑行小队、林晓循环，不发送已读回执。
    const { user, load, read, sidebar, unread, active } = setup();
    await user.click(unread());
    expect(unread()).toHaveAttribute("aria-pressed", "true");
    expect(sidebar.queryByText("陈默")).toBeNull();
    expect(sidebar.getAllByLabelText(/^\d+ 条未读$/)).toHaveLength(3);
    expect(load).not.toHaveBeenCalled();
    for (const name of ["林晓", "产品讨论组", "骑行小队", "林晓"]) {
      await user.click(sidebar.getByRole("button", { name: "下一条未读" }));
      active(name);
    }
    expect(load.mock.calls.map(([id]) => id)).toEqual([10002, 10004, 10007, 10002]);
    expect(read).not.toHaveBeenCalled();
  });

  it.each([
    [undefined, "未读数量暂不可用"],
    [0, "未读消息已清空"],
  ] as const)("shows the correct empty state when unread counts are %s", async (count, label) => {
    // 测试目标：未读计数暂不可用时不能误报已清空，空列表也不应选择其他会话。
    // 构造方法：把现有会话的计数全部设为未知或零，查看未读筛选，尝试键盘切换后返回全部。
    // 输入数据：八个会话的 unread 为 undefined 或 0，Alt+↓，查看全部。
    // 预期行为：分别提示数量不可用或已清空，无下一条未读、无历史与已读请求，返回后显示全部。
    const data = structuredClone(chatMockData);
    data.sessions.forEach(row => { row.unread = count; });
    const { user, sidebar, load, unread, read } = setup(data);
    await user.click(unread());
    expect(sidebar.getByText(label)).toBeInTheDocument();
    expect(sidebar.queryByRole("button", { name: "下一条未读" })).toBeNull();
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await user.click(sidebar.getByRole("button", { name: "查看全部" }));
    expect(sidebar.getByText("林晓")).toBeInTheDocument();
    expect(load).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
  });

  it("leaves keyboard shortcuts to an open settings dialog", async () => {
    // 测试目标：账号与设置面板显示期间不允许后台快捷键切换会话。
    // 构造方法：选中林晓，打开设置后按下切换组合键，关闭设置，再次按同一组合键。
    // 输入数据：会话 10002、设置、Alt+↓、Escape、Alt+↓。
    // 预期行为：设置打开时仍在林晓且不加载其他聊天，关闭后同一按键进入家庭群。
    const { user, rail, sidebar, active, load } = setup();
    await user.click(sidebar.getByText("林晓"));
    await user.click(rail.getByRole("button", { name: "设置" }));
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(screen.getByRole("dialog", { name: "账号与设置" })).toBeInTheDocument();
    active("林晓");
    expect(load).toHaveBeenCalledExactlyOnceWith(10002);
    await user.keyboard("{Escape}{Alt>}{ArrowDown}{/Alt}");
    active("家庭群");
    expect(load).toHaveBeenLastCalledWith(10003);
  });

  it("focuses local search, ignores empty matches and opens a match with Enter", async () => {
    // 测试目标：Ctrl+K 聚焦会话搜索，空结果和输入法确认不应误开聊天。
    // 构造方法：键盘进入搜索，输入不存在的名称并确认，清空后换成有效名称，依次模拟组词和普通回车。
    // 输入数据：Ctrl+K、“不存在”、Escape、“陈默”、isComposing=true 的 Enter、普通 Enter。
    // 预期行为：无匹配和输入法组词均不加载历史，最后仅打开陈默并恢复完整会话列表。
    const { user, load, sidebar, search, active } = setup();
    await user.keyboard("{Control>}k{/Control}");
    await waitFor(() => expect(search()).toHaveFocus());
    await user.keyboard("不存在{Enter}");
    expect(sidebar.getByText("没有找到匹配的会话")).toBeInTheDocument();
    await user.keyboard("{Escape}陈默");
    expect(sidebar.queryByText("林晓")).toBeNull();
    expect(sidebar.getByText("陈默")).toBeInTheDocument();
    fireEvent.keyDown(search(), { key: "Enter", isComposing: true });
    expect(load).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    active("陈默");
    expect(load).toHaveBeenCalledExactlyOnceWith(10006);
    expect(search()).toHaveValue("");
    expect(sidebar.getByText("林晓")).toBeInTheDocument();
  });

  it("wraps Alt+Arrow navigation within the current filters", async () => {
    // 测试目标：桌面快捷键在筛选结果内双向循环，搜索无结果时不切换聊天。
    // 构造方法：选中未读列表首项，通过上下键跨越首尾，进一步按名称筛为单项及空列表再尝试切换。
    // 输入数据：未读会话 10002、10004、10007，Alt+↑、Alt+↓、Alt+↓，关键词“产品”和“产品不存在”。
    // 预期行为：先后打开林晓、骑行小队、林晓、产品讨论组，单项和无匹配时不加载其他历史。
    const { user, load, sidebar, search, unread, active } = setup();
    await user.click(unread());
    await user.click(sidebar.getByText("林晓"));
    await user.keyboard("{Alt>}{ArrowUp}{/Alt}");
    active("骑行小队");
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    active("林晓");
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    active("产品讨论组");
    await user.type(search(), "产品");
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    active("产品讨论组");
    await user.type(search(), "不存在");
    await user.keyboard("{Alt>}{ArrowUp}{/Alt}");
    expect(sidebar.getByText("没有找到匹配的会话")).toBeInTheDocument();
    expect(load.mock.calls.map(([id]) => id)).toEqual([10002, 10007, 10002, 10004]);
  });

  it("reopens the collapsed sidebar and focuses search without changing chats", async () => {
    // 测试目标：收起会话列表后，仍可通过快捷键直接搜索。
    // 构造方法：进入林晓，收起列表，按快捷键后输入另一位好友的名字但不确认。
    // 输入数据：10002、收起会话列表、Ctrl+K、“周然”。
    // 预期行为：列表展开且焦点在搜索框，新关键词生效，当前聊天和历史请求不变。
    const { user, sidebar, search, load } = setup();
    await user.click(sidebar.getByText("林晓"));
    await user.click(screen.getByRole("button", { name: "收起会话列表" }));
    expect(screen.getByRole("button", { name: "展开会话列表" })).toBeInTheDocument();
    await user.keyboard("{Control>}k{/Control}");
    await waitFor(() => expect(search()).toHaveFocus());
    expect(screen.getByRole("button", { name: "收起会话列表" })).toBeInTheDocument();
    await user.keyboard("周然");
    expect(search()).toHaveValue("周然");
    expect(screen.getByRole("heading", { name: "林晓", level: 1 })).toBeInTheDocument();
    expect(load).toHaveBeenCalledExactlyOnceWith(10002);
  });

  it("clears the message filters when starting a conversation from a contact profile", async () => {
    // 测试目标：好友点击先进入资料，发消息后目标会话不会被之前的搜索和未读筛选隐藏。
    // 构造方法：只显示含“林”的未读会话，切到好友并选择陈默，检查资料后点击发消息。
    // 输入数据：未读关键词“林”，已读好友陈默对应会话 10006。
    // 预期行为：看资料不拉历史，发消息后恢复全部会话、清空搜索并只加载陈默。
    const { user, rail, sidebar, load, search, unread, active } = setup();
    await user.click(unread());
    await user.type(search(), "林");
    expect(sidebar.queryByText("陈默")).toBeNull();
    await user.click(rail.getByRole("button", { name: "好友" }));
    const friends = within(screen.getByRole("navigation", { name: "好友列表" }));
    await user.click(friends.getByRole("button", { name: "陈默" }));
    const profile = within(screen.getByRole("region", { name: "联系人资料" }));
    expect(profile.getByRole("heading", { name: "陈默" })).toBeInTheDocument();
    expect(load).not.toHaveBeenCalled();
    await user.click(profile.getByRole("button", { name: "发消息" }));
    expect(rail.getByRole("button", { name: "消息" })).toHaveAttribute("aria-current", "page");
    expect(search()).toHaveValue("");
    expect(sidebar.getByRole("button", { name: "全部" })).toHaveAttribute("aria-pressed", "true");
    active("陈默");
    expect(load).toHaveBeenCalledExactlyOnceWith(10006);
  });
});
