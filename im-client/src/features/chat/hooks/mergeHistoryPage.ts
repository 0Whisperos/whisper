import type { ChatData, ChatMessage, ChatMessagePageDto } from "../types";
import { replyTargetToDto } from "../messageReply";
import { mergeOfficialMessage } from "./messageTimeline";

export function mergeHistoryPage(current: ChatData | null, conversationId: number, page: ChatMessagePageDto, incoming: ChatMessage[]): ChatData | null {
  if (!current?.conversations[conversationId]) return current;
  const merged = mergeConversationMessages(current, conversationId, incoming);
  const conversation = merged.conversations[conversationId];
  const peerDeliveredSeq = Math.max(conversation.peerDeliveredSeq ?? 0, page.peerDeliveredSeq);
  const peerReadSeq = Math.max(conversation.peerReadSeq ?? 0, page.peerReadSeq);
  return {
    ...merged,
    conversations: {
      ...merged.conversations,
      [conversationId]: {
        ...conversation,
        lastSeq: Math.max(conversation.lastSeq ?? 0, page.lastSeq),
        deliveredSeq: Math.max(conversation.deliveredSeq ?? 0, page.deliveredSeq),
        readSeq: Math.max(conversation.readSeq ?? 0, page.readSeq),
        peerDeliveredSeq,
        peerReadSeq,
        messages: conversation.messages.map(message => ({
          ...message,
          receipt: message.senderUserId === merged.self.userId && message.conversationSeq !== null
            ? message.conversationSeq <= peerReadSeq ? "已读" : message.conversationSeq <= peerDeliveredSeq ? "已送达" : undefined
            : undefined,
        })),
      },
    },
  };
}

function mergeConversationMessages(data: ChatData, conversationId: number, incoming: ChatMessage[]): ChatData {
  if (!data.conversations[conversationId]) {
    return data;
  }
  const messagesByID = new Map<string, ChatMessage>();
  incoming.forEach((message) => {
    if (message.messageId !== null) {
      messagesByID.set(message.messageId, message);
    }
  });
  return [...messagesByID.values()].reduce((current, message) => {
    if (message.messageId === null || message.conversationSeq === null || message.createdAt === null) {
      return current;
    }
    return mergeOfficialMessage(current, {
      message_id: message.messageId,
      conversation_id: message.conversationId,
      conversation_seq: message.conversationSeq,
      sender_user_id: message.senderUserId,
      client_message_id: message.clientMessageId,
      message_type: message.messageType,
      content: message.content,
      recalled_at: message.recalledAt,
      reply_to_message_id: message.replyToMessageId,
      reply_to: replyTargetToDto(message.replyTo),
      created_at: message.createdAt,
    }, "history");
  }, data);
}
