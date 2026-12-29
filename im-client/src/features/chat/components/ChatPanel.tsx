import { useRef, type ComponentProps } from "react";
import { PanelLeft, ChevronDown } from "lucide-react";
import { useVisibleRead } from "../hooks/useVisibleRead";
import { PeerAvatar } from "./PeerAvatar";
import { TimelineRow } from "./TimelineRow";

import type { ChatApiError } from "../api";
import type { ChatConversation, ChatMessage, ChatReplyTarget, ChatSelfProfile } from "../types";
import { Avatar, IconButton } from "./ui";
import { Composer, type ComposerHandle } from "./Composer";
import type { ChatDraftBlock, DraftImageBlock } from "../hooks/useChatDrafts";
import { AttachmentResourceCache } from "../attachmentResourceCache";
import { useChatImageResources } from "../hooks/useChatImageResources";
import { useChatImageInteractions } from "../hooks/useChatImageInteractions";
import { ChatMessageBubble } from "./ChatMessageBubble";
import { ReplyComposerBanner } from "./ReplyComposerBanner";
import { replyAuthor } from "./ReplyQuote";
import { useReplyNavigation } from "../hooks/useReplyNavigation";
import { useChatMessageScroll, type ChatScrollPositions } from "../hooks/useChatMessageScroll";
import { ContextMenu } from "../../../shared/ui/ContextMenu";

const EMPTY_DRAFT_BLOCKS: ChatDraftBlock[] = [{ type: "text", id: "text-0", text: "" }];

interface ChatPanelProps {
  resizeProps?: ComponentProps<"div">;
  onToggleList?: () => void;
  listCollapsed?: boolean;
  onRecallMessage?: (message: ChatMessage) => void;
  pendingRecallIds?: Set<string>;
  recallFeedback?: string;
  recallSyncError?: string;
  onRetryRecallSync?: () => void;
  conversation: ChatConversation;
  self: ChatSelfProfile;
  connectionLabel: string;
  draft: string;
  canSend: boolean;
  statusMessage: string;
  isHistoryLoading: boolean;
  hasLoadedInitialHistory?: boolean;
  historyError: ChatApiError | null;
  hasMoreHistory: boolean;
  scrollPositions?: ChatScrollPositions;
  scrollVisibilityKey?: string;
  onLoadOlderHistory: () => void;
  onRetryHistory: () => void;
  isDetailOpen: boolean;
  onReturnToSessions: () => void;
  onOpenDetail: (trigger: HTMLButtonElement) => void;
  onToolPreview: (name: string) => void;
  onChangeDraft?: (value: string) => void;
  onSendText: (text: string) => void;
  onRetryMessage: (clientMessageId: string) => void;
  onReadThrough?: (conversationId: number, readSeq: number) => void;
  draftBlocks?: ChatDraftBlock[];
  onChangeDraftBlocks?: (blocks: ChatDraftBlock[]) => void;
  onPickFiles?: (files: File[]) => DraftImageBlock[];
  onSendRich?: () => void;
  apiBaseUrl?: string;
  accessToken?: string;
  userId?: number;
  attachmentResourceCache?: AttachmentResourceCache;
  replyTo?: ChatReplyTarget | null;
  onSelectReply?: (target: ChatReplyTarget | null) => void;
  onForwardMessage?: (message: ChatMessage, restoreFocus: () => void) => void;
  composerBusy?: boolean;
  clipboardContextKey?: string;
}

