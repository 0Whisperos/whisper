import { useEffect, type RefObject } from "react";
import type { ChatConversation } from "../types";

export function useVisibleRead(listRef: RefObject<HTMLElement | null>, conversation: ChatConversation,
  onRead: ((id: number, seq: number) => void) | undefined, visibility?: string) {
  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof IntersectionObserver === "undefined" || !onRead) return;
    const narrow = window.matchMedia?.("(max-width: 679px)");
    let current: IntersectionObserver | undefined;
    const observe = () => {
      current?.disconnect();
      current = undefined;
      if (document.hidden || (visibility && (narrow?.matches ?? window.innerWidth < 680) && visibility !== "messages:chat")) return;
      const observer = new IntersectionObserver(entries => {
        if (current !== observer || document.hidden) return;
        const seqs = entries.filter(entry => entry.isIntersecting && (entry.intersectionRatio >= 0.5 ||
          (entry.rootBounds && entry.rootBounds.height > 0 && entry.intersectionRect.height >= entry.rootBounds.height / 2)))
          .map(entry => Number((entry.target as HTMLElement).dataset.conversationSeq)).filter(Number.isFinite);
        if (seqs.length) onRead(conversation.conversationId, Math.max(...seqs));
      }, { root: list, threshold: [0, 0.05, 0.1, 0.25, 0.5] });
      current = observer;
      list.querySelectorAll("[data-conversation-seq]").forEach(row => observer.observe(row));
    };
    observe();
    document.addEventListener("visibilitychange", observe);
    narrow?.addEventListener?.("change", observe);
    return () => {
      current?.disconnect();
      current = undefined;
      document.removeEventListener("visibilitychange", observe);
      narrow?.removeEventListener?.("change", observe);
    };
  }, [conversation.conversationId, conversation.messages, listRef, onRead, visibility]);
}
