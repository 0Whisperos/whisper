import type { RefObject } from "react";
import { BellOff, CalendarDays, Pin, Search, Phone, Video, Scissors, Mic, UserRound } from "lucide-react";
import type { ChatContact } from "../types";
import { PeerAvatar } from "./PeerAvatar";

interface ConversationDetailPanelProps {
  contact?: ChatContact;
  onProfile: (id: string) => void;
  panelRef: RefObject<HTMLDivElement | null>;
  hidden: boolean;
  onToolPreview: (name: string) => void;
}

export function ConversationDetailPanel({ contact, onProfile, panelRef, hidden, onToolPreview }: ConversationDetailPanelProps) {
  return (
    <div
      ref={panelRef}
      id="conversation-detail-panel"
      className="auth-detail-panel"
      role="dialog"
      aria-modal="false"
      aria-label="会话详情"
      hidden={hidden}
    >
      <strong>会话详情</strong>
      {contact && !hidden && <>
        <div className="detail-contact"><PeerAvatar profile={contact}/><strong>{contact.name}</strong><small>{contact.signature}</small></div>
        <button onClick={()=>onProfile(contact.id)}><UserRound size={17}/>查看好友资料</button>
      </>}
      {([["搜索聊天记录",Search], ["置顶聊天",Pin], ["消息免打扰",BellOff], ["按日期浏览",CalendarDays],
        ["发起语音通话",Phone], ["发起视频通话",Video], ["截图",Scissors], ["语音消息",Mic]] as const).map(([name, Glyph]) => (
        <button key={name} type="button" onClick={() => onToolPreview(name)}>
          <Glyph size={17}/>{name}
        </button>
      ))}
    </div>
  );
}
