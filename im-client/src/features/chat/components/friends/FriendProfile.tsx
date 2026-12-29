import { useEffect, useMemo, useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";

import { collectViewerImages, imageViewerCoordinator } from "../../../image-viewer/coordinator";
import type { AttachmentLoadContext, AttachmentResourceCache } from "../../attachmentResourceCache";
import type { ChatContact, ChatConversation } from "../../types";
import { PeerAvatar } from "../PeerAvatar";

interface ProfileProps {
  contact: ChatContact;
  onChat: (person: ChatContact) => void;
  conversation?: ChatConversation;
  cache?: AttachmentResourceCache;
  context: Omit<AttachmentLoadContext, "conversationId">;
}

export function FriendProfile({ contact, onChat, conversation, cache, context }: ProfileProps) {
  const [copyMessage, setCopyMessage] = useState("");
  useEffect(() => {
    if (!copyMessage) return;
    const timer = window.setTimeout(() => setCopyMessage(""), 2200);
    return () => window.clearTimeout(timer);
  }, [copyMessage]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(contact.account);
      setCopyMessage("已复制");
    } catch {
      setCopyMessage("请选中账号手动复制");
    }
  }

  return <div className="fr-profile">
    <div className="fr-profile-head">
      <PeerAvatar profile={contact} />
      <h2>{contact.name}</h2>
      <button className="fr-button action" disabled={!contact.conversationId} onClick={() => onChat(contact)}>
        <MessageCircle size={17} />发消息
      </button>
    </div>
    <dl className="fr-info">
      <dt>账号</dt><dd className="fr-account">
        <span>{contact.account}</span>
        <button className="fr-tool" title="复制账号" aria-label="复制账号" onClick={() => void copy()}>
          {copyMessage === "已复制" ? <Check size={14} /> : <Copy size={14} />}
        </button>
        <output>{copyMessage}</output>
      </dd>
      <dt>个性签名</dt><dd>{contact.signature || "未填写"}</dd>
    </dl>
    {cache && conversation && contact.conversationId === conversation.conversationId &&
      <SharedPhotos key={JSON.stringify([context.apiBaseUrl, context.userId, conversation.conversationId])}
        cache={cache} context={context} conversation={conversation} />}
  </div>;
}

function SharedPhotos({ cache, context, conversation }: Required<Pick<ProfileProps, "cache" | "context" | "conversation">>) {
  const { apiBaseUrl, userId, accessToken } = context;
  const { conversationId, messages } = conversation;
  const photos = useMemo(() => collectViewerImages(conversation).slice(-3).reverse(), [messages, conversationId]);
  const [urls, setUrls] = useState(new Map<string, string>());
  const [error, setError] = useState("");
  const source = useMemo(() => ({ apiBaseUrl, accessToken, userId, conversationId }), [apiBaseUrl, accessToken, userId, conversationId]);

  useEffect(() => {
    if (!photos.length || !accessToken) return;
    let current = true;
    void cache.loadMany(source, photos.map(item => item.attachmentId)).then(results => {
      if (!current) return;
      const next = new Map<string, string>();
      for (const result of results) if (result.resource) next.set(result.attachmentId, result.resource.src);
      setUrls(next);
    }).catch(() => { if (current) setUrls(new Map()); });
    return () => { current = false; };
  }, [photos, cache, source, accessToken]);

  function open(id: string) {
    setError("");
    void imageViewerCoordinator.open(source, conversation, id, cache).catch(() => setError("图片加载失败，请重试"));
  }

  const visible = photos.filter(photo => urls.has(photo.attachmentId));
  if (!visible.length) return null;
  return <section className="fr-photos" aria-label="最近共享图片">
    <h3>最近共享图片</h3>
    <div>{visible.map(({ id, attachmentId }, index) =>
      <button key={id} aria-label={`查看共享图片 ${index + 1}`} onClick={() => open(id)}>
        <img src={urls.get(attachmentId)} alt="" draggable={false}
          onError={() => {
            void cache.recoverOnce(source, attachmentId).then(resource => {
              setUrls(previous => new Map(previous).set(attachmentId, resource.src));
            }).catch(() => setUrls(previous => {
              const next = new Map(previous);
              next.delete(attachmentId);
              return next;
            }));
          }} />
      </button>)}</div>
    {error && <p role="status" className="fr-error">{error}</p>}
  </section>;
}
