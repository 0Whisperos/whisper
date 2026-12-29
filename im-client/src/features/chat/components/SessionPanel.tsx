import { useEffect, useRef, useState } from "react";
import { BellOff, ChevronRight, Pin, Search, SquarePen } from "lucide-react";
import { WhisperBrand } from "../../../shared/ui/WhisperBrand";
import { ContextMenu } from "../../../shared/ui/ContextMenu";
import type { ChatConversation, ChatSessionItem } from "../types";
import { Avatar } from "./ui";
import { PeerAvatar } from "./PeerAvatar";

interface SessionPanelProps {
  sessions: ChatSessionItem[];
  conversations: Record<number, ChatConversation>;
  activeConversationId: number;
  visible: boolean;
  onRevealList: () => void;
  onSelectConversation: (id: number) => void;
  onToolPreview: (name: string) => void;
}

export function SessionPanel({ sessions, conversations, activeConversationId, visible, onSelectConversation, onToolPreview, onRevealList }: SessionPanelProps) {
  const [onlyUnread, filter] = useState(false);
  const [query, search] = useState("");
  const [menu, setMenu] = useState<{ x: number; y: number; root: HTMLElement }>();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const unread = sessions.filter(s => s.unread);
  const rows = (onlyUnread ? unread : sessions).filter(s =>
    s.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const hasCounts = sessions.every(session => session.unread !== undefined);
  function moveSelection(delta: 1 | -1) {
    if (!rows.length) return;
    const index = rows.findIndex(item => item.conversationId === activeConversationId);
    const from = index < 0 && delta < 0 ? 0 : index;
    onSelectConversation(rows[(from + delta + rows.length) % rows.length].conversationId);
  }
  useEffect(() => {
    if (!visible) {
      setMenu(undefined);
      filter(false);
      search("");
    }
  }, [visible]);
  useEffect(() => {
    if (visible) list.current?.querySelector('[aria-current="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [activeConversationId, visible, onlyUnread]);
  useEffect(() => {
    if (!visible) return;
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || menu || document.querySelector('dialog[open], [role="dialog"]:not([hidden])')) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onRevealList();
        requestAnimationFrame(() => {
          input.current?.focus();
          input.current?.select();
        });
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f" && activeConversationId) {
        event.preventDefault();
        onToolPreview("搜索聊天记录");
      } else if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        moveSelection(event.key === "ArrowUp" ? -1 : 1);
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  });
  return <section className="auth-session-panel" aria-label="会话">
    <header className="auth-session-head">
      <WhisperBrand/>
      <button title="新建消息" aria-label="新建消息" onClick={()=>onToolPreview("新建消息")}><SquarePen size={18}/></button>
    </header>
    <label className="auth-search-field">
      <Search size={16}/>
      <input ref={input} type="search" placeholder="搜索" aria-label="搜索会话" value={query}
        onChange={event => search(event.currentTarget.value)}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") search("");
          if (event.key === "Enter" && rows.length) { onSelectConversation(rows[0].conversationId); search(""); }
        }}/>
      {!query && <kbd>{/Mac/.test(navigator.platform) ? "⌘ K" : "Ctrl K"}</kbd>}
    </label>
    <div className="session-tabs">
      <button aria-pressed={!onlyUnread} onClick={()=>filter(false)}>全部</button>
      <button aria-pressed={onlyUnread} onClick={()=>filter(true)}>未读{unread.length > 0 && <span>{unread.length}</span>}</button>
      {onlyUnread && rows.length > 0 && <button title="下一条未读" aria-label="下一条未读"
        onClick={()=>moveSelection(1)}>
        <ChevronRight size={16}/></button>}
    </div>
    <div className="auth-session-list" ref={list}>
      {rows.length === 0 && <div className="auth-session-empty-state">
        <p>{query ? "没有找到匹配的会话" : onlyUnread ? (hasCounts ? "未读消息已清空" : "未读数量暂不可用") : "暂时没有新消息"}</p>
        {(query || onlyUnread) && <button onClick={()=>{filter(false);search("");}}>查看全部</button>}
      </div>}
      {rows.map(session => {
        const room = conversations[session.conversationId];
        const peer = room?.type === "direct" && Object.values(room.participants)[0];
        return <button type="button" key={session.id} className="auth-session-row"
          aria-current={session.conversationId === activeConversationId || undefined}
          onClick={() => onSelectConversation(session.conversationId)}
          onContextMenu={event=>{
            event.preventDefault();
            const root = event.currentTarget.closest<HTMLElement>(".auth-shell");
            if (root) setMenu({x:event.clientX, y:event.clientY, root});
          }}>
          {peer ? <PeerAvatar profile={peer}/> : <Avatar avatar={session.avatar} tone={session.tone}/>}
          <span className="auth-session-copy">
            <strong>{session.name}{session.pinned && <Pin size={12} aria-hidden/>}{session.muted && <BellOff size={13} aria-hidden/>}</strong>
            {session.preview && <small>{session.preview}</small>}
          </span>
          <span className="auth-session-meta">
            {session.time && <time>{session.time}</time>}
            {!!session.unread && <b aria-label={session.unread + " 条未读"}>{session.unread > 99 ? "99+" : session.unread}</b>}
            <span className="session-flags">
              {session.pinned && "置顶"}{session.mentionsMe && "@我"}{session.draft && "草稿"}{session.muted && "免打扰"}
            </span>
          </span>
        </button>;
      })}
    </div>
    {menu && <ContextMenu position={menu} portalRoot={menu.root} ariaLabel="会话菜单" onClose={()=>setMenu(undefined)}
      items={["置顶聊天","消息免打扰","标为未读","预览会话"].map(label=>({label,onSelect:()=>onToolPreview(label)}))}/>}
  </section>;
}
