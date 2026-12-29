import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ChatBusinessServerFrame } from "../../chat-connection/types";
import { chatMockData } from "../mockData";
import type { ChatData } from "../types";
import { loadUnreadCounts } from "../unreadApi";
import { useUnreadCounts } from "./useUnreadCounts";

vi.mock("../unreadApi", () => ({ loadUnreadCounts: vi.fn() }));
const load = vi.mocked(loadUnreadCounts);
const first = 10002, second = 10006;
const date = "2026-12-21T10:00:00Z";
const friendship: ChatBusinessServerFrame = { type: "friend_request_updated", payload: { request_id: 5, status: "accepted" } };
const read = (id: number): ChatBusinessServerFrame => ({
  type: "read_ack_accepted", request_id: "read", payload: { conversation_id: id, read_seq: 3, read_at: date },
});
const created: ChatBusinessServerFrame = {
  type: "message_created", payload: { event_id: "create", message: {
    conversation_id: first, conversation_seq: 4, message_id: "m", sender_user_id: 20002,
    message_type: "text", content: { text: "早上好" }, client_message_id: "client", created_at: date,
  } },
};
const recall = { conversation_id: second, conversation_seq: 5, sender_user_id: 20006, recalled_at: date, message_id: "r" };

function fixture(userId = 20001): ChatData {
  const data = structuredClone(chatMockData);
  data.self.userId = userId;
  data.sessions = data.sessions.filter(s => s.conversationId === first || s.conversationId === second);
  data.contacts = data.contacts.filter(c => c.conversationId === first || c.conversationId === second);
  return data;
}

function setup(data: ChatData | null = fixture()) {
  let current = data;
  const update = vi.fn((fn: (previous: ChatData | null) => ChatData | null) => { current = fn(current); });
  const props = { base: "https://api.test", token: "jwt", data, connection: "c1" as string | null };
  const hook = renderHook((p: typeof props) => useUnreadCounts(p.base, p.token, p.data, p.connection, update), { initialProps: props });
  return {
    props, update, unmount: hook.unmount,
    rerender(next: typeof props) { current = next.data; hook.rerender(next); },
    snapshot: () => current,
    counts: () => current?.sessions.map(s => s.unread),
    emit(...frames: ChatBusinessServerFrame[]) { act(() => frames.forEach(frame => hook.result.current(frame))); },
  };
}

function delayNext() {
  let release!: (value: Map<number, number>) => void;
  load.mockReturnValueOnce(new Promise(resolve => { release = resolve; }));
  return async (...pairs: [number, number][]) => { await act(async () => release(new Map(pairs))); };
}

async function flush() {
  await act(async () => { await vi.runOnlyPendingTimersAsync(); });
}

beforeEach(() => { vi.useFakeTimers(); load.mockReset().mockResolvedValue(new Map()); });
afterEach(() => { vi.useRealTimers(); });

