import { useCallback, useEffect, useRef } from "react";
import type { ChatBusinessServerFrame } from "../../chat-connection/types";
import type { ChatData } from "../types";
import { loadUnreadCounts } from "../unreadApi";

type Update = (fn: (current: ChatData | null) => ChatData | null) => void;

// Keep counts independent from messages and delivery cursors. A later invalidation
// supersedes any in-flight snapshot for that conversation, even before the next fetch.
export function useUnreadCounts(base: string, token: string, data: ChatData | null, connection: string | null, update: Update) {
  const queue = useRef<(id?: number) => void>(() => {});
  const membership = data?.contacts.map(c => c.conversationId).filter(Boolean).sort().join(",");
  const user = data?.self.userId;
  useEffect(() => {
    if (!user || !membership) return;
    const controller = new AbortController();
    const pending = new Set<number>();
    const revisions = new Map<number, number>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let all = false;
    let revision = 0;
    let allRevision = 0;

    async function request(ids: number[]) {
      const version = revision;
      try {
        const counts = await loadUnreadCounts(base, token, ids, controller.signal);
        if (controller.signal.aborted) return;
        update(current => {
          if (controller.signal.aborted || allRevision > version || !current || current.self.userId !== user) return current;
          let changed = false;
          const sessions = current.sessions.map(session => {
            const id = session.conversationId;
            const unread = counts.get(id);
            if (unread === undefined || (revisions.get(id) ?? 0) > version || session.unread === unread) return session;
            changed = true;
            return { ...session, unread };
          });
          return changed ? { ...current, sessions } : current;
        });
      } catch {
        // A missing endpoint or temporary outage must never block chat or reset the last known count.
      }
    }
    queue.current = (id) => {
      revision++;
      if (id !== undefined) {
        pending.add(id);
        revisions.set(id, revision);
      }
      if (id === undefined || pending.size > 50) {
        all = true;
        allRevision = revision;
      }
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        const ids = Array.from(pending);
        if (all) void request([]);
        else void request(ids);
        pending.clear();
        all = false;
      }, 90);
    };
    void request([]);
    return () => {
      controller.abort();
      clearTimeout(timer);
      queue.current = () => {};
    };
  }, [base, token, membership, user, connection, update]);

  return useCallback((frame: ChatBusinessServerFrame) => {
    switch (frame.type) {
      case "message_created": queue.current(frame.payload.message.conversation_id); break;
      case "read_ack_accepted":
      case "message_recalled":
      case "recall_message_accepted": queue.current(frame.payload.conversation_id); break;
      case "friend_request_updated": queue.current(); break;
    }
  }, []);
}
