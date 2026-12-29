import { authorizePeerAvatars, peerKey, type PeerAvatarTarget } from "./peerAvatarApi";
import type { AvatarDownloadAuthorization } from "./profileApi";
import { searchUserByAccount } from "./friendRequestsApi";

interface SearchGrant {
  account: string;
  authorization: AvatarDownloadAuthorization;
}

interface Entry extends PeerAvatarTarget {
  listeners: Set<(url: string) => void>;
  url?: string;
  search?: SearchGrant;
  retried: boolean;
}

/** One cache per server and signed-in user. Only mounted portraits retain their image. */
export class PeerAvatarCache {
  private readonly entries = new Map<string, Entry>();
  private readonly pending = new Set<Entry>();

  constructor(private readonly apiBaseUrl: string, private readonly token: () => string) {}

  subscribe(target: PeerAvatarTarget, listener: (url: string) => void, search?: SearchGrant) {
    const key = peerKey(target.userId, target.objectKey);
    let entry = this.entries.get(key);
    if (!entry) {
      entry = { ...target, listeners: new Set(), retried: false, search };
      this.entries.set(key, entry);
      this.enqueue(entry);
    } else if (!entry.url && search && entry.search?.authorization !== search.authorization) {
      // A later exact lookup can authorize a portrait omitted from a prior batch.
      entry.search = search;
      entry.retried = false;
      this.enqueue(entry);
    }
    entry.listeners.add(listener);
    if (entry.url) listener(entry.url);
    return () => {
      entry.listeners.delete(listener);
      if (entry.listeners.size || this.entries.get(key) !== entry) return;
      this.entries.delete(key);
      this.pending.delete(entry);
      if (entry.url) URL.revokeObjectURL(entry.url);
    };
  }

  clear() {
    for (const entry of this.entries.values()) if (entry.url) URL.revokeObjectURL(entry.url);
    this.entries.clear();
    this.pending.clear();
  }

  private current(entry: Entry) {
    return this.entries.get(peerKey(entry.userId, entry.objectKey)) === entry;
  }

  private enqueue(entry: Entry) {
    if (!this.pending.size) queueMicrotask(() => this.flush());
    this.pending.add(entry);
  }

  private flush() {
    const batch: Entry[] = [];
    const entries = [...this.pending];
    this.pending.clear();
    for (const entry of entries) {
      if (entry.search) void this.downloadSearch(entry, entry.search);
      else batch.push(entry);
    }
    for (let index = 0; index < batch.length; index += 50) {
      void this.downloadBatch(batch.slice(index, index + 50));
    }
  }

  private async downloadSearch(entry: Entry, search: SearchGrant) {
    try {
      let grant: AvatarDownloadAuthorization | undefined = search.authorization;
      if (entry.retried) {
        const fresh = await searchUserByAccount(this.apiBaseUrl, this.token(), search.account);
        grant = fresh?.userId === entry.userId ? fresh.avatarDownloadAuthorization : undefined;
      }
      if (grant) await this.download(entry, grant, search);
    } catch {
      // Failed profile refresh leaves the initial in place.
    }
  }

  private async downloadBatch(batch: Entry[]) {
    try {
      const grants = await authorizePeerAvatars(this.apiBaseUrl, this.token(), batch);
      for (const entry of batch) {
        const grant = grants.get(peerKey(entry.userId, entry.objectKey));
        if (grant) void this.download(entry, grant);
      }
    } catch {
      // The optional avatar endpoint may be unavailable on an older server.
    }
  }

  private async download(entry: Entry, grant: AvatarDownloadAuthorization, search?: SearchGrant) {
    if (!this.current(entry) || entry.search !== search || grant.objectKey !== entry.objectKey) return;
    try {
      if (Date.parse(grant.expiresAt) <= Date.now()) throw new Error("avatar_grant_expired");
      // The storage URL already contains a signature. Never forward the API token to storage.
      const response = await fetch(grant.downloadUrl, { credentials: "omit" });
      if (!response.ok) throw new Error("avatar_download_failed");
      const blob = await response.blob();
      if (!this.current(entry) || entry.search !== search) return;
      entry.url = URL.createObjectURL(blob);
      for (const listener of entry.listeners) listener(entry.url);
    } catch {
      if (!this.current(entry) || entry.search !== search || entry.retried) return;
      entry.retried = true;
      this.enqueue(entry);
    }
  }
}
