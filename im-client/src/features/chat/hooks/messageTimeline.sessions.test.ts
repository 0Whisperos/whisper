import { describe, expect, it } from "vitest";
import type { ChatData } from "../types";
import {
  insertPendingRichMessage, insertPendingTextMessage, mergeOfficialMessage, type ServerTextMessage,
} from "./messageTimeline";

function chats(): ChatData {
  const sessions = [41, 42, 43].map(conversationId => ({
    id: String(conversationId), conversationId, type: "direct" as const, name: "好友" + conversationId,
    avatar: "友", tone: "blue" as const, preview: "", time: "", unread: conversationId - 40,
  }));
  return {
    self: { userId: 1, name: "我", account: "self", avatar: "我", tone: "blue" },
    sessions, contacts: [], contactSections: [],
    conversations: Object.fromEntries(sessions.map(row => [row.conversationId, {
      ...row, status: "在线", participants: {}, messages: [],
    }])),
  };
}

function event(conversationId: number, sequence: number): ServerTextMessage {
  return {
    conversation_id: conversationId, conversation_seq: sequence, sender_user_id: conversationId,
    message_id: `message-${conversationId}-${sequence}`, client_message_id: `client-${conversationId}-${sequence}`,
    message_type: "text", content: { text: "消息 " + sequence },
    created_at: new Date(2026, 11, 21, 10, sequence).toISOString(),
  };
}

function order(data: ChatData) {
  return data.sessions.map(item => item.conversationId);
}

