import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { ChatApiError } from "../api";
import { loadFriendRequests } from "../friendRequestsApi";
import type { FriendRequestDirection, FriendRequestDto } from "../types";

interface DirectionState {
  requests: FriendRequestDto[];
  cursor: string | null;
  hasMore: boolean;
}

const emptyDirection: DirectionState = { requests: [], cursor: null, hasMore: false };

export function useFriendRequests(apiBaseUrl: string, accessToken: string, authenticated: boolean) {
  const [incoming, setIncoming] = useState<DirectionState>(emptyDirection);
  const [outgoing, setOutgoing] = useState<DirectionState>(emptyDirection);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ChatApiError | null>(null);
  const generationRef = useRef(0);
  const scope = useRef({ apiBaseUrl, accessToken });
  const current = scope.current.apiBaseUrl === apiBaseUrl && scope.current.accessToken === accessToken;

  useLayoutEffect(() => {
    if (scope.current.apiBaseUrl !== apiBaseUrl || scope.current.accessToken !== accessToken) {
      scope.current = { apiBaseUrl, accessToken };
      setIncoming(emptyDirection);
      setOutgoing(emptyDirection);
      setPendingCount(0);
      setLoading(false);
      setError(null);
    }
    return () => { generationRef.current++; };
  }, [accessToken, apiBaseUrl]);

  const refresh = useCallback(async () => {
    if (scope.current.apiBaseUrl !== apiBaseUrl || scope.current.accessToken !== accessToken) return;
    const generation = generationRef.current + 1;
    generationRef.current = generation;
    setLoading(true);
    setError(null);
    try {
      const [received, sent] = await Promise.all([
        loadFriendRequests(apiBaseUrl, accessToken, "incoming"),
        loadFriendRequests(apiBaseUrl, accessToken, "outgoing"),
      ]);
      if (generation !== generationRef.current) return;
      setIncoming({ requests: received.requests, cursor: received.nextCursor, hasMore: received.hasMore });
      setOutgoing({ requests: sent.requests, cursor: sent.nextCursor, hasMore: sent.hasMore });
      setPendingCount(received.pendingCount);
    } catch (caught) {
      if (generation === generationRef.current) setError(caught instanceof ChatApiError ? caught : new ChatApiError("internal_error"));
    } finally {
      if (generation === generationRef.current) setLoading(false);
    }
  }, [accessToken, apiBaseUrl]);

  useEffect(() => {
    if (authenticated) void refresh();
  }, [authenticated, refresh]);

  const loadMore = useCallback(async (direction: FriendRequestDirection) => {
    if (scope.current.apiBaseUrl !== apiBaseUrl || scope.current.accessToken !== accessToken) return;
    const current = direction === "incoming" ? incoming : outgoing;
    if (!current.hasMore || !current.cursor) return;
    const generation = ++generationRef.current;
    setLoading(true);
    setError(null);
    try {
      const page = await loadFriendRequests(apiBaseUrl, accessToken, direction, current.cursor);
      if (generation !== generationRef.current) return;
      const update = (state: DirectionState): DirectionState => ({
        requests: [...state.requests, ...page.requests.filter((next) => !state.requests.some((prior) => prior.requestId === next.requestId))],
        cursor: page.nextCursor,
        hasMore: page.hasMore,
      });
      if (direction === "incoming") {
        setIncoming(update);
        setPendingCount(page.pendingCount);
      } else setOutgoing(update);
    } catch (caught) {
      if (generation === generationRef.current) setError(caught instanceof ChatApiError ? caught : new ChatApiError("internal_error"));
    } finally { if (generation === generationRef.current) setLoading(false); }
  }, [accessToken, apiBaseUrl, incoming, outgoing]);

  return {
    incoming: current ? incoming.requests : [], outgoing: current ? outgoing.requests : [],
    incomingHasMore: current && incoming.hasMore, outgoingHasMore: current && outgoing.hasMore,
    pendingCount: current ? pendingCount : 0, loading: current && loading, error: current ? error : null, refresh, loadMore,
  };
}
