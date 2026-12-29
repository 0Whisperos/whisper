import { useCallback, useEffect, useRef, useState, type SetStateAction } from "react";

import { ChatApiError, loadConversationMessages, loadCurrentUser, loadFriends } from "../api";
import type { ChatData } from "../types";
import type { AuthSession } from "../../login/types";
import { toAcceptedTimelineMessage } from "./messageTimeline";
import { buildChatData, reconcileSessions, toSelfProfile } from "./chatDirectory";
import { mergeHistoryPage } from "./mergeHistoryPage";
import { rememberDataRecalls, type RecallStates, type MessageRecallStatus } from "../messageRecall";

export function useChatData(apiBaseUrl: string, session: AuthSession) {
  const owner = `${apiBaseUrl.replace(/\/+$/, "")}:${session.userId}`;
  const [snapshot, setDataState] = useState<{ owner: string; data: ChatData | null }>(() => ({ owner, data: null }));
  // Effects run after commit: hide another owner's snapshot during this render already.
  const isCurrentOwner = snapshot.owner === owner;
  const data = isCurrentOwner ? snapshot.data : null;
  const latestData = useRef(data);
  latestData.current = data;
  const recalls = useRef<{ owner: string; states: RecallStates }>({ owner, states: {} });
  if (recalls.current.owner !== owner) recalls.current = { owner, states: {} };
  const setData = useCallback((action: SetStateAction<ChatData | null>) => {
    setDataState((previous) => {
      if (recalls.current.owner !== owner) return previous;
      const current = previous.owner === owner ? previous.data : null;
      const next = typeof action === "function" ? action(current) : action;
      const normalized = next ? rememberDataRecalls(next, recalls.current.states) : next;
      return previous.owner === owner && normalized === previous.data ? previous : { owner, data: normalized };
    });
  }, [owner]);
  const mergeRecalls = useCallback((conversationId: number, statuses: MessageRecallStatus[]) => {
    if (recalls.current.owner !== owner) return;
    const known = recalls.current.states[conversationId] ??= {};
    for (const status of statuses) if (status.recalled_at) known[status.message_id] ??= status.recalled_at;
    setData((current) => current ? { ...current } : current);
  }, [owner, setData]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ChatApiError | null>(null);
  const [loadingConversationId, setLoadingConversationId] = useState<number | null>(null);
  const [historyErrors, setHistoryErrors] = useState<Record<number, ChatApiError>>({});
  const [historyAvailability, setHistoryAvailability] = useState<Record<number, boolean>>({});
  const loadedConversationIdsRef = useRef(new Set<number>());
  const loadingPromisesRef = useRef(new Map<number, Promise<number | null>>());
  const historyCursorsRef = useRef(new Map<number, number | null>());
  const historyAvailabilityRef = useRef(new Map<number, boolean>());
  const historyErrorKindsRef = useRef(new Map<number, "initial" | "older">());
  const generationRef = useRef(0);
  const friendsRevision = useRef(0);

  const loadInitialData = useCallback(async () => {
    const generation = generationRef.current + 1;
    generationRef.current = generation;
    setIsLoading(true);
    setError(null);
    const previousSessions = latestData.current?.sessions;
    setData(null);
    loadedConversationIdsRef.current.clear();
    loadingPromisesRef.current.clear();
    historyCursorsRef.current.clear();
    historyAvailabilityRef.current.clear();
    historyErrorKindsRef.current.clear();
    setHistoryAvailability({});
    setHistoryErrors({});

    try {
      const [me, friends] = await Promise.all([
        loadCurrentUser(apiBaseUrl, session.accessToken),
        loadFriends(apiBaseUrl, session.accessToken),
      ]);
      if (generation !== generationRef.current) {
        return;
      }
      const next = buildChatData(me, friends);
      if (previousSessions) next.sessions = reconcileSessions(previousSessions, next.sessions);
      setData(next);
    } catch (caught) {
      if (generation !== generationRef.current) {
        return;
      }
      setError(caught instanceof ChatApiError ? caught : new ChatApiError("internal_error"));
    } finally {
      if (generation === generationRef.current) {
        setIsLoading(false);
      }
    }
  }, [apiBaseUrl, session.accessToken, setData]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const loadHistory = useCallback(async (conversationId: number): Promise<number | null> => {
    if (!latestData.current?.conversations[conversationId] || loadedConversationIdsRef.current.has(conversationId)) {
      return null;
    }
    const existingRequest = loadingPromisesRef.current.get(conversationId);
    if (existingRequest) {
      // The caller that started the load owns the single delivery acknowledgement.
      await existingRequest;
      return null;
    }

    const request = (async () => {
      const requestGeneration = generationRef.current;
      setLoadingConversationId(conversationId);
      setHistoryErrors((current) => {
        const next = { ...current };
        delete next[conversationId];
        return next;
      });
      try {
        const page = await loadConversationMessages(apiBaseUrl, session.accessToken, conversationId, { limit: 50 });
        if (requestGeneration !== generationRef.current) {
          return null;
        }
        const pages = [page];
        const savedDeliveredSeq = Math.max(page.deliveredSeq, latestData.current?.conversations[conversationId]?.deliveredSeq ?? 0);
        let deliveredSeq = savedDeliveredSeq;
        let expectedSeq = deliveredSeq + 1;
        while (expectedSeq <= page.lastSeq) {
          const missingPage = await loadConversationMessages(apiBaseUrl, session.accessToken, conversationId, {
            fromSeq: expectedSeq,
            limit: 50,
          });
          if (requestGeneration !== generationRef.current) {
            return null;
          }
          if (missingPage.messages.length === 0) {
            break;
          }
          const orderedMessages = [...missingPage.messages].sort((left, right) => left.conversationSeq - right.conversationSeq);
          pages.push(missingPage);
          const firstExpectedSeq = expectedSeq;
          for (const message of orderedMessages) {
            if (message.conversationSeq !== expectedSeq) {
              break;
            }
            deliveredSeq = message.conversationSeq;
            expectedSeq += 1;
          }
          if (expectedSeq === firstExpectedSeq) {
            break;
          }
        }
        // Frames can arrive after the HTTP snapshot was taken. Only extend the
        // acknowledgement across a contiguous run, never over a missing sequence.
        const live = latestData.current?.conversations[conversationId];
        if (!live) return null;
        const sequences = new Set(live.messages.map(message => message.conversationSeq));
        while (sequences.has(deliveredSeq + 1)) deliveredSeq++;
        const incomingMessages = pages.flatMap((currentPage) => currentPage.messages.map(toAcceptedTimelineMessage));
        const oldestSequence = page.nextBeforeSeq ?? page.messages[0]?.conversationSeq ?? null;
        historyCursorsRef.current.set(conversationId, oldestSequence);
        historyAvailabilityRef.current.set(conversationId, page.hasMore && oldestSequence !== null);
        historyErrorKindsRef.current.delete(conversationId);
        setHistoryAvailability((current) => ({
          ...current,
          [conversationId]: page.hasMore && oldestSequence !== null,
        }));
        setData(current => mergeHistoryPage(current, conversationId, page, incomingMessages));
        loadedConversationIdsRef.current.add(conversationId);
        return deliveredSeq > savedDeliveredSeq ? deliveredSeq : null;
      } catch (caught) {
        if (requestGeneration !== generationRef.current) {
          return null;
        }
        historyErrorKindsRef.current.set(conversationId, "initial");
        setHistoryErrors((current) => ({
          ...current,
          [conversationId]: caught instanceof ChatApiError ? caught : new ChatApiError("internal_error"),
        }));
        return null;
      } finally {
        if (requestGeneration === generationRef.current) {
          loadingPromisesRef.current.delete(conversationId);
          setLoadingConversationId((current) => current === conversationId ? null : current);
        }
      }
    })();
    loadingPromisesRef.current.set(conversationId, request);
    return request;
  }, [apiBaseUrl, session.accessToken, setData]);

  const loadOlderHistory = useCallback(async (conversationId: number): Promise<number | null> => {
    if (!data || !loadedConversationIdsRef.current.has(conversationId)
      || !historyAvailabilityRef.current.get(conversationId)) {
      return null;
    }
    const existingRequest = loadingPromisesRef.current.get(conversationId);
    if (existingRequest) {
      return existingRequest;
    }
    const beforeSeq = historyCursorsRef.current.get(conversationId);
    if (beforeSeq === null || beforeSeq === undefined) {
      historyAvailabilityRef.current.set(conversationId, false);
      setHistoryAvailability((current) => ({ ...current, [conversationId]: false }));
      return null;
    }

    const request = (async () => {
      const requestGeneration = generationRef.current;
      setLoadingConversationId(conversationId);
      setHistoryErrors((current) => {
        const next = { ...current };
        delete next[conversationId];
        return next;
      });
      try {
        const page = await loadConversationMessages(apiBaseUrl, session.accessToken, conversationId, {
          beforeSeq,
          limit: 50,
        });
        if (requestGeneration !== generationRef.current) {
          return null;
        }
        const incomingMessages = page.messages.map(toAcceptedTimelineMessage);
        const nextBeforeSeq = page.nextBeforeSeq ?? page.messages[0]?.conversationSeq ?? null;
        const hasMore = page.hasMore && nextBeforeSeq !== null && nextBeforeSeq < beforeSeq;
        historyCursorsRef.current.set(conversationId, nextBeforeSeq);
        historyAvailabilityRef.current.set(conversationId, hasMore);
        historyErrorKindsRef.current.delete(conversationId);
        setHistoryAvailability((current) => ({ ...current, [conversationId]: hasMore }));
        setData(current => mergeHistoryPage(current, conversationId, page, incomingMessages));
      } catch (caught) {
        if (requestGeneration !== generationRef.current) {
          return null;
        }
        historyErrorKindsRef.current.set(conversationId, "older");
        setHistoryErrors((current) => ({
          ...current,
          [conversationId]: caught instanceof ChatApiError ? caught : new ChatApiError("internal_error"),
        }));
      } finally {
        if (requestGeneration === generationRef.current) {
          loadingPromisesRef.current.delete(conversationId);
          setLoadingConversationId((current) => current === conversationId ? null : current);
        }
      }
      return null;
    })();
    loadingPromisesRef.current.set(conversationId, request);
    return request;
  }, [apiBaseUrl, data, session.accessToken]);

  const retryHistory = useCallback((conversationId: number) => {
    if (historyErrorKindsRef.current.get(conversationId) === "older") {
      return loadOlderHistory(conversationId);
    }
    loadedConversationIdsRef.current.delete(conversationId);
    return loadHistory(conversationId);
  }, [loadHistory, loadOlderHistory]);

  const updateData = useCallback((updater: (current: ChatData | null) => ChatData | null) => {
    setData(updater);
  }, [setData]);

  const updateSelfProfile = useCallback((profile: {
    userId: number;
    account: string;
    nickname: string;
    signature: string;
    avatarObjectKey: string | null;
  }) => {
    const nextSelf = toSelfProfile(profile);
    setData((current) => current ? { ...current, self: nextSelf } : current);
  }, [setData]);

  const refreshFriends = useCallback(async () => {
    const generation = generationRef.current;
    const revision = ++friendsRevision.current;
    try {
      const friends = await loadFriends(apiBaseUrl, session.accessToken);
      setData((current) => {
        if (!current || generation !== generationRef.current || revision !== friendsRevision.current) return current;
        const refreshed = buildChatData({
          userId: current.self.userId,
          account: current.self.account,
          nickname: current.self.name,
          signature: current.self.signature ?? "",
          avatarObjectKey: current.self.avatarObjectKey ?? null,
        }, friends);
        const conversations = { ...refreshed.conversations };
        for (const [id, conversation] of Object.entries(conversations)) {
          const previous = current.conversations[Number(id)];
          if (previous) {
            conversations[Number(id)] = {
              ...conversation,
              ...previous,
              name: conversation.name,
              avatar: conversation.avatar,
              tone: conversation.tone,
              participants: conversation.participants,
            };
          }
        }
        const sessions = reconcileSessions(current.sessions, refreshed.sessions);
        return { ...current, contacts: refreshed.contacts, contactSections: refreshed.contactSections, conversations, sessions };
      });
    } catch {
      // The next request refresh can recover; keep the current contacts available.
    }
  }, [apiBaseUrl, session.accessToken, setData]);

  return {
    data,
    isLoading: !isCurrentOwner || isLoading,
    error: isCurrentOwner ? error : null,
    retry: loadInitialData,
    refreshFriends,
    loadHistory,
    loadOlderHistory,
    retryHistory,
    updateData,
    mergeRecalls,
    updateSelfProfile,
    loadingConversationId,
    historyError: (conversationId: number) => historyErrors[conversationId] ?? null,
    hasLoadedHistory: (conversationId: number) => isCurrentOwner && loadedConversationIdsRef.current.has(conversationId),
    hasMoreHistory: (conversationId: number) => historyAvailability[conversationId] ?? false,
  };
}
