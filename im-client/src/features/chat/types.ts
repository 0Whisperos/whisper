export type ConversationType = "assistant" | "direct" | "group";
export type AvatarTone = "blue" | "gray" | "gold" | "green" | "orange" | "purple" | "rose" | "teal";
export type ThemeMode = "system" | "light" | "dark";
export type WorkspaceView = "messages" | "contacts";
export type MobilePanel = "sessions" | "chat" | "contacts" | "contact-detail";
export type StatusScope = "session" | "chat" | "contacts";

export interface ChatProfile {
  userId: number;
  name: string;
  avatar: string;
  /** 仅用于当前客户端会话内的本地预览；后端返回的头像对象 key 仍单独保存在 avatarObjectKey。 */
  avatarImageUrl?: string | null;
  tone: AvatarTone;
  signature?: string;
  avatarObjectKey?: string | null;
}

export interface ChatSelfProfile extends ChatProfile {
  account: string;
}

export type EditableAvatar =
  | { action: "keep" }
  | { action: "replace"; file: File }
  | { action: "remove" };

export interface EditableSelfProfile {
  name: string;
  signature: string;
  avatar: EditableAvatar;
}

export interface ChatSessionItem {
  id: string;
  conversationId: number;
  name: string;
  avatar: string;
  tone: AvatarTone;
  type: ConversationType;
  preview: string;
  time: string;
  pinned?: boolean;
  unread?: number;
  mentionsMe?: boolean;
  muted?: boolean;
  draft?: boolean;
}

export interface TextMessageContent {
  text: string;
}

export type ChatContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; attachment_id: string; previewUrl?: string };

export type ChatMessageContent = TextMessageContent | { blocks: ChatContentBlock[] };

/** A shallow reference: the original body is provided for display, without nested replies. */
export interface ChatReplyTarget {
  recalledAt?: string | null;
  messageId: string;
  senderUserId: number;
  messageType: "text" | "rich";
  content: ChatMessageContent;
}

export interface ChatReplyTargetDto {
  recalled_at?: string | null;
  message_id: string;
  sender_user_id: number;
  message_type: "text" | "rich";
  content: ChatMessageContent;
}

export interface ChatMessage {
  recalledAt?: string | null;
  /** Stable client-side key. Pending messages keep this value after acknowledgement. */
  localKey: string;
  messageId: string | null;
  conversationId: number;
  conversationSeq: number | null;
  senderUserId: number;
  clientMessageId: string;
  messageType: "text" | "rich";
  content: ChatMessageContent;
  replyToMessageId?: string | null;
  /** Derived state also covers replies whose shallow target DTO is unavailable. */
  replyToRecalledAt?: string | null;
  replyTo?: ChatReplyTarget | null;
  createdAt: string | null;
  clientSentAt: string;
  localStatus: "sending" | "accepted" | "failed";
  errorCode?: string;
  displayTime: string;
  showTime: boolean;
  showAvatar: boolean;
  receipt?: "已读" | "已送达";
}

export interface ChatConversation {
  conversationId: number;
  type: ConversationType;
  name: string;
  avatar: string;
  tone: AvatarTone;
  status: string;
  participants: Record<number, ChatProfile>;
  messages: ChatMessage[];
  lastSeq?: number;
  deliveredSeq?: number;
  readSeq?: number;
  peerDeliveredSeq?: number;
  peerReadSeq?: number;
}

export interface ChatContact {
  id: string;
  userId: number;
  name: string;
  avatar: string;
  tone: AvatarTone;
  account: string;
  region: string;
  status: string;
  conversationId?: number;
  section: string;
  signature?: string;
  avatarObjectKey?: string | null;
}

export interface ChatContactSection {
  id: string;
  label: string;
}

export interface ChatData {
  /** Lightweight terminal states, including messages outside the loaded history. */
  recalledMessages?: Record<number, Record<string, string>>;
  self: ChatSelfProfile;
  sessions: ChatSessionItem[];
  conversations: Record<number, ChatConversation>;
  contacts: ChatContact[];
  contactSections: ChatContactSection[];
}

export type ChatMockData = ChatData;

export interface ChatUserProfileDto {
  userId: number;
  account: string;
  nickname: string;
  signature: string;
  avatarObjectKey: string | null;
}

export interface ChatFriendDto extends ChatUserProfileDto {
  friendshipState: "active";
  conversationId: number | null;
}

export type FriendRequestStatus = "pending" | "accepted" | "rejected";
export type FriendRequestDirection = "incoming" | "outgoing";

export interface FriendRequestUserDto {
  avatarDownloadAuthorization?: { objectKey: string; downloadUrl: string; expiresAt: string };
  userId: number;
  account: string;
  nickname: string;
  signature: string;
  avatarObjectKey: string | null;
}

export interface FriendRequestDto {
  requestId: string;
  sender: FriendRequestUserDto;
  recipient: FriendRequestUserDto;
  verificationMessage: string;
  status: FriendRequestStatus;
  createdAt: string;
}

export interface FriendRequestPageDto {
  requests: FriendRequestDto[];
  pendingCount: number;
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ChatMessageDto {
  recalledAt?: string | null;
  messageId: string;
  conversationId: number;
  conversationSeq: number;
  senderUserId: number;
  clientMessageId: string;
  messageType: "text" | "rich";
  content: ChatMessageContent;
  replyToMessageId?: string | null;
  replyTo?: ChatReplyTarget | null;
  createdAt: string;
}

export interface ChatMessagePageDto {
  messages: ChatMessageDto[];
  hasMore: boolean;
  nextBeforeSeq?: number;
  nextFromSeq?: number;
  lastSeq: number;
  deliveredSeq: number;
  readSeq: number;
  peerDeliveredSeq: number;
  peerReadSeq: number;
}
