import type { AvatarTone, ChatConversation, ChatData, ChatFriendDto, ChatProfile, ChatSessionItem } from "../types";

const AVATAR_TONES: AvatarTone[] = ["blue", "teal", "gold", "orange", "purple", "rose", "green", "gray"];

export function buildChatData(me: {
  userId: number;
  account: string;
  nickname: string;
  signature: string;
  avatarObjectKey: string | null;
}, friends: ChatFriendDto[]): ChatData {
  const self = toSelfProfile(me);
  const contacts = friends.map((friend, index) => toContact(friend, index));
  const sessions: ChatSessionItem[] = [];
  const conversations: Record<number, ChatConversation> = {};

  for (const contact of contacts) {
    if (contact.conversationId === undefined) {
      continue;
    }
    const profile: ChatProfile = {
      userId: contact.userId,
      name: contact.name,
      avatar: contact.avatar,
      tone: contact.tone,
      signature: contact.signature,
      avatarObjectKey: contact.avatarObjectKey,
    };
    sessions.push({
      id: `conversation-${contact.conversationId}`,
      conversationId: contact.conversationId,
      name: contact.name,
      avatar: contact.avatar,
      tone: contact.tone,
      type: "direct",
      preview: "",
      time: "",
    });
    conversations[contact.conversationId] = {
      conversationId: contact.conversationId,
      type: "direct",
      name: contact.name,
      avatar: contact.avatar,
      tone: contact.tone,
      status: "状态未知",
      participants: { [profile.userId]: profile },
      messages: [],
      lastSeq: 0,
      deliveredSeq: 0,
      readSeq: 0,
      peerDeliveredSeq: 0,
      peerReadSeq: 0,
    };
  }

  return {
    self,
    sessions,
    conversations,
    contacts,
    contactSections: [{ id: "friends", label: "好友" }],
  };
}

export function toSelfProfile(profile: { userId: number; account: string; nickname: string; signature: string; avatarObjectKey: string | null }) {
  const name = displayName(profile.nickname, profile.account);
  return {
    userId: profile.userId,
    name,
    avatar: avatarLetter(name),
    tone: toneForUser(profile.userId),
    account: profile.account,
    signature: profile.signature,
    avatarObjectKey: profile.avatarObjectKey,
  };
}

function toContact(friend: ChatFriendDto, index: number) {
  const name = displayName(friend.nickname, friend.account);
  return {
    id: `user-${friend.userId}`,
    userId: friend.userId,
    name,
    avatar: avatarLetter(name),
    tone: AVATAR_TONES[index % AVATAR_TONES.length],
    account: friend.account,
    region: "未提供",
    status: "状态未知",
    conversationId: friend.conversationId ?? undefined,
    section: "friends",
    signature: friend.signature,
    avatarObjectKey: friend.avatarObjectKey,
  };
}

function displayName(nickname: string, account: string): string {
  return nickname.trim() || account;
}

function avatarLetter(name: string): string {
  return Array.from(name.trim())[0] ?? "?";
}

function toneForUser(userId: number): AvatarTone {
  return AVATAR_TONES[userId % AVATAR_TONES.length];
}

// Keep the activity order and local previews when a refresh reorders the address book.
// Only sessions present in the fresh membership list can carry data forward.
export function reconcileSessions(current: ChatSessionItem[], refreshed: ChatSessionItem[]) {
  const remaining = new Map(refreshed.map(row => [row.conversationId, row]));
  const sessions: ChatSessionItem[] = [];
  for (const row of current) {
    const latest = remaining.get(row.conversationId);
    if (!latest) continue;
    sessions.push({ ...row, name: latest.name, avatar: latest.avatar, tone: latest.tone });
    remaining.delete(row.conversationId);
  }
  sessions.push(...remaining.values());
  return sessions;
}
