import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Mail, Search, UserRoundPlus, UsersRound } from "lucide-react";

import type { ChatContact, ChatContactSection, ChatConversation, ChatSelfProfile, FriendRequestDirection } from "../types";
import type { AttachmentResourceCache } from "../attachmentResourceCache";
import type { useFriendRequests } from "../hooks/useFriendRequests";
import { PeerAvatar } from "./PeerAvatar";
import { AddFriendDialog } from "./friends/AddFriendDialog";
import { FriendProfile } from "./friends/FriendProfile";
import { FriendApplications } from "./friends/FriendApplications";
import "./friends/contacts.css";

export interface ContactsPanelProps {
  hidden: boolean;
  contacts: ChatContact[];
  sections: ChatContactSection[];
  activeContact: ChatContact | null;
  activeContactId: string;
  statusMessage: string;
  self: ChatSelfProfile;
  apiBaseUrl: string;
  accessToken: string;
  friendRequests: ReturnType<typeof useFriendRequests>;
  conversations?: Record<number, ChatConversation>;
  attachmentResourceCache?: AttachmentResourceCache;
  onRefreshFriends: () => Promise<void>;
  onSelectContact: (contactId: string) => void;
  onEnterConversation: (contact: ChatContact) => void;
  onReturnToContacts: () => void;
  onToolPreview: (name: string) => void;
}

export function ContactsPanel(props: ContactsPanelProps) {
  const { hidden, contacts, activeContact, statusMessage, friendRequests, onRefreshFriends,
    onSelectContact, onReturnToContacts, onEnterConversation, conversations, attachmentResourceCache } = props;
  const { refresh, pendingCount } = friendRequests;
  const [direction, setDirection] = useState<FriendRequestDirection | null>(null);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const inbox = useRef<HTMLButtonElement>(null);
  const keyword = query.trim().toLowerCase();
  const results = contacts.filter(person => person.name.toLowerCase().includes(keyword) || person.account.toLowerCase().includes(keyword));
  const title = direction ? "好友申请" : "好友资料";

  useEffect(() => {
    if (hidden) {
      setAdding(false);
      setDirection(null);
      return;
    }
    void refresh();
    void onRefreshFriends();
  }, [hidden, refresh, onRefreshFriends]);

  useEffect(() => {
    if (hidden || adding) return;
    function focusSearch(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || !(event.ctrlKey || event.metaKey)
        || !["f", "k"].includes(event.key.toLowerCase())
        || document.querySelector('dialog[open], [role="dialog"]:not([hidden])')) return;
      event.preventDefault();
      const select = () => {
        input.current?.focus();
        input.current?.select();
      };
      if (window.innerWidth < 680) {
        setDirection(null);
        onReturnToContacts();
        requestAnimationFrame(select);
      } else select();
    }
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, [hidden, adding, onReturnToContacts]);

  function openRequests(next: FriendRequestDirection) {
    setAdding(false);
    setDirection(next);
    if (!adding) void refresh();
    if (window.innerWidth < 680) requestAnimationFrame(() => back.current?.focus());
  }

  function choose(id: string) {
    setDirection(null);
    onSelectContact(id);
    if (window.innerWidth < 680) requestAnimationFrame(() => back.current?.focus());
  }

  function returnToList() {
    setDirection(null);
    onReturnToContacts();
    requestAnimationFrame(() => {
      const target = direction ? inbox.current : list.current?.querySelector<HTMLButtonElement>("[aria-current=true]");
      (target ?? input.current)?.focus({ preventScroll: true });
    });
  }

  return (
    <section aria-label="好友" className="auth-contacts-panel" hidden={hidden}
      data-contact-page={direction ? "requests" : "contacts"}
      onKeyDown={event => {
        if (event.defaultPrevented || event.nativeEvent.isComposing || adding || event.key !== "Escape") return;
        if (query && event.target === input.current) setQuery("");
        else if (direction || window.innerWidth < 680) returnToList();
      }}>
      <nav className="fr-directory" aria-label="好友列表">
        <div className="fr-title">
          <h1>好友</h1>
          <button className="fr-tool" aria-label="添加好友" title="添加好友" onClick={() => setAdding(true)}><UserRoundPlus size={19} /></button>
        </div>
        <label className="fr-search"><Search size={16} />
          <input type="search" ref={input} placeholder="搜索好友" aria-label="搜索好友" value={query}
            onChange={event => setQuery(event.currentTarget.value)}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter" && results[0]) choose(results[0].id);
              if (event.key === "ArrowDown") { event.preventDefault(); list.current?.querySelector("button")?.focus(); }
            }} />
        </label>
        <button ref={inbox} className="fr-inbox" aria-label="新的朋友" aria-current={direction ? true : undefined}
          onClick={() => openRequests("incoming")}>
          <span><Mail size={19} /></span>新的朋友
          {pendingCount > 0 && <b className="fr-badge" aria-label={pendingCount + " 个待处理申请"}>{pendingCount > 99 ? "99+" : pendingCount}</b>}
          <ChevronRight size={15} />
        </button>
        <h3>{keyword ? "搜索结果" : "全部好友"}<span>{results.length}</span></h3>
        <div className="fr-people" ref={list} onKeyDown={event => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
          const next = buttons.indexOf(event.target as HTMLButtonElement) + (event.key === "ArrowDown" ? 1 : -1);
          if (next < 0) input.current?.focus();
          else buttons[next]?.focus();
        }}>
          {results.map(person => <button key={person.id} aria-label={person.name} className="fr-row"
            aria-current={!direction && activeContact?.id === person.id || undefined} onClick={() => choose(person.id)}>
            <PeerAvatar profile={person} /><b>{person.name}</b>
          </button>)}
          {!results.length && <p className="fr-empty"><UsersRound size={23} />
            {keyword ? "没有匹配的好友" : "当前没有好友"}
            {keyword && <button className="fr-link" onClick={() => setQuery("")}>查看全部</button>}
          </p>}
        </div>
      </nav>
      <section className="fr-detail" aria-label={direction ? title : "联系人资料"}>
        <header>
          <button className="fr-tool fr-back" ref={back} aria-label="返回联系人" onClick={returnToList}><ArrowLeft size={18} /></button>
          <h2>{title}</h2>
          {statusMessage && <output>{statusMessage}</output>}
        </header>
        {direction
          ? <FriendApplications {...props} direction={direction} setDirection={setDirection} onChoose={choose} />
          : activeContact ? <FriendProfile key={activeContact.id} contact={activeContact} onChat={onEnterConversation}
              context={{ apiBaseUrl: props.apiBaseUrl, accessToken: props.accessToken, userId: props.self.userId }}
              conversation={!hidden && activeContact.conversationId ? conversations?.[activeContact.conversationId] : undefined}
              cache={attachmentResourceCache} />
            : <p className="fr-empty">选择好友查看资料</p>}
      </section>
      {adding && !hidden && <AddFriendDialog {...props} onClose={() => setAdding(false)} onList={openRequests} />}
    </section>
  );
}
