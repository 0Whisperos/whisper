import { ChatApiError } from "./api";

export async function loadUnreadCounts(base: string, token: string, ids: number[], signal: AbortSignal) {
  const query = new URLSearchParams();
  const requested = new Set(ids);
  for (const id of requested) query.append("conversation_id", String(id));
  const url = base.replace(/\/+$/, "") + "/v1/conversations/unread-counts" + (query.size ? "?" + query : "");
  const response = await fetch(url, { headers: { Authorization: "Bearer " + token }, signal })
    .catch(() => { throw new ChatApiError("network_error"); });
  if (!response.ok) throw new ChatApiError("network_error");
  const value: unknown = await response.json().catch(() => { throw new ChatApiError("internal_error"); });
  if (!value || typeof value !== "object" || !("conversations" in value) || !Array.isArray(value.conversations)) {
    throw new ChatApiError("internal_error");
  }
  const counts = new Map<number, number>();
  for (const item of value.conversations) {
    if (!item || !Number.isSafeInteger(item.conversation_id) || item.conversation_id <= 0 ||
      !Number.isSafeInteger(item.unread_count) || item.unread_count < 0 || counts.has(item.conversation_id)) {
      throw new ChatApiError("internal_error");
    }
    if (!requested.size || requested.has(item.conversation_id)) counts.set(item.conversation_id, item.unread_count);
  }
  return counts;
}
