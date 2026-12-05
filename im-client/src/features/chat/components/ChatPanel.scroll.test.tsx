import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ChatApiError } from "../api";
import type { ChatConversation, ChatMessage } from "../types";
import { ChatPanel } from "./ChatPanel";

const MESSAGE_HEIGHT = 100;
const LIST_HEIGHT = 100;
const LIST_TOP = 40;

function createConversation(conversationId: number, sequences: number[], readSeq = 0): ChatConversation {
  const messages: ChatMessage[] = sequences.map((sequence) => ({
    conversationId,
    localKey: `message-${sequence}`,
    messageId: `message-${sequence}`,
    clientMessageId: `client-${sequence}`,
    conversationSeq: sequence,
    senderUserId: 2,
    messageType: "text",
    content: { text: `消息 ${sequence}` },
    localStatus: "accepted",
    createdAt: "2026-08-30T08:00:00.000Z",
    clientSentAt: "2026-08-30T08:00:00.000Z",
    displayTime: "08:00",
    showTime: false,
    showAvatar: false,
  }));

  return {
    conversationId,
    type: "direct",
    name: `会话 ${conversationId}`,
    avatar: "聊",
    tone: "orange",
    status: "在线",
    participants: { 2: { userId: 2, name: "好友", avatar: "友", tone: "orange" } },
    messages,
    readSeq,
  };
}

function chat(conversation: ChatConversation, options: Partial<ComponentProps<typeof ChatPanel>> = {}) {
  return (
    <ChatPanel
      conversation={conversation}
      self={{ userId: 1, account: "me", name: "我", avatar: "我", tone: "blue" }}
      connectionLabel="在线"
      draft=""
      canSend={false}
      statusMessage=""
      isHistoryLoading={false}
      historyError={null}
      hasMoreHistory={false}
      onLoadOlderHistory={vi.fn()}
      onRetryHistory={vi.fn()}
      isDetailOpen={false}
      onReturnToSessions={vi.fn()}
      onOpenDetail={vi.fn()}
      onToolPreview={vi.fn()}
      onSendText={vi.fn()}
      onRetryMessage={vi.fn()}
      {...options}
    />
  );
}

function mockMessageListLayout({ useLayoutOffsets = false } = {}) {
  let visible = true;
  let messageTranslation = 0;
  const listSelector = '[aria-label="消息列表"]';
  const getMessageRows = (list: Element) => Array.from(list.querySelectorAll("[data-message-key]"));
  const originalClientHeight = Object.getOwnPropertyDescriptor(Element.prototype, "clientHeight")!.get!;
  const originalScrollHeight = Object.getOwnPropertyDescriptor(Element.prototype, "scrollHeight")!.get!;
  const originalSetScrollTop = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop")!.set!;
  const originalGetRect = HTMLElement.prototype.getBoundingClientRect;

  vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(function (this: Element) {
    return this.matches(listSelector) ? (visible ? LIST_HEIGHT : 0) : originalClientHeight.call(this);
  });
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(function (this: Element) {
    if (!this.matches(listSelector)) return originalScrollHeight.call(this);
    return visible ? Math.max(LIST_HEIGHT, getMessageRows(this).length * MESSAGE_HEIGHT) : 0;
  });
  vi.spyOn(Element.prototype, "scrollTop", "set").mockImplementation(function (this: Element, value: number) {
    const scrollTop = this.matches(listSelector)
      ? Math.max(0, Math.min(value, this.scrollHeight - this.clientHeight))
      : value;
    originalSetScrollTop.call(this, scrollTop);
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.matches(listSelector)) return new DOMRect(0, LIST_TOP, 300, this.clientHeight);
    const list = this.closest<HTMLElement>(listSelector);
    if (list && this.hasAttribute("data-message-key")) {
      const index = getMessageRows(list).indexOf(this);
      return new DOMRect(0, LIST_TOP + index * MESSAGE_HEIGHT - list.scrollTop + messageTranslation, 300, MESSAGE_HEIGHT);
    }
    return originalGetRect.call(this);
  });

  if (useLayoutOffsets) {
    vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute("data-message-key") ? this.closest(listSelector) : null;
    });
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
      const list = this.closest(listSelector);
      return list && this.hasAttribute("data-message-key") ? getMessageRows(list).indexOf(this) * MESSAGE_HEIGHT : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute("data-message-key") ? MESSAGE_HEIGHT : 0;
    });
  }

  return {
    hide: () => { visible = false; },
    show: () => { visible = true; },
    translateMessages: (pixels: number) => { messageTranslation = pixels; },
  };
}

function messageList() {
  return screen.getByRole("region", { name: "消息列表" });
}

function scrollTo(top: number) {
  const list = messageList();
  list.scrollTop = top;
  fireEvent.scroll(list);
}

function offsetOfMessage(sequence: number) {
  const row = screen.getByText(`消息 ${sequence}`).closest("article")!;
  return row.getBoundingClientRect().top - messageList().getBoundingClientRect().top;
}

