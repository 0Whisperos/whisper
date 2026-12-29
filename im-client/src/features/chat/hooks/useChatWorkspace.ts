import { useCallback, useEffect, useMemo, useState } from "react";

import type { ChatContact, ChatData, MobilePanel, StatusScope, WorkspaceView } from "../types";

function isNarrowViewport(): boolean {
  return window.innerWidth < 680;
}

interface StatusMessages {
  session: string;
  chat: string;
  contacts: string;
}

export function useChatWorkspace(data: ChatData, initialConversationId = 0) {
  const initialContact = data.contacts[0];
  const [view, setViewState] = useState<WorkspaceView>("messages");
  const [selectedId, setActiveConversationId] = useState(initialConversationId);
  const [activeContactId, setActiveContactId] = useState(initialContact?.id ?? "");
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>(data.conversations[initialConversationId] ? "chat" : "sessions");
  const [statusMessages, setStatusMessages] = useState<StatusMessages>({ session: "", chat: "", contacts: "" });

  const activeConversation = data.conversations[selectedId] ?? null;
  const activeConversationId = activeConversation?.conversationId ?? 0;
  useEffect(() => {
    if (selectedId && !activeConversation) {
      setActiveConversationId(0);
      if (mobilePanel === "chat") setMobilePanel("sessions");
    }
  }, [activeConversation, mobilePanel, selectedId]);
  const activeContact = data.contacts.find((contact) => contact.id === activeContactId) ?? data.contacts[0] ?? null;

  const showStatus = useCallback((message: string, scope: StatusScope) => {
    setStatusMessages((current) => ({ ...current, [scope]: message }));
  }, []);

  const selectConversation = useCallback((conversationId: number) => {
    if (!data.conversations[conversationId]) {
      return false;
    }
    setActiveConversationId(conversationId);
    setViewState("messages");
    setMobilePanel("chat");
    return true;
  }, [data.conversations]);

  const selectContact = useCallback((contactId: string) => {
    if (!data.contacts.some((contact) => contact.id === contactId)) {
      return;
    }
    setActiveContactId(contactId);
    if (isNarrowViewport()) {
      setMobilePanel("contact-detail");
    }
  }, [data.contacts]);

  const setView = useCallback((nextView: WorkspaceView) => {
    setViewState(nextView);
    setMobilePanel(nextView === "contacts" ? "contacts" : "sessions");
  }, []);

  const enterContactConversation = useCallback((contact: ChatContact) => {
    return contact.conversationId ? selectConversation(contact.conversationId) : false;
  }, [selectConversation]);

  const [notice, notify] = useState(0);
  const showToolPreview = useCallback((_toolName: string, _scope: StatusScope) => {
    notify(value => value + 1);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(0), 1900);
    return () => clearTimeout(timer);
  }, [notice]);

  return useMemo(() => ({
    view,
    activeConversationId,
    activeConversation,
    activeContactId,
    activeContact,
    mobilePanel,
    statusMessages,
    notice,
    showStatus,
    showToolPreview,
    selectConversation,
    selectContact,
    enterContactConversation,
    setView,
    returnToSessions: () => setMobilePanel("sessions"),
    returnToContacts: () => setMobilePanel("contacts"),
  }), [
    activeContact,
    activeContactId,
    activeConversation,
    activeConversationId,
    enterContactConversation,
    mobilePanel,
    selectContact,
    selectConversation,
    setView,
    showStatus,
    showToolPreview,
    statusMessages,
    notice,
    view,
  ]);
}
