import type { AvatarDownloadAuthorization } from "./profileApi";

export interface PeerAvatarTarget {
  userId: number;
  objectKey: string;
}

export function parsePeerAuthorization(value: unknown): AvatarDownloadAuthorization | undefined {
  if (!value || typeof value !== "object"
    || !("object_key" in value) || typeof value.object_key !== "string" || !value.object_key
    || !("download_url" in value) || typeof value.download_url !== "string"
    || !/^https?:\/\//i.test(value.download_url)
    || !("expires_at" in value) || typeof value.expires_at !== "string"
    || !Number.isFinite(Date.parse(value.expires_at))) return undefined;
  return { objectKey: value.object_key, downloadUrl: value.download_url, expiresAt: value.expires_at };
}

export async function authorizePeerAvatars(
  apiBaseUrl: string, accessToken: string, targets: PeerAvatarTarget[],
): Promise<Map<string, AvatarDownloadAuthorization>> {
  const response = await fetch(apiBaseUrl.replace(/\/+$/, "") + "/v1/avatars/download-authorizations", {
    method: "POST",
    headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify({ avatars: targets.map(({ userId, objectKey }) => ({ user_id: userId, avatar_object_key: objectKey })) }),
  });
  if (!response.ok) throw new Error("avatar_authorization_failed");
  const result: unknown = await response.json();
  const authorizations = new Map<string, AvatarDownloadAuthorization>();
  if (result && typeof result === "object" && "avatars" in result && Array.isArray(result.avatars)) {
    for (const item of result.avatars) {
      const auth = parsePeerAuthorization(item);
      if (auth && typeof item.user_id === "number") authorizations.set(peerKey(item.user_id, auth.objectKey), auth);
    }
  }
  return authorizations;
}

export function peerKey(userId: number, objectKey: string) {
  return JSON.stringify([userId, objectKey]);
}
