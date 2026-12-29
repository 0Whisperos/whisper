import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthSession } from "../../login/types";
import type { ChatMessageCreatedFrame } from "../../chat-connection/types";
import { loadConversationMessages, loadCurrentUser, loadFriends } from "../api";
import type { ChatMessageDto, ChatMessagePageDto } from "../types";
import { useChatData } from "./useChatData";
import { useChatMessaging } from "./useChatMessaging";

vi.mock("../api", async importOriginal => ({
  ...await importOriginal<typeof import("../api")>(),
  loadCurrentUser: vi.fn(),
  loadFriends: vi.fn(),
  loadConversationMessages: vi.fn(),
}));

const session: AuthSession = {
  userId: 1, accessToken: "access", refreshToken: "refresh", refreshTokenPersistence: "session_only",
  accessTokenExpiresAt: "2026-12-21T12:15:00Z", imChatWsUrl: "wss://chat.test/ws",
};
const timestamp = "2026-12-21T12:00:00Z";
const message = (seq: number): ChatMessageDto => ({
  messageId: `m${seq}`, conversationId: 42, conversationSeq: seq, senderUserId: 2,
  clientMessageId: `client-${seq}`, messageType: "text", content: { text: `消息 ${seq}` }, createdAt: timestamp,
});
const initial: ChatMessagePageDto = {
  messages: [message(1), message(2)], hasMore: false, lastSeq: 2, deliveredSeq: 2, readSeq: 2,
  peerDeliveredSeq: 0, peerReadSeq: 0,
};

function creation(seq: number): ChatMessageCreatedFrame {
  const row = message(seq);
  return {
    type: "message_created",
    payload: { event_id: `created-${seq}`, message: {
      message_id: row.messageId, conversation_id: row.conversationId, conversation_seq: row.conversationSeq,
      sender_user_id: row.senderUserId, client_message_id: row.clientMessageId, message_type: row.messageType,
      content: row.content, created_at: row.createdAt,
    } },
  };
}

beforeEach(() => {
  const me = { userId: 1, account: "10000001", nickname: "小林", signature: "", avatarObjectKey: null };
  vi.mocked(loadCurrentUser).mockResolvedValue(me);
  vi.mocked(loadFriends).mockResolvedValue([{
    ...me, userId: 2, account: "10000002", nickname: "小张", friendshipState: "active", conversationId: 42,
  }]);
  vi.mocked(loadConversationMessages).mockReset();
});

async function loadWhileReceiving(seq: number) {
  let resolveHistory!: (page: ChatMessagePageDto) => void;
  vi.mocked(loadConversationMessages)
    .mockReturnValueOnce(new Promise(resolve => { resolveHistory = resolve; }))
    .mockResolvedValue({ ...initial, messages: [] });
  const sendDeliveredAck = vi.fn();
  const sendReadAck = vi.fn();
  const { result } = renderHook(() => {
    const chat = useChatData("https://api.test", session);
    const messaging = useChatMessaging({
      data: chat.data, updateData: chat.updateData, sendTextMessage: vi.fn(),
      sendDeliveredAck, sendReadAck, reloadHistory: chat.retryHistory,
    });
    return { chat, messaging };
  });
  await waitFor(() => expect(result.current.chat.data?.conversations[42]).toBeDefined());
  // Match the active conversation's history callback in AuthenticatedShell.
  let loaded!: Promise<void>;
  act(() => {
    loaded = result.current.chat.loadHistory(42).then(delivered => {
      if (delivered !== null) sendDeliveredAck(42, delivered);
    });
  });
  act(() => result.current.messaging.handleServerFrame(creation(seq)));
  expect(sendDeliveredAck).not.toHaveBeenCalled();
  await act(async () => {
    resolveHistory(initial);
    await loaded;
  });
  return { result, sendDeliveredAck, sendReadAck };
}

describe("delivery when live messages race initial history", () => {
  it("acknowledges the contiguous live tail, then allows a visible read after delivery confirmation", async () => {
    // 测试目标：历史响应不能使在途收到的连续新消息永久无法送达和已读。
    // 构造方法：挂起历史请求，注入实时消息，再返回较早快照，分别在送达确认前后模拟消息可见。
    // 输入数据：会话 42 的历史为 1、2，服务端已送达和已读到 2，实时消息序号为 3。
    // 预期行为：按序合并三条消息，共用的补拉请求只上报一次送达到 3，收到确认后方可上报已读到 3。
    const { result, sendDeliveredAck, sendReadAck } = await loadWhileReceiving(3);
    const conversation = () => result.current.chat.data?.conversations[42];
    expect(conversation()?.messages.map(row => row.conversationSeq)).toEqual([1, 2, 3]);
    expect(sendDeliveredAck).toHaveBeenCalledExactlyOnceWith(42, 3);
    act(() => result.current.messaging.markReadThrough(42, 3));
    expect(sendReadAck).not.toHaveBeenCalled();
    act(() => result.current.messaging.handleServerFrame({
      type: "delivered_ack_accepted", request_id: "delivered-3",
      payload: { conversation_id: 42, delivered_seq: 3, delivered_at: timestamp },
    }));
    act(() => result.current.messaging.markReadThrough(42, 3));
    expect(sendReadAck).toHaveBeenCalledExactlyOnceWith(42, 3);
  });

  it("never advances delivery or read across a sequence gap", async () => {
    // 测试目标：合并实时消息与历史页时仍须保留连续送达的约束。
    // 构造方法：挂起同一首屏请求，跳过中间一条消息并让后续补拉暂时返回空列表。
    // 输入数据：会话 42 仅收到历史 1、2 和实时 4，服务端已送达、已读到 2，序号 3 缺失。
    // 预期行为：保留 4 的正文，但不向服务端上报超前的送达或已读回执。
    const { result, sendDeliveredAck, sendReadAck } = await loadWhileReceiving(4);
    expect(result.current.chat.data?.conversations[42].messages.map(row => row.conversationSeq)).toEqual([1, 2, 4]);
    act(() => result.current.messaging.markReadThrough(42, 4));
    expect(sendDeliveredAck).not.toHaveBeenCalled();
    expect(sendReadAck).not.toHaveBeenCalled();
  });
});
