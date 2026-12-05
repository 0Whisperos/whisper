import { useCallback, useLayoutEffect, useRef, useState, type WheelEvent } from "react";

import type { ChatConversation } from "../types";

const SCROLL_THRESHOLD = 32;
const MESSAGE_SELECTOR = "[data-message-key]";

interface MessageAnchor {
  messageKey: string | null;
  conversationSeq: number | null;
  offset: number;
  scrollTop: number;
}

export type ChatScrollPosition = { kind: "bottom" } | ({ kind: "anchor" } & MessageAnchor);
export type ChatScrollPositions = Map<number, ChatScrollPosition>;

interface ChatMessageScrollOptions {
  conversation: ChatConversation;
  selfUserId: number;
  scrollPositions?: ChatScrollPositions;
  scrollVisibilityKey?: string;
  hasLoadedInitialHistory: boolean;
  isHistoryLoading: boolean;
  hasMoreHistory: boolean;
  hasHistoryError: boolean;
  onLoadOlderHistory: () => void;
}

interface ViewportState {
  conversationId: number;
  positions: ChatScrollPositions;
  latestMessageKey: string | null;
  isHistoryLoading: boolean;
  needsRestore: boolean;
  automaticScrollTop: number | null;
}

interface OlderHistoryAnchor extends MessageAnchor {
  scrollHeight: number;
  messages: ChatConversation["messages"];
}

export function useChatMessageScroll({
  conversation,
  selfUserId,
  scrollPositions,
  scrollVisibilityKey,
  hasLoadedInitialHistory,
  isHistoryLoading,
  hasMoreHistory,
  hasHistoryError,
  onLoadOlderHistory,
}: ChatMessageScrollOptions) {
  const { conversationId, messages } = conversation;
  const messageListRef = useRef<HTMLElement | null>(null);
  const localPositions = useRef<ChatScrollPositions | null>(null);
  const positions = scrollPositions ?? (localPositions.current ??= new Map());
  const viewportRef = useRef<ViewportState | null>(null);
  const olderHistoryAnchorRef = useRef<OlderHistoryAnchor | null>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const followsBottomRef = useRef(true);

  const recordPosition = useCallback((list: HTMLElement) => {
    const atBottom = list.scrollHeight - list.clientHeight - list.scrollTop <= SCROLL_THRESHOLD;
    followsBottomRef.current = atBottom;
    setIsAtBottom(atBottom);
    positions.set(conversationId, atBottom ? { kind: "bottom" } : { kind: "anchor", ...captureAnchor(list) });
  }, [conversationId, positions]);

  const restoreIfNeeded = useCallback((list: HTMLElement, viewport: ViewportState) => {
    if (!isMeasurable(list)) {
      viewport.needsRestore = true;
      return true;
    }
    if (!viewport.needsRestore) {
      return false;
    }

    const position = positions.get(conversationId);
    if (position?.kind === "anchor") {
      if (!hasLoadedInitialHistory) {
        followsBottomRef.current = false;
        setIsAtBottom(false);
        return true;
      }
      const row = findAnchorRow(list, position);
      const top = row ? anchoredScrollTop(list, row, position) : position.scrollTop;
      scrollInstantly(list, viewport, Math.max(0, Math.min(top, list.scrollHeight - list.clientHeight)));
    } else {
      scrollInstantly(list, viewport, list.scrollHeight);
    }
    viewport.needsRestore = false;
    // Replacing the rows can queue a scroll even when the restoration itself does not move the list.
    viewport.automaticScrollTop = list.scrollTop;
    if (olderHistoryAnchorRef.current?.messages !== messages || !isHistoryLoading) {
      olderHistoryAnchorRef.current = null;
    }
    recordPosition(list);
    return true;
  }, [conversationId, hasLoadedInitialHistory, isHistoryLoading, messages, positions, recordPosition]);

  useLayoutEffect(() => {
    const list = messageListRef.current;
    if (!list) {
      return;
    }
    const latestMessage = messages[messages.length - 1];
    const latestMessageKey = latestMessage?.localKey ?? null;
    let viewport = viewportRef.current;
    if (viewport?.conversationId !== conversationId || viewport.positions !== positions) {
      viewport = { conversationId, positions, latestMessageKey, isHistoryLoading, needsRestore: true, automaticScrollTop: null };
      viewportRef.current = viewport;
      olderHistoryAnchorRef.current = null;
    }
    const hasNewLatestMessage = viewport.latestMessageKey !== latestMessageKey;
    const finishedLoading = viewport.isHistoryLoading && !isHistoryLoading;
    viewport.latestMessageKey = latestMessageKey;
    viewport.isHistoryLoading = isHistoryLoading;

    if (restoreIfNeeded(list, viewport)) {
      return;
    }

    const olderHistoryAnchor = olderHistoryAnchorRef.current;
    if (olderHistoryAnchor && messages !== olderHistoryAnchor.messages) {
      const row = findAnchorRow(list, olderHistoryAnchor);
      const top = row ? anchoredScrollTop(list, row, olderHistoryAnchor)
        : olderHistoryAnchor.scrollTop + list.scrollHeight - olderHistoryAnchor.scrollHeight;
      scrollInstantly(list, viewport, top);
      recordPosition(list);
      olderHistoryAnchorRef.current = null;
    } else if (!isHistoryLoading) {
      olderHistoryAnchorRef.current = null;
    }

    if ((finishedLoading && followsBottomRef.current)
      || (hasNewLatestMessage && (followsBottomRef.current || latestMessage?.senderUserId === selfUserId))) {
      scrollInstantly(list, viewport, list.scrollHeight);
      recordPosition(list);
    }
  }, [conversationId, isHistoryLoading, messages, positions, recordPosition, restoreIfNeeded, scrollVisibilityKey, selfUserId]);

  const handleLayoutChange = useCallback(() => {
    const list = messageListRef.current;
    const viewport = viewportRef.current;
    if (!list || viewport?.conversationId !== conversationId || viewport.positions !== positions
      || restoreIfNeeded(list, viewport) || !followsBottomRef.current) {
      return;
    }
    scrollInstantly(list, viewport, list.scrollHeight);
    recordPosition(list);
  }, [conversationId, positions, recordPosition, restoreIfNeeded]);

  useLayoutEffect(() => {
    const list = messageListRef.current;
    if (!list || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(handleLayoutChange);
    observer.observe(list);
    list.querySelectorAll(".auth-message-group").forEach((group) => observer.observe(group));
    return () => observer.disconnect();
  }, [conversationId, messages, handleLayoutChange]);

  const loadOlderNearTop = (list: HTMLElement) => {
    if (list.scrollTop <= SCROLL_THRESHOLD && hasMoreHistory && !isHistoryLoading && !hasHistoryError
      && !olderHistoryAnchorRef.current) {
      olderHistoryAnchorRef.current = { ...captureAnchor(list), scrollHeight: list.scrollHeight, messages };
      onLoadOlderHistory();
    }
  };

  const handleScroll = () => {
    const list = messageListRef.current;
    const viewport = viewportRef.current;
    if (!list || !viewport || !isMeasurable(list)) {
      return;
    }
    if (viewport.needsRestore && positions.has(conversationId) && restoreIfNeeded(list, viewport)) {
      return;
    }
    viewport.needsRestore = false;
    const automaticScrollTop = viewport.automaticScrollTop;
    viewport.automaticScrollTop = null;
    if (automaticScrollTop !== null && Math.abs(list.scrollTop - automaticScrollTop) < 1) {
      return;
    }

    recordPosition(list);
    loadOlderNearTop(list);
  };

  const handleWheel = (event: WheelEvent<HTMLElement>) => {
    const list = event.currentTarget;
    if (!event.ctrlKey && event.deltaY < 0 && list.scrollTop <= 0
      && viewportRef.current?.needsRestore === false && isMeasurable(list)) {
      loadOlderNearTop(list);
    }
  };

  const jumpToBottom = () => {
    const list = messageListRef.current;
    const viewport = viewportRef.current;
    if (list && viewport && isMeasurable(list)) {
      viewport.automaticScrollTop = null;
      list.scrollTop = list.scrollHeight;
      recordPosition(list);
    }
  };

  return { messageListRef, isAtBottom, handleScroll, handleWheel, handleLayoutChange, jumpToBottom };
}

function isMeasurable(list: HTMLElement): boolean {
  return list.clientHeight > 0 || list.getBoundingClientRect().height > 0;
}

function captureAnchor(list: HTMLElement): MessageAnchor {
  const viewportHeight = list.clientHeight || list.getBoundingClientRect().height;
  for (const row of list.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR)) {
    const bounds = rowViewportBounds(list, row);
    if (bounds.bottom > 0 && bounds.top < viewportHeight) {
      return {
        messageKey: row.getAttribute("data-message-key"),
        conversationSeq: row.dataset.conversationSeq === undefined ? null : Number(row.dataset.conversationSeq),
        offset: bounds.top,
        scrollTop: list.scrollTop,
      };
    }
  }
  return { messageKey: null, conversationSeq: null, offset: 0, scrollTop: list.scrollTop };
}