describe("unread count synchronization", () => {
  it("waits for a conversation and merges only counts into the existing session rows", async () => {
    // 测试目标：首次查询不应改变已有预览、历史、回执或草稿，好友顺序变化不重复请求。
    // 构造方法：先渲染空账号和无会话联系人，再补上有效会话、接收计数并交换好友顺序。
    // 输入数据：会话 10002、10006 与本地不存在的 99，分别为 0、4、9 条未读。
    // 预期行为：仅有效会话就绪时发一次全量请求，只更新已有会话的 unread。
    const h = setup(null);
    const data = fixture();
    h.rerender({ ...h.props, data: { ...data, contacts: data.contacts.map(c => ({ ...c, conversationId: undefined })) } });
    expect(load).not.toHaveBeenCalled();
    load.mockResolvedValueOnce(new Map([[first, 0], [second, 4], [99, 9]]));
    h.rerender({ ...h.props, data });
    await flush();
    expect(h.snapshot()).toEqual({ ...data, sessions: data.sessions.map((s, i) => ({ ...s, unread: i ? 4 : 0 })) });
    h.rerender({ ...h.props, data: { ...data, contacts: data.contacts.slice().reverse() } });
    expect(load).toHaveBeenCalledExactlyOnceWith(h.props.base, "jwt", [], expect.any(AbortSignal));
  });

  it("combines duplicate message, read and recall events and ignores peer receipts", async () => {
    // 测试目标：同批重复消息、已读与撤回仅按受影响 ID 刷新，对端回执不改变本人计数。
    // 构造方法：启动全量查询后发出重复的新消息、自身已读、撤回通知与确认，再单独发对端回执。
    // 输入数据：两个会话的六个重叠事件，以及会话 10006 的对端已读上报。
    // 预期行为：合并成一次双 ID 请求，未读分别为 1 和 0，对端回执不再触发请求。
    const h = setup();
    await flush();
    load.mockResolvedValueOnce(new Map([[first, 1], [second, 0]]));
    h.emit(created, created, read(first), read(first),
      { type: "message_recalled", payload: { ...recall, event_id: "recalled" } },
      { type: "recall_message_accepted", request_id: "recall", payload: recall });
    expect(load).toHaveBeenCalledTimes(1);
    await flush();
    expect(h.counts()).toEqual([1, 0]);
    h.emit({ type: "conversation_receipt_updated", payload: {
      conversation_id: second, user_id: 20006, delivered_seq: 8, read_seq: 7,
    } });
    await flush();
    expect(load.mock.calls.map(call => call[2])).toEqual([[], [first, second]]);
  });

  it("invalidates a delayed snapshot as soon as a single conversation changes", async () => {
    // 测试目标：后续请求仍在合并等待时，先到的过期结果也不能回滚该会话。
    // 构造方法：挂起首屏查询，收到会话一的读取确认，释放首屏后再完成定向刷新。
    // 输入数据：过期快照 8 和 6，最新会话一为 0，原始会话一为 2。
    // 预期行为：等待期间会话一仍为 2，会话二直接合并为 6，随后结果为 0 和 6。
    const release = delayNext();
    const h = setup();
    h.emit(read(first));
    await release([first, 8], [second, 6]);
    expect(h.counts()).toEqual([2, 6]);
    load.mockResolvedValueOnce(new Map([[first, 0]]));
    await flush();
    expect(load.mock.calls[1][2]).toEqual([first]);
    expect(h.counts()).toEqual([0, 6]);
  });

  it("does not let an older response overwrite a full refresh after a friendship event", async () => {
    // 测试目标：好友变化导致全量重查时，旧请求不能覆盖已经返回的新结果。
    // 构造方法：挂起首次加载，在联系人集合未变时通知好友更新并完成第二次全量，再释放首批。
    // 输入数据：最新快照计数 0 和 3，随后过期快照返回 9 和 7。
    // 预期行为：仍显示 0 和 3，不因旧全量响应或好友刷新次序而回退。
    const release = delayNext();
    const h = setup();
    load.mockResolvedValueOnce(new Map([[first, 0], [second, 3]]));
    h.emit(friendship);
    await flush();
    expect(load.mock.calls.map(call => call[2])).toEqual([[], []]);
    expect(h.counts()).toEqual([0, 3]);
    await release([first, 9], [second, 7]);
    expect(h.counts()).toEqual([0, 3]);
  });

  it("keeps 50 IDs scoped and promotes 51 to a full snapshot that supersedes older counts", async () => {
    // 测试目标：验证单批查询上限，并确保自动升级的全量结果覆盖旧快照。
    // 构造方法：挂起首次加载，分两批发送 50、51 个不同会话的已读事件，最后释放首批响应。
    // 输入数据：新增会话 30000 至 30049，第二批再加入 10002，未触发事件的 10006 新旧值为 1 和 8。
    // 预期行为：首批定向查询，第二批全量获取，10006 的新值不被迟到结果覆盖。
    const data = fixture();
    const ids = Array.from({ length: 50 }, (_, i) => 30000 + i);
    for (const conversationId of ids) {
      const id = String(conversationId);
      data.contacts.push({ ...data.contacts[0], id, userId: conversationId + 10000, conversationId });
      data.sessions.push({ ...data.sessions[0], id, conversationId });
    }
    const release = delayNext();
    const h = setup(data);
    h.emit(...ids.map(read));
    await flush();
    load.mockResolvedValueOnce(new Map([[first, 0], [second, 1]]));
    h.emit(...ids.map(read), read(first));
    await flush();
    expect(load.mock.calls.map(call => call[2])).toEqual([[], ids, []]);
    await release([second, 8]);
    expect(h.counts()?.slice(0, 2)).toEqual([0, 1]);
  });

  it("isolates pending timers and in-flight requests across accounts and unmount", async () => {
    // 测试目标：换号、切服务及卸载时清理在途请求和等待合并的批次。
    // 构造方法：挂起两个账号的初始请求，分别在定向刷新前换号和卸载，最后让两份响应迟到。
    // 输入数据：账号 20001 和 20009 共用会话编号，未读分别 8 与 10。
    // 预期行为：两次请求均取消，旧结果不合并，无额外定时刷新，也不跨账号写回。
    const old = delayNext();
    const h = setup();
    h.emit(read(first));
    const next = delayNext();
    h.rerender({ ...h.props, data: fixture(20009), token: "new", base: "https://other.test" });
    expect(load.mock.calls[0][3].aborted).toBe(true);
    await old([first, 8]);
    h.emit(created);
    h.unmount();
    await next([first, 10]);
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    expect(load.mock.calls[1][3].aborted).toBe(true);
    expect(h.update).not.toHaveBeenCalled();
  });

  it("preserves the last known counts on errors and recovers on a new connection", async () => {
    // 测试目标：接口不可用、重连与令牌续期时保留上一轮有效计数，按新会话凭据恢复。
    // 构造方法：初次加载后模拟已读校准失败，随后更换连接和令牌再获取全量计数。
    // 输入数据：旧计数 4、2，服务离线，新连接 c2 使用 renewed 得到 0、1。
    // 预期行为：故障时不清零，恢复时发送一次携带新凭据的全量请求。
    load.mockResolvedValueOnce(new Map([[first, 4], [second, 2]])).mockRejectedValueOnce(new Error("offline"));
    const h = setup();
    await flush();
    h.emit(read(second));
    await flush();
    expect(h.counts()).toEqual([4, 2]);
    load.mockResolvedValueOnce(new Map([[first, 0], [second, 1]]));
    h.rerender({ ...h.props, data: h.snapshot(), connection: "c2", token: "renewed" });
    await flush();
    expect(load).toHaveBeenLastCalledWith(h.props.base, "renewed", [], expect.any(AbortSignal));
    expect(h.counts()).toEqual([0, 1]);
  });
});
