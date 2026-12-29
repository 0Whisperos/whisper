import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { PeerAvatarCache } from "../peerAvatarCache";
import { peerKey } from "../peerAvatarApi";
import type { ChatProfile, FriendRequestUserDto } from "../types";
import { Avatar } from "./ui";

const PeerAvatars = createContext<PeerAvatarCache | null>(null);

interface ProviderProps {
  apiBaseUrl: string;
  accessToken: string;
  userId: number;
  children: ReactNode;
}

export function PeerAvatarProvider({ apiBaseUrl, accessToken, userId, children }: ProviderProps) {
  const owner = useMemo(() => {
    const session = { token: accessToken };
    const cache = apiBaseUrl && userId ? new PeerAvatarCache(apiBaseUrl, () => session.token) : null;
    return { session, cache };
  }, [apiBaseUrl, userId]);
  owner.session.token = accessToken;
  const { cache } = owner;
  useEffect(() => () => cache?.clear(), [cache]);
  return <PeerAvatars.Provider value={cache}>{children}</PeerAvatars.Provider>;
}

interface Portrait {
  cache: PeerAvatarCache;
  key: string;
  url: string;
}

export function PeerAvatar({ profile, className }: { profile: ChatProfile | FriendRequestUserDto; className?: string }) {
  const cache = useContext(PeerAvatars);
  const { userId, avatarObjectKey } = profile;
  const key = avatarObjectKey ? peerKey(userId, avatarObjectKey) : null;
  const account = "nickname" in profile ? profile.account : undefined;
  const grant = "nickname" in profile ? profile.avatarDownloadAuthorization : undefined;
  const [portrait, setPortrait] = useState<Portrait | null>(null);
  useEffect(() => {
    if (!cache || !key || !avatarObjectKey) return;
    return cache.subscribe({ userId, objectKey: avatarObjectKey }, url => setPortrait({ cache, key, url }),
      account && grant ? { account, authorization: grant } : undefined);
  }, [cache, key, userId, avatarObjectKey, account, grant]);

  const imageUrl = portrait && portrait.cache === cache && portrait.key === key ? portrait.url : null;
  const initial = "avatar" in profile ? profile.avatar : Array.from(profile.nickname.trim() || profile.account)[0] ?? "?";
  return <Avatar avatar={initial} tone={"tone" in profile ? profile.tone : "blue"} className={className}
    imageUrl={imageUrl} onImageError={() => setPortrait(null)} />;
}
