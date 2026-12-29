import { useEffect, useRef, useState } from "react";

import type { ChatApiError } from "../api";
import type { ChatContact, ChatData, ChatContentBlock, ChatMessage, ChatReplyTarget, StatusScope } from "../types";
import { recallReply } from "../messageRecall";
import type { RecallTarget } from "../hooks/useRecallStatusSync";
import { useChatComposer } from "../hooks/useChatComposer";
import { useChatLayout } from "../hooks/useChatLayout";
import type { ChatScrollPositions } from "../hooks/useChatMessageScroll";
import { useChatWorkspace } from "../hooks/useChatWorkspace";
import { useAppearance } from "../../../shared/ui/Appearance";
import { useAvatarObjectUrl } from "../hooks/useAvatarObjectUrl";
import type { useFriendRequests } from "../hooks/useFriendRequests";
import { AvatarResourceCache } from "../avatarResourceCache";
import { AttachmentResourceCache } from "../attachmentResourceCache";
import type { EditableSelfProfile } from "../types";
import { AccountMenu } from "./AccountMenu";
import { PeerAvatarProvider } from "./PeerAvatar";
import { HarborCourier } from "../../login/game/harbor/HarborCourier";
import { ChatPanel } from "./ChatPanel";
import { ContactsPanel } from "./ContactsPanel";
import { ConversationDetailPanel } from "./ConversationDetailPanel";
import { FunctionRail } from "./FunctionRail";
import { ProfileEditor } from "./ProfileEditor";
import { SessionPanel } from "./SessionPanel";
import { ForwardMessageDialog } from "./ForwardMessageDialog";
import { buildForwardTargets } from "../forwardTargets";
import { useMessageForwarding } from "../hooks/useMessageForwarding";
import type { ForwardMessageBody } from "../messageForwarding";

interface AuthenticatedShellProps {
  initialConversationId?: number;
  onConversationChange?: (id: number) => void;
  onRecallMessage?: (message: ChatMessage) => void;
  pendingRecallIds?: Set<string>;
  recallFeedback?: string;
  recallSyncError?: string;
  onRetryRecallSync?: () => void;
  onReplyTargetsChange?: (targets: RecallTarget[]) => void;
  data: ChatData;
  connectionLabel: string;
  canSendMessages?: boolean;
  isLoggingOut: boolean;
  onLogout: () => void;
  onSendText?: (conversationId: number, text: string, replyTo?: ChatReplyTarget | null) => boolean | void;
  onSendRich?: (conversationId: number, blocks: ChatContentBlock[], replyTo?: ChatReplyTarget | null) => string | null | boolean | void;
  onRetryMessage?: (clientMessageId: string) => void;
  onForwardMessage?: (conversationId: number, body: ForwardMessageBody) => string | null;
  loadConversationHistory?: (conversationId: number) => Promise<number | null>;
  loadOlderConversationHistory?: (conversationId: number) => Promise<number | null>;
  hasLoadedConversationHistory?: (conversationId: number) => boolean;
  hasMoreConversationHistory?: (conversationId: number) => boolean;
  scrollPositions?: ChatScrollPositions;
  onDeliveredAck?: (conversationId: number, deliveredSeq: number) => void;
  onReadAck?: (conversationId: number, readSeq: number) => void;
  retryConversationHistory?: (conversationId: number) => void;
  loadingConversationId?: number | null;
  getConversationHistoryError?: (conversationId: number) => ChatApiError | null;
  friendRequests?: ReturnType<typeof useFriendRequests>;
  onRefreshFriends?: () => Promise<void>;
  apiBaseUrl?: string;
  accessToken?: string;
  avatarResourceCache?: AvatarResourceCache;
  attachmentResourceCache?: AttachmentResourceCache;
  onSaveProfile: (profile: EditableSelfProfile) => Promise<void>;
}