export function ChatPanel({
  onRecallMessage, pendingRecallIds, recallFeedback, recallSyncError, onRetryRecallSync,
  conversation, resizeProps, onToggleList, listCollapsed,
  self,
  connectionLabel,
  draft,
  canSend,
  statusMessage,
  isHistoryLoading,
  hasLoadedInitialHistory,
  historyError,
  hasMoreHistory,
  scrollPositions,
  scrollVisibilityKey,
  onLoadOlderHistory,
  onRetryHistory,
  isDetailOpen,
  onReturnToSessions,
  onOpenDetail,
  onToolPreview,
  onSendText,
  onRetryMessage,
  onReadThrough,
  draftBlocks = EMPTY_DRAFT_BLOCKS, onChangeDraftBlocks = () => undefined, onPickFiles = () => [],
  onSendRich = () => undefined, apiBaseUrl = "", accessToken = "", userId = self.userId, attachmentResourceCache,
  replyTo = null, onSelectReply = () => undefined, onForwardMessage, composerBusy = false, clipboardContextKey,
}: ChatPanelProps) {
  const { messageListRef, isAtBottom, handleScroll, handleWheel, handleLayoutChange, jumpToBottom } = useChatMessageScroll({
    conversation,
    selfUserId: self.userId,
    scrollPositions,
    scrollVisibilityKey,
    hasLoadedInitialHistory: hasLoadedInitialHistory ?? (!isHistoryLoading && !historyError),
    isHistoryLoading,
    hasMoreHistory,
    hasHistoryError: Boolean(historyError),
    onLoadOlderHistory,
  });
  const composerRef = useRef<ComposerHandle | null>(null);
  const replyNavigation = useReplyNavigation(conversation, messageListRef);
  const peer = conversation.type === "direct" && Object.values(conversation.participants)[0];
  const unreadCount = unreadIncomingCount(conversation, self.userId);
  const { imageResources, imageFailures, imageContext, resolvedAttachmentCache, retryImage, recoverImage } =
    useChatImageResources(conversation, apiBaseUrl, accessToken, userId, attachmentResourceCache);
  const interactions = useChatImageInteractions(conversation, self.userId, imageContext, resolvedAttachmentCache, (target) => {
    onSelectReply(target); composerRef.current?.focus();
  }, (message) => { onForwardMessage?.(message, () => composerRef.current?.focus()); }, onRecallMessage, pendingRecallIds);

  useVisibleRead(messageListRef, conversation, onReadThrough, scrollVisibilityKey);

  return (
    <section className="auth-chat-panel" aria-label="聊天详情">
      <header className="auth-chat-head">
        <IconButton icon="back" label="返回会话" className="auth-back-button" onClick={onReturnToSessions} />
        {onToggleList && <button className="chat-fold" aria-label={listCollapsed ? "展开会话列表" : "收起会话列表"} onClick={onToggleList}><PanelLeft size={17}/></button>}
        <div className="auth-chat-identity">
          {peer ? <PeerAvatar profile={peer} className="auth-chat-avatar" /> :
            <Avatar avatar={conversation.avatar} tone={conversation.tone} className="auth-chat-avatar" />}
          <div>
            <h1><button onClick={event=>onOpenDetail(event.currentTarget)}><span>{conversation.name}</span><ChevronDown size={14}/></button></h1>
            <p title={connectionLabel}>{connectionLabel.startsWith("聊天连接在线") ?
              <><i/>{conversation.type === "group" ? conversation.status : "已连接"}</> : connectionLabel}</p>
          </div>
        </div>
        <div className="auth-chat-tools" aria-label="会话工具">
          <IconButton icon="search" label="搜索聊天记录" onClick={() => onToolPreview("搜索聊天记录")} />
          <IconButton
            icon="info"
            label="会话详情"
            id="conversation-detail-trigger"
            aria-controls="conversation-detail-panel"
            aria-expanded={isDetailOpen}
            onClick={(event) => onOpenDetail(event.currentTarget)}
          />
        </div>
      </header>
      <section ref={messageListRef} className="auth-message-list" aria-label="消息列表" aria-live="polite"
        onScroll={handleScroll} onWheel={handleWheel}>
        {conversation.messages.length === 0 && !isHistoryLoading && !historyError ? (
          <p className="auth-empty-state">暂无聊天记录</p>
        ) : null}
        {conversation.messages.map((message, index) => (
          <TimelineRow key={message.localKey} message={message} previous={conversation.messages[index - 1]}
            conversation={conversation} self={self} highlighted={replyNavigation.highlightedKey === message.localKey}
            onDate={() => onToolPreview("按日期浏览")} onRetry={onRetryMessage}
            onMenu={interactions.openMessageMenu} onReply={target => { onSelectReply(target); composerRef.current?.focus(); }}>
            <ChatMessageBubble message={message} conversation={conversation} self={self}
              imageContext={imageContext} imageResources={imageResources} imageFailures={imageFailures}
              onMessageMenu={interactions.openMessageMenu} onImageMenu={interactions.openImageMenu}
              onCloseMenu={interactions.closeMenu} onOpenImage={interactions.openImage}
              onImageLayout={handleLayoutChange} onRecoverImage={recoverImage} onRetryImage={retryImage}
              onLocateReply={replyNavigation.locateReply} />
          </TimelineRow>
        ))}
      </section>
      <div className="auth-chat-footer">
        {resizeProps && <div className="auth-layout-resizer auth-composer-resizer" aria-label="调整消息输入区高度" {...resizeProps}/>}

        {recallFeedback ? <p role="status" className="auth-chat-interaction-error">{recallFeedback}</p> : null}
        {recallSyncError ? <div role="alert" className="auth-panel-error"><span>{recallSyncError}</span>
          <button type="button" onClick={onRetryRecallSync}>重试状态校准</button></div> : null}
        {!isAtBottom && unreadCount > 0 ? (
          <button
            type="button"
            className="auth-new-messages-button"
            aria-label={`跳转到最新消息，${unreadCount} 条未读`}
            onClick={jumpToBottom}
          >
            <svg className="auth-new-messages-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="m5 2 7 7 7-7" />
              <path d="m5 12 7 7 7-7" />
            </svg>
            <span className="auth-new-messages-count">{unreadCount}</span>
          </button>
        ) : null}
        {isHistoryLoading ? <output className="auth-panel-status" aria-live="polite">正在加载消息...</output> : null}
        {historyError ? (
          <div className="auth-panel-error" role="alert">
            <span>消息加载失败：{historyError.code}</span>
            <button type="button" onClick={onRetryHistory}>重试</button>
          </div>
        ) : null}
        {interactions.menu ? <ContextMenu position={interactions.menu.position} items={interactions.menu.items}
          onClose={interactions.closeMenu} ariaLabel={interactions.menu.label}
          portalRoot={interactions.menu.anchor.closest<HTMLElement>(".auth-shell") ?? undefined} /> : null}
        {interactions.feedback ? <p className="auth-chat-interaction-error" role="status">{interactions.feedback}</p> : null}
        {replyNavigation.feedback ? <p className="auth-reply-feedback" role="status">{replyNavigation.feedback}</p> : null}
        {replyTo ? <ReplyComposerBanner target={replyTo} authorName={replyAuthor(replyTo, conversation, self)}
          onCancel={() => { onSelectReply(null); composerRef.current?.focus(); }} /> : null}
        <Composer ref={composerRef}
          key={conversation.conversationId}
          draft={draft}
          isBusy={composerBusy}
          clipboardContextKey={clipboardContextKey}
          canSend={canSend}
          statusMessage={statusMessage}
          onToolPreview={onToolPreview}
          blocks={draftBlocks}
          onChangeBlocks={onChangeDraftBlocks}
          onPickFiles={onPickFiles}
          onSendText={(text) => draftBlocks.some((block) => block.type === "image") ? onSendRich() : onSendText(text)}
        />
      </div>
    </section>
  );
}

function unreadIncomingCount(conversation: ChatConversation, selfUserId: number): number {
  const readSeq = conversation.readSeq ?? 0;
  return conversation.messages.filter((message) => (
    !message.recalledAt && message.senderUserId !== selfUserId
    && message.conversationSeq !== null
    && message.conversationSeq > readSeq
  )).length;
}
