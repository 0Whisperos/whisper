import { useState, type MouseEvent, type ReactNode } from "react";
import { Ellipsis, Reply, Waves } from "lucide-react";
import type { ChatConversation, ChatMessage, ChatReplyTarget, ChatSelfProfile } from "../types";
import { formatHoverMessageTime, isCompactMessage } from "../hooks/messageTimeline";
import { replyTargetFromMessage } from "../messageReply";
import { Avatar, Icon } from "./ui";
import { PeerAvatar } from "./PeerAvatar";

interface TimelineRowProps {
  message: ChatMessage;
  previous?: ChatMessage;
  conversation: ChatConversation;
  self: ChatSelfProfile;
  highlighted: boolean;
  onMenu: (event: MouseEvent<HTMLElement>, message: ChatMessage) => void;
  onReply: (target: ChatReplyTarget) => void;
  onRetry: (id: string) => void;
  onDate: () => void;
  children: ReactNode;
}

export function TimelineRow({ message, previous, conversation, self, highlighted, onMenu, onReply, onRetry, onDate, children }: TimelineRowProps) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const own = message.senderUserId === self.userId;
  const profile = conversation.participants[message.senderUserId];
  const compact = isCompactMessage(previous, message);
  const stamp = message.createdAt ?? message.clientSentAt;
  const time = (hover || focus) && formatHoverMessageTime(stamp, !compact);
  const anchor = { "data-message-key": message.localKey, "data-conversation-seq": message.conversationSeq ?? undefined };
  const target = replyTargetFromMessage(message);
  const receipt = own && conversation.type !== "group" ? message.receipt : undefined;
  if (message.recalledAt) return <div className="auth-message-group">
    <article {...anchor} className={"auth-message-recalled" + (highlighted ? " is-reply-target" : "")}>
      {own ? "你撤回了一条消息" : (profile?.name ?? "对方") + "撤回了一条消息"}
    </article>
  </div>;

  return <div className="auth-message-group">
    {message.showTime && <button className="auth-message-time" title="按日期浏览" onClick={onDate}>
      <Waves size={14}/><time>{message.displayTime}</time>
    </button>}
    <article {...anchor} className={["auth-message-row", own && "self", compact && "compact", highlighted && "is-reply-target"].filter(Boolean).join(" ")}>
      {compact ? <span className="auth-message-avatar" aria-hidden/> :
        !own && profile ? <PeerAvatar profile={profile} className="auth-message-avatar"/> :
        <Avatar avatar={own ? self.avatar : "?"} tone={own ? self.tone : "gray"} imageUrl={own ? self.avatarImageUrl : null} className="auth-message-avatar"/>}
      <div className={"auth-message-body" + (receipt ? " has-receipt" : "")}>
        {!own && conversation.type === "group" && !compact && <small className="auth-message-sender">{profile?.name}</small>}
        <div className={"auth-message-bubble-line" + (own ? " self" : "")} tabIndex={0}
          onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}
          onFocus={()=>setFocus(true)} onBlur={e=>{if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);}}>
          {time && compact && <time className={"auth-message-side-time " + (own ? "right" : "left")} dateTime={stamp}>{time}</time>}
          <div className="auth-message-bubble-wrap">
            {time && !compact && <time className="auth-message-hover-time" dateTime={stamp}>{time}</time>}
            {children}
          </div>
          {receipt && <span className={"auth-message-receipt " + (receipt === "已读" ? "is-read" : "is-pending")}
            aria-label={receipt} title={receipt}>{receipt === "已读" && <Icon name="check"/>}</span>}
          <div className="row-actions">
            {target && <button aria-label="回复消息" title="回复" onClick={()=>onReply(target)}><Reply size={15}/></button>}
            <button aria-label="更多消息操作" title="更多" onClick={event=>onMenu(event, message)}><Ellipsis size={16}/></button>
          </div>
        </div>
        {own && message.localStatus !== "accepted" && <footer className="auth-message-footer">
          {message.localStatus === "sending" ? <span aria-label="发送中">发送中</span> :
            <><span aria-label="发送失败">发送失败</span><button onClick={()=>onRetry(message.clientMessageId)}>重试</button></>}
        </footer>}
      </div>
    </article>
  </div>;
}