export function AuthenticatedShell({
  initialConversationId, onConversationChange,
  onRecallMessage, pendingRecallIds, recallFeedback, recallSyncError, onRetryRecallSync, onReplyTargetsChange,
  data,
  connectionLabel,
  canSendMessages = false,
  isLoggingOut,
  onLogout,
  onSendText = () => false,
  onSendRich = () => false,
  onRetryMessage = () => undefined,
  onForwardMessage = () => null,
  loadConversationHistory,
  loadOlderConversationHistory,
  hasLoadedConversationHistory,
  hasMoreConversationHistory = () => false,
  scrollPositions,
  onDeliveredAck,
  onReadAck,
  retryConversationHistory,
  loadingConversationId = null,
  getConversationHistoryError = () => null,
  friendRequests = EMPTY_FRIEND_REQUESTS,
  onRefreshFriends = async () => undefined,
  apiBaseUrl = "",
  accessToken = "",
  avatarResourceCache,
  attachmentResourceCache,
  onSaveProfile,
}: AuthenticatedShellProps) {
  const workspace = useChatWorkspace(data, initialConversationId);
  useEffect(() => { onConversationChange?.(workspace.activeConversationId); }, [onConversationChange, workspace.activeConversationId]);
  const forwarding = useMessageForwarding({ data, apiBaseUrl, accessToken, canSendMessages,
    sendMessage: onForwardMessage, retryMessage: onRetryMessage });
  const forwardRestoreFocusRef = useRef<(() => void) | null>(null);
  const composer = useChatComposer({ conversationId: workspace.activeConversationId, apiBaseUrl, accessToken,
    userId: data.self.userId, canSendMessages, onSendText, onSendRich });
  const { drafts } = composer;
  useEffect(() => { onReplyTargetsChange?.(drafts.replyTargets); }, [drafts.replyTargets, onReplyTargetsChange]);
  const layout = useChatLayout();
  const [collapsed, setCollapsed] = useState(false);
  const theme = useAppearance();
  const fallbackAvatarCacheRef = useRef<AvatarResourceCache | null>(null);
  if (!fallbackAvatarCacheRef.current) {
    fallbackAvatarCacheRef.current = new AvatarResourceCache();
  }
  const resolvedAvatarCache = avatarResourceCache ?? fallbackAvatarCacheRef.current;
  const avatarImageUrl = useAvatarObjectUrl(
    resolvedAvatarCache,
    apiBaseUrl,
    accessToken,
    data.self.avatarObjectKey,
  );
  const selfProfile = {
    ...data.self,
    avatarImageUrl: avatarImageUrl ?? data.self.avatarImageUrl ?? null,
  };
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const desktopAccountTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileAccountTriggerRef = useRef<HTMLButtonElement | null>(null);
  const lastAccountTriggerRef = useRef<HTMLButtonElement | null>(null);
  const detailTriggerRef = useRef<HTMLButtonElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const detailPanelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => () => {
    if (!avatarResourceCache) {
      fallbackAvatarCacheRef.current?.clear();
    }
  }, [avatarResourceCache]);
  useEffect(() => {
    if (workspace.activeConversationId > 0 && loadConversationHistory) {
      void Promise.resolve(loadConversationHistory(workspace.activeConversationId)).then((deliveredSeq) => {
        if (deliveredSeq !== null) {
          onDeliveredAck?.(workspace.activeConversationId, deliveredSeq);
        }
      });
    }
  }, [loadConversationHistory, onDeliveredAck, workspace.activeConversationId]);

  const showToolPreview = (name: string, scope?: StatusScope) => {
    const resolvedScope = scope ?? (workspace.view === "contacts" ? "contacts" : "session");
    workspace.showToolPreview(name, resolvedScope);
  };

  const openAccountMenu = (trigger: HTMLButtonElement) => {
    lastAccountTriggerRef.current = trigger;
    setIsDetailOpen(false);
    setIsAccountMenuOpen((current) => !current);
  };

  const closeAccountMenu = (returnFocus: boolean) => {
    setIsAccountMenuOpen(false);
    if (returnFocus) {
      const fallback = window.innerWidth < 680 ? mobileAccountTriggerRef.current : desktopAccountTriggerRef.current;
      window.setTimeout(() => (lastAccountTriggerRef.current ?? fallback)?.focus(), 0);
    }
  };

  const openProfileEditor = () => {
    setIsAccountMenuOpen(false);
    setIsDetailOpen(false);
    setIsProfileEditorOpen(true);
  };

  const closeProfileEditor = () => {
    setIsProfileEditorOpen(false);
    window.setTimeout(() => lastAccountTriggerRef.current?.focus(), 0);
  };

  const saveProfile = async (profile: EditableSelfProfile) => {
    await onSaveProfile(profile);
    setIsProfileEditorOpen(false);
    window.setTimeout(() => lastAccountTriggerRef.current?.focus(), 0);
  };

  const openDetailPanel = (trigger: HTMLButtonElement) => {
    detailTriggerRef.current = trigger;
    setIsDetailOpen((current) => !current);
  };

  const closeDetailPanel = (returnFocus: boolean) => {
    setIsDetailOpen(false);
    if (returnFocus) {
      window.setTimeout(() => detailTriggerRef.current?.focus(), 0);
    }
  };

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        isAccountMenuOpen
        && !accountMenuRef.current?.contains(target)
        && !lastAccountTriggerRef.current?.contains(target)
        && !desktopAccountTriggerRef.current?.contains(target)
        && !mobileAccountTriggerRef.current?.contains(target)
      ) {
        closeAccountMenu(false);
      }
      if (
        isDetailOpen
        && !detailPanelRef.current?.contains(target)
        && !detailTriggerRef.current?.contains(target)
      ) {
        closeDetailPanel(false);
      }
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      if (isDetailOpen) {
        closeDetailPanel(true);
      }
      if (isAccountMenuOpen) {
        closeAccountMenu(true);
      }
      if (isProfileEditorOpen) {
        closeProfileEditor();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isAccountMenuOpen, isDetailOpen, isProfileEditorOpen]);

  const handleSelectView = (nextView: "messages" | "contacts") => {
    setCollapsed(false);
    setIsAccountMenuOpen(false);
    setIsDetailOpen(false);
    workspace.setView(nextView);
  };

  const handleEnterContactConversation = (contact: ChatContact) => {
    if (workspace.enterContactConversation(contact)) {
      setIsDetailOpen(false);
    }
  };

  const rail = {
    self: selfProfile, view: workspace.view, isAccountMenuOpen, onOpenAccountMenu: openAccountMenu,
    onSelectView: handleSelectView, pending: friendRequests.pendingCount,
    unread: data.sessions.reduce((total, session) => total + (session.unread ?? 0), 0),
    dark: theme.appliedTheme === "dark",
    onTheme: () => theme.setThemeMode(theme.appliedTheme === "dark" ? "light" : "dark"),
  };
  return (
    <PeerAvatarProvider apiBaseUrl={apiBaseUrl} accessToken={accessToken} userId={data.self.userId}>
    <main
      className="auth-shell"
      data-view={workspace.view}
      data-collapsed={collapsed && !!workspace.activeConversation}
      data-mobile-panel={workspace.mobilePanel}
      data-rail-expanded={layout.railExpanded}
      data-auth-theme={theme.appliedTheme}
      style={layout.style}
    >
      <FunctionRail {...rail} accountButtonRef={desktopAccountTriggerRef}/>
      <div className="auth-layout-resizer auth-rail-resizer" aria-label="调整功能栏宽度" {...layout.resizerProps("rail")} />
      <SessionPanel
        sessions={data.sessions}
        onRevealList={() => { setCollapsed(false); workspace.returnToSessions(); }}
        activeConversationId={workspace.activeConversationId}
        conversations={data.conversations}
        visible={workspace.view === "messages"}
        onSelectConversation={workspace.selectConversation}
        onToolPreview={(name) => showToolPreview(name, "session")}
      />
      <div className="auth-layout-resizer auth-sidebar-resizer" aria-label="调整会话或联系人列表宽度" {...layout.resizerProps("sidebar")} />
      {workspace.activeConversation ? (
        <>
          <ChatPanel
            conversation={workspace.activeConversation}
            onToggleList={() => setCollapsed(value => !value)}
            listCollapsed={collapsed}
            scrollPositions={scrollPositions}
            scrollVisibilityKey={`${workspace.view}:${workspace.mobilePanel}`}
            self={selfProfile}
            connectionLabel={connectionLabel}
            draft={drafts.draft}
            canSend={drafts.canSend && canSendMessages}
            statusMessage={composer.statusMessage || workspace.statusMessages.chat}
            composerBusy={composer.isBusy}
            clipboardContextKey={composer.clipboardContextKey}
            replyTo={recallReply(drafts.replyTo, data.recalledMessages?.[workspace.activeConversationId])}
            onRecallMessage={onRecallMessage}
            pendingRecallIds={pendingRecallIds}
            recallFeedback={recallFeedback}
            recallSyncError={recallSyncError}
            onRetryRecallSync={onRetryRecallSync}
            onSelectReply={drafts.setReply}
            onForwardMessage={(message, restoreFocus) => {
              forwardRestoreFocusRef.current = restoreFocus;
              forwarding.open(message);
            }}
            isHistoryLoading={loadingConversationId === workspace.activeConversationId}
            hasLoadedInitialHistory={hasLoadedConversationHistory?.(workspace.activeConversation.conversationId)}
            historyError={getConversationHistoryError(workspace.activeConversationId)}
            hasMoreHistory={hasMoreConversationHistory(workspace.activeConversationId)}
            onLoadOlderHistory={() => { void loadOlderConversationHistory?.(workspace.activeConversationId); }}
            onRetryHistory={() => retryConversationHistory?.(workspace.activeConversationId)}
            isDetailOpen={isDetailOpen}
            onReturnToSessions={workspace.returnToSessions}
            onOpenDetail={openDetailPanel}
            onToolPreview={(name) => showToolPreview(name, "chat")}
            onChangeDraftBlocks={drafts.setBlocks}
            onSendText={composer.sendText}
            onSendRich={composer.sendEditor}
            draftBlocks={drafts.blocks}
            onPickFiles={composer.pickImages}
            apiBaseUrl={apiBaseUrl}
            accessToken={accessToken}
            userId={data.self.userId}
            attachmentResourceCache={attachmentResourceCache}
            onRetryMessage={onRetryMessage}
            onReadThrough={workspace.view === "messages" ? onReadAck : undefined}
            resizeProps={layout.resizerProps("composer")}
          />
        </>
      ) : (
        <div className="auth-empty-chat-region" aria-label="空白聊天区域">
          <div aria-hidden="true"><HarborCourier /></div>
          <p>{data.sessions.length ? "选择一个会话开始聊天" : "添加好友，开启第一段对话"}</p>
          {!canSendMessages && <small>{connectionLabel}</small>}
        </div>
      )}
      <ContactsPanel
        hidden={workspace.view !== "contacts"}
        contacts={data.contacts}
        conversations={data.conversations}
        attachmentResourceCache={attachmentResourceCache}
        sections={data.contactSections}
        activeContact={workspace.activeContact}
        activeContactId={workspace.activeContactId}
        statusMessage={workspace.statusMessages.contacts}
        onSelectContact={workspace.selectContact}
        onEnterConversation={handleEnterContactConversation}
        onReturnToContacts={workspace.returnToContacts}
        onToolPreview={(name) => showToolPreview(name, "contacts")}
        self={selfProfile}
        friendRequests={friendRequests}
        onRefreshFriends={onRefreshFriends}
        apiBaseUrl={apiBaseUrl}
        accessToken={accessToken}
      />
      <ConversationDetailPanel
        contact={data.contacts.find(contact => contact.conversationId === workspace.activeConversationId)}
        onProfile={(id) => { handleSelectView("contacts"); workspace.selectContact(id); }}
        panelRef={detailPanelRef}
        hidden={!isDetailOpen}
        onToolPreview={(name) => showToolPreview(name, "chat")}
      />
      <AccountMenu
        self={selfProfile}
        menuRef={accountMenuRef}
        hidden={!isAccountMenuOpen}
        themeMode={theme.themeMode}
        isLoggingOut={isLoggingOut}
        onEditProfile={openProfileEditor}
        onSelectTheme={theme.setThemeMode}
        onLogout={onLogout}
      />
      {isProfileEditorOpen ? <ProfileEditor self={selfProfile} onSave={saveProfile} onCancel={closeProfileEditor} /> : null}
      {forwarding.source ? <ForwardMessageDialog targets={buildForwardTargets(data)}
        selectedConversationId={forwarding.selectedConversationId} phase={forwarding.phase}
        error={forwarding.error} submitted={forwarding.submitted} canSend={canSendMessages}
        onSelectTarget={forwarding.selectTarget} onSubmit={forwarding.submit} onRetry={forwarding.retry} onClose={forwarding.close}
        onRestoreFocus={() => forwardRestoreFocusRef.current?.()} /> : null}
      {forwarding.feedback ? <p className="auth-forward-feedback" role="status">{forwarding.feedback}</p> : null}
      <FunctionRail {...rail} bottom accountButtonRef={mobileAccountTriggerRef}/>
      {workspace.notice > 0 && <div key={workspace.notice} className="auth-notice" role="status">这个还未实现</div>}
    </main>
    </PeerAvatarProvider>
  );
}

const EMPTY_FRIEND_REQUESTS = {
  incoming: [], outgoing: [], incomingHasMore: false, outgoingHasMore: false,
  pendingCount: 0, loading: false, error: null,
  refresh: async () => undefined,
  loadMore: async () => undefined,
} as unknown as ReturnType<typeof useFriendRequests>;