function findAnchorRow(list: HTMLElement, anchor: MessageAnchor): HTMLElement | null {
  let sequenceMatch = null;
  const sequence = anchor.conversationSeq?.toString();
  for (const row of list.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR)) {
    if (row.getAttribute("data-message-key") === anchor.messageKey) {
      return row;
    }
    if (sequence !== undefined && row.dataset.conversationSeq === sequence) {
      sequenceMatch = row;
    }
  }
  return sequenceMatch;
}

function anchoredScrollTop(list: HTMLElement, row: HTMLElement, anchor: MessageAnchor): number {
  return list.scrollTop + rowViewportBounds(list, row).top - anchor.offset;
}

function rowViewportBounds(list: HTMLElement, row: HTMLElement): { top: number; bottom: number } {
  // Layout offsets exclude the message entrance animation's transform.
  let top = row.offsetTop;
  let parent = row.offsetParent;
  while (parent instanceof HTMLElement && parent !== list) {
    top += parent.offsetTop + parent.clientTop;
    parent = parent.offsetParent;
  }
  if (parent === list) {
    top -= list.scrollTop;
    return { top, bottom: top + row.offsetHeight };
  }
  const viewportTop = list.getBoundingClientRect().top + list.clientTop;
  const bounds = row.getBoundingClientRect();
  return { top: bounds.top - viewportTop, bottom: bounds.bottom - viewportTop };
}

function scrollInstantly(list: HTMLElement, viewport: ViewportState, top: number) {
  const previousScrollTop = list.scrollTop;
  if (typeof list.scrollTo === "function") {
    list.scrollTo({ top, behavior: "instant" });
  } else {
    list.scrollTop = top;
  }
  if (list.scrollTop !== previousScrollTop) {
    viewport.automaticScrollTop = list.scrollTop;
  }
}