describe("timeline activity and session order", () => {
  it("promotes a new live message without disturbing other rows or unread counts", () => {
    // 测试目标：收到实时新消息时仅将所属会话移到最前，未读计数保持独立。
    // 构造方法：从三个有未读的会话开始，先向最后一行推送消息，再向原第二行推送消息。
    // 输入数据：会话 41、42、43 未读分别为 1、2、3，推送到 43 和 42。
    // 预期行为：依次变成 43、41、42 和 42、43、41，未读随行移动且输入快照不变。
    const initial = chats();
    const first = mergeOfficialMessage(initial, event(43, 1));
    const second = mergeOfficialMessage(first, event(42, 2));
    expect(order(initial)).toEqual([41, 42, 43]);
    expect(order(first)).toEqual([43, 41, 42]);
    expect(order(second)).toEqual([42, 43, 41]);
    expect(second.sessions.map(row => row.unread)).toEqual([2, 3, 1]);
  });

  it("merges both initial and older history without promoting the conversation", () => {
    // 测试目标：打开新会话与向上翻页都不会把历史数据当作新消息。
    // 构造方法：给空会话加载首屏，另一会话收到实时消息后再分页补入更早历史。
    // 输入数据：42 的首屏序号 8、43 的实时序号 9、42 的历史序号 2。
    // 预期行为：首屏顺序不变，翻页后 43 仍在列表顶部，42 的正文明细按 2、8 排列。
    const opened = mergeOfficialMessage(chats(), event(42, 8), "history");
    expect(order(opened)).toEqual([41, 42, 43]);
    const live = mergeOfficialMessage(opened, event(43, 9));
    const paged = mergeOfficialMessage(live, event(42, 2), "history");
    expect(order(paged)).toEqual([43, 41, 42]);
    expect(paged.conversations[42].messages.map(m => m.conversationSeq)).toEqual([2, 8]);
  });

  it("keeps duplicates and out-of-order events behind more recent activity", () => {
    // 测试目标：相同消息重推或补齐较早序号时，不能再次把旧会话移到最前。
    // 构造方法：向 42、43 依次推送消息，重放 42 的旧通知，再补发遗漏的较早消息。
    // 输入数据：42 序号 5、43 序号 6、重复的 42 序号 5、迟到的 42 序号 4。
    // 预期行为：43 始终在首位，重复事件没有产生多余行，迟到消息插到正确的位置。
    const first = mergeOfficialMessage(chats(), event(42, 5));
    const latest = mergeOfficialMessage(first, event(43, 6));
    const duplicate = mergeOfficialMessage(latest, event(42, 5));
    expect(order(duplicate)).toEqual([43, 42, 41]);
    const delayed = mergeOfficialMessage(duplicate, event(42, 4));
    expect(order(delayed)).toEqual([43, 42, 41]);
    expect(delayed.conversations[42].messages.map(m => m.conversationSeq)).toEqual([4, 5]);
  });

  it("checks the known sequence even when a page has not filled in the message list", () => {
    // 测试目标：当前消息数组不完整时，补齐已知序号不能导致会话被误移至首位。
    // 构造方法：会话已知服务端最新序号而正文尚为空，依次接收更早、相同和真正更新的序号。
    // 输入数据：42 的 lastSeq 为 10，收到序号 9、10、11；起始会话为 41、42、43。
    // 预期行为：9、10 补齐正文且不改变顺序，11 才将 42 移到最前。
    const initial = chats();
    initial.conversations[42].lastSeq = 10;
    const earlier = mergeOfficialMessage(initial, event(42, 9));
    expect(order(earlier)).toEqual([41, 42, 43]);
    const known = mergeOfficialMessage(earlier, event(42, 10));
    expect(order(known)).toEqual([41, 42, 43]);
    expect(known.conversations[42].messages.map(m => m.conversationSeq)).toEqual([9, 10]);
    expect(order(mergeOfficialMessage(known, event(42, 11)))).toEqual([42, 41, 43]);
  });

  it("removes a stale local copy of an accepted message without sorting the session again", () => {
    // 测试目标：去除残留的本地副本属于去重，不能再次调整会话顺序。
    // 构造方法：分别构造历史已确认消息和同一发送请求的本地副本，合并到同一快照后重放确认。
    // 输入数据：42 中本人序号 3 的正式消息和同 client ID 的本地消息，41 当前排第一。
    // 预期行为：只保留一条正式消息，列表仍是 41、42、43。
    const ack = { ...event(42, 3), sender_user_id: 1 };
    const pending = insertPendingTextMessage(chats(), {
      senderUserId: 1, conversationId: 42, clientMessageId: ack.client_message_id,
      text: "消息 3", clientSentAt: ack.created_at,
    });
    const overlapping = mergeOfficialMessage(chats(), ack, "history");
    overlapping.conversations[42].messages.push(pending.conversations[42].messages[0]);
    const result = mergeOfficialMessage(overlapping, ack);
    expect(order(result)).toEqual([41, 42, 43]);
    expect(result.conversations[42].messages).toMatchObject([{ messageId: ack.message_id, localStatus: "accepted" }]);
  });

  it.each(["text", "rich"] as const)("promotes a pending %s once, independently of acknowledgement delay", kind => {
    // 测试目标：文本和图文在本地提交时立即排序，稍后的服务端确认只合并消息。
    // 构造方法：本地向 42 发送，在另一会话收到新消息后再合并原消息的确认和推送。
    // 输入数据：本地文本或带附件 photo 的图文，42 序号 1、43 序号 2。
    // 预期行为：42 先移到最前，43 在确认后仍居首，42 只有一条已确认的消息。
    const original = event(42, 1);
    const input = { senderUserId: 1, conversationId: 42, clientMessageId: original.client_message_id, clientSentAt: original.created_at };
    const blocks = [{ type: "image" as const, attachment_id: "photo" }];
    const pending = kind === "text"
      ? insertPendingTextMessage(chats(), { ...input, text: "消息 1" })
      : insertPendingRichMessage(chats(), { ...input, blocks });
    expect(order(pending)).toEqual([42, 41, 43]);
    const later = mergeOfficialMessage(pending, event(43, 2));
    const ack = { ...original, sender_user_id: 1, message_type: kind, content: kind === "rich" ? { blocks } : original.content };
    const accepted = mergeOfficialMessage(later, ack);
    const replay = mergeOfficialMessage(accepted, ack);
    expect(order(accepted)).toEqual([43, 42, 41]);
    expect(order(replay)).toEqual([43, 42, 41]);
    expect(replay.conversations[42].messages).toMatchObject([
      { localStatus: "accepted", localKey: pending.conversations[42].messages[0].localKey, messageType: kind },
    ]);
  });
});