describe("ChatPanel conversation scroll restoration", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("restores each conversation's anchor after older and newer messages were added while away", () => {
    // 测试目标：验证不同会话独立恢复，且插入旧消息和追加新消息不会挪动原来在看的消息。
    // 构造方法：在 A 和 B 分别滚到历史位置，为离开的 A 前插一条历史并追加一条新消息，再往返两次。
    // 输入数据：A 原滚动值 125，B 原滚动值 235，A 新增序号 2 和 9，已读到序号 8。
    // 预期行为：A 的消息 4 和 B 的消息 13 各自恢复为相同偏移，A 显示一条未读消息。
    mockMessageListLayout();
    const a = createConversation(42, [3, 4, 5, 6, 7, 8], 8);
    const b = createConversation(43, [11, 12, 13, 14, 15, 16], 16);
    const view = render(chat(a));
    const list = messageList();
    const programmaticScroll = vi.fn(({ top }: ScrollToOptions) => { list.scrollTop = top ?? list.scrollTop; });
    Object.defineProperty(list, "scrollTo", { configurable: true, value: programmaticScroll });
    scrollTo(125);
    const aOffset = offsetOfMessage(4);

    view.rerender(chat(b));
    scrollTo(235);
    const bOffset = offsetOfMessage(13);

    view.rerender(chat(createConversation(42, [2, 3, 4, 5, 6, 7, 8, 9], 8)));
    expect(list.scrollTop).toBe(225);
    expect(offsetOfMessage(4)).toBe(aOffset);
    expect(programmaticScroll).toHaveBeenLastCalledWith({ top: 225, behavior: "instant" });
    expect(screen.getByRole("button", { name: "跳转到最新消息，1 条未读" })).toBeInTheDocument();

    view.rerender(chat(b));
    expect(list.scrollTop).toBe(235);
    expect(offsetOfMessage(13)).toBe(bOffset);
  });

  it("opens new conversations at the bottom and follows new messages when returning to a conversation left there", () => {
    // 测试目标：验证第一次打开以及离开时位于末尾的会话均展示最新消息。
    // 构造方法：首次打开 A 和 B，离开时保留 A 的贴底状态，随后为 A 追加新消息并切回。
    // 输入数据：A 初始 5 条、B 初始 3 条，A 切回时已有 6 条消息。
    // 预期行为：两次首次进入分别跳到 400 和 200，A 切回时定位到新的末尾 500。
    mockMessageListLayout();
    const view = render(chat(createConversation(42, [1, 2, 3, 4, 5])));
    expect(messageList().scrollTop).toBe(400);

    view.rerender(chat(createConversation(43, [11, 12, 13])));
    expect(messageList().scrollTop).toBe(200);

    view.rerender(chat(createConversation(42, [1, 2, 3, 4, 5, 6])));
    expect(messageList().scrollTop).toBe(500);
  });

  it("restores the settled row offset while messages animate into view", () => {
    // 测试目标：验证消息入场动画的 transform 不会改变恢复后的布局位置。
    // 构造方法：在 A 保存可见消息位置，切到 B，再让 A 带入场偏移重新渲染并结束动画。
    // 输入数据：A 原滚动值 125px，消息动画开始时视觉下移 7px。
    // 预期行为：恢复仍写入 125px，动画结束后消息 4 回到原来的视口偏移。
    const layout = mockMessageListLayout({ useLayoutOffsets: true });
    const a = createConversation(42, [3, 4, 5, 6, 7]);
    const view = render(chat(a));
    scrollTo(125);
    const originalOffset = offsetOfMessage(4);
    view.rerender(chat(createConversation(43, [11, 12, 13])));

    layout.translateMessages(7);
    view.rerender(chat(a));
    expect(messageList().scrollTop).toBe(125);
    expect(offsetOfMessage(4)).toBe(originalOffset + 7);
    layout.translateMessages(0);
    expect(offsetOfMessage(4)).toBe(originalOffset);
  });

  it("waits for the first history load and restores by sequence when the same message has a new local key", () => {
    // 测试目标：验证聊天组件重挂载且首批历史请求失败时仍能在重试后恢复浏览位置。
    // 构造方法：共享登录期间的位置记录并重挂载聊天，依次显示历史未就绪、加载失败和重试成功。
    // 输入数据：旧位置为 125，重试后序号 4 不变但 localKey 改变，列表前方新增序号 2。
    // 预期行为：未就绪和失败时不覆盖位置，重试成功后恢复消息 4 原来的偏移。
    mockMessageListLayout();
    const scrollPositions: NonNullable<ComponentProps<typeof ChatPanel>["scrollPositions"]> = new Map();
    const original = render(chat(createConversation(42, [3, 4, 5, 6, 7, 8]), { scrollPositions }));
    scrollTo(125);
    const oldOffset = offsetOfMessage(4);
    original.unmount();

    const partial = createConversation(42, [5, 6, 7, 8]);
    const reloaded = render(chat(partial, { scrollPositions, hasLoadedInitialHistory: false }));
    expect(messageList().scrollTop).toBe(0);
    reloaded.rerender(chat(partial, {
      scrollPositions,
      hasLoadedInitialHistory: false,
      historyError: new ChatApiError("internal_error"),
    }));
    expect(messageList().scrollTop).toBe(0);

    const ready = createConversation(42, [2, 3, 4, 5, 6, 7, 8]);
    ready.messages[2] = { ...ready.messages[2], localKey: "server-message-4" };
    reloaded.rerender(chat(ready, { scrollPositions, hasLoadedInitialHistory: true }));
    expect(messageList().scrollTop).toBe(225);
    expect(offsetOfMessage(4)).toBe(oldOffset);
  });

  it("clamps the saved pixel position when the original message is absent from the loaded history", () => {
    // 测试目标：验证锚点找不到时，备用像素值安全限制在当前可滚动范围内。
    // 构造方法：在 A 记录历史位置，切到 B，再分别切回旧锚点缺失的长、短两种列表。
    // 输入数据：A 原来滚动到 330，首次切回的最大滚动距离为 400，再次切回时只有 100。
    // 预期行为：首次切回沿用 330，再次切回将其限制到位置 100。
    mockMessageListLayout();
    const view = render(chat(createConversation(42, [3, 4, 5, 6, 7, 8])));
    scrollTo(330);
    view.rerender(chat(createConversation(43, [11, 12, 13])));

    view.rerender(chat(createConversation(42, [7, 8, 9, 10, 11]), { hasLoadedInitialHistory: true }));
    expect(messageList().scrollTop).toBe(330);
    view.rerender(chat(createConversation(43, [11, 12, 13])));

    view.rerender(chat(createConversation(42, [7, 8]), { hasLoadedInitialHistory: true }));
    expect(messageList().scrollTop).toBe(100);
  });

  it("ignores the restoration scroll near the top and loads history on the next user scroll", () => {
    // 测试目标：验证程序恢复靠近列表顶部时不会自动请求旧消息，用户随后上滑仍可加载。
    // 构造方法：保存 A 的靠顶位置，切到 B，再切回有更多历史可加载的 A，依次模拟恢复和用户滚动事件。
    // 输入数据：A 恢复到 20 像素，随后用户滚动到 10 像素，均在顶部阈值内。
    // 预期行为：恢复事件不调用加载回调，随后真实位置改变时只调用一次。
    mockMessageListLayout();
    const a = createConversation(42, [3, 4, 5, 6]);
    const loadOlder = vi.fn();
    const view = render(chat(a));
    scrollTo(20);
    view.rerender(chat(createConversation(43, [11, 12, 13])));

    view.rerender(chat(a, { hasMoreHistory: true, onLoadOlderHistory: loadOlder }));
    expect(messageList().scrollTop).toBe(20);
    fireEvent.scroll(messageList());
    expect(loadOlder).not.toHaveBeenCalled();

    scrollTo(10);
    expect(loadOlder).toHaveBeenCalledTimes(1);
  });

  it("loads earlier messages when wheeling up from a restored position at the very top", () => {
    // 测试目标：验证恢复到 0px 后，继续向上滚轮仍能加载更早记录。
    // 构造方法：在顶部离开 A，切回有旧记录的 A，派发浏览器排队的滚动事件，再向上滚动两次。
    // 输入数据：恢复位置 0px，两次滚轮 deltaY=-30。
    // 预期行为：恢复事件不分页，两次向上滚轮只触发一次加载请求。
    mockMessageListLayout();
    const a = createConversation(42, [3, 4, 5, 6]);
    const loadOlder = vi.fn();
    const view = render(chat(a));
    scrollTo(0);
    view.rerender(chat(createConversation(43, [11, 12, 13])));
    view.rerender(chat(a, { hasMoreHistory: true, onLoadOlderHistory: loadOlder }));
    const list = messageList();
    expect(list.scrollTop).toBe(0);
    fireEvent.scroll(list);
    expect(loadOlder).not.toHaveBeenCalled();
    fireEvent.wheel(list, { deltaY: -30 });
    fireEvent.wheel(list, { deltaY: -30 });
    expect(loadOlder).toHaveBeenCalledTimes(1);
  });

  it("restores the same conversation after a hidden list briefly reports a zero position", () => {
    // 测试目标：验证窄屏返回会话列表后，即使隐藏时滚动值归零，重新打开同一会话仍恢复原位置。
    // 构造方法：记录消息偏移，隐藏列表并模拟零值滚动，再显示相同会话。
    // 输入数据：同一会话原滚动值 125，隐藏时读到 0。
    // 预期行为：隐藏时的值不覆盖原记录，显示后恢复到 125 及原消息偏移。
    const layout = mockMessageListLayout();
    const conversation = createConversation(42, [3, 4, 5, 6, 7, 8]);
    const view = render(chat(conversation, { scrollVisibilityKey: "messages/chat" }));
    scrollTo(125);
    const originalOffset = offsetOfMessage(4);

    layout.hide();
    view.rerender(chat(conversation, { scrollVisibilityKey: "messages/sessions" }));
    scrollTo(0);

    layout.show();
    view.rerender(chat(conversation, { scrollVisibilityKey: "messages/chat" }));
    expect(messageList().scrollTop).toBe(125);
    expect(offsetOfMessage(4)).toBe(originalOffset);
  });
});
