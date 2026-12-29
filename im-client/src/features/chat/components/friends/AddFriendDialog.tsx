import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Search, X } from "lucide-react";

import { ChatApiError } from "../../api";
import { createFriendRequest, searchUserByAccount } from "../../friendRequestsApi";
import type { FriendRequestDirection, FriendRequestUserDto } from "../../types";
import type { ContactsPanelProps } from "../ContactsPanel";
import { PeerAvatar } from "../PeerAvatar";
import "./addFriend.css";

interface DialogProps extends Pick<ContactsPanelProps, "apiBaseUrl" | "accessToken" | "self" | "contacts" | "friendRequests" | "onEnterConversation" | "onRefreshFriends"> {
  onClose: () => void;
  onList: (direction: FriendRequestDirection) => void;
}

function Identity({ person }: { person: FriendRequestUserDto }) {
  return <div className="fr-person">
    <PeerAvatar profile={person} />
    <div><b>{person.nickname.trim() || person.account}</b><small>账号 {person.account}</small></div>
  </div>;
}

export function AddFriendDialog({ apiBaseUrl, accessToken, self, contacts, friendRequests, onRefreshFriends,
  onClose, onList, onEnterConversation }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const note = useRef<HTMLTextAreaElement>(null);
  const [account, setAccount] = useState("");
  const [person, setPerson] = useState<FriendRequestUserDto | null>(null);
  const [confirmedFriendId, setConfirmedFriendId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [writing, setWriting] = useState(false);
  const [verification, setVerification] = useState("");
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const generation = useRef(0);

  useLayoutEffect(() => {
    const el = dialog.current!;
    const trigger = document.activeElement as HTMLElement | null;
    if (el.showModal) el.showModal();
    else el.setAttribute("open", "");
    return () => {
      generation.current++;
      el.close?.();
      trigger?.focus({ preventScroll: true });
    };
  }, []);
  useLayoutEffect(() => {
    if (writing) note.current?.focus();
    else input.current?.focus();
  }, [writing]);

  async function lookup() {
    const term = account.trim();
    const request = ++generation.current;
    setPerson(null);
    setVerification("");
    setAccount(term);
    setError("");
    if (!/^\d{8,12}$/.test(term)) {
      setError(!term ? "请输入账号" : "请输入 8–12 位完整数字账号");
      input.current?.focus();
      return;
    }
    setSearching(true);
    try {
      const result = await searchUserByAccount(apiBaseUrl, accessToken, term);
      if (generation.current !== request) return;
      setPerson(result);
      if (!result) setError("没有找到该用户");
    } catch {
      if (generation.current === request) setError("搜索失败，请稍后重试");
    } finally {
      if (generation.current === request) setSearching(false);
    }
  }

  async function submit() {
    if (!person || busy) return;
    const request = ++generation.current;
    setBusy(true);
    setError("");
    try {
      await createFriendRequest(apiBaseUrl, accessToken, person.account, verification.trim());
      if (generation.current !== request) return;
      await Promise.all([friendRequests.refresh(), onRefreshFriends()]);
      if (generation.current === request) onList("outgoing");
    } catch (caught) {
      if (generation.current !== request) return;
      if (caught instanceof ChatApiError && caught.code === "already_friends") {
        setConfirmedFriendId(person.userId);
        setWriting(false);
        void Promise.allSettled([friendRequests.refresh(), onRefreshFriends()]);
      } else if (caught instanceof ChatApiError && caught.code === "friend_request_pending") {
        void friendRequests.refresh();
        onList("outgoing");
      } else setError("申请未发出，请重试。");
    } finally {
      if (generation.current === request) setBusy(false);
    }
  }

  function back() {
    if (busy) return;
    if (writing) { setError(""); setWriting(false); }
    else onClose();
  }

  const existing = contacts.find(contact => contact.userId === person?.userId);
  const incoming = friendRequests.incoming.some(item => item.sender.userId === person?.userId && item.status === "pending");
  const outgoing = friendRequests.outgoing.some(item => item.recipient.userId === person?.userId && item.status === "pending");

  return <dialog ref={dialog} className="fr-dialog" aria-labelledby="add-friend-title" aria-modal="true"
    onCancel={event => { event.preventDefault(); back(); }}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.nativeEvent.isComposing) return;
      if (event.key === "Escape") { event.preventDefault(); back(); }
      if ((event.ctrlKey || event.metaKey) && ["f", "k"].includes(event.key.toLowerCase())) {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    }}
    onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <div className="fr-dialog-inner">
      <header>
        {writing && <button className="fr-tool" aria-label="返回搜索" onClick={back} disabled={busy}><ArrowLeft size={18} /></button>}
        <h2 id="add-friend-title">{writing ? "申请添加好友" : "添加好友"}</h2>
        <button className="fr-tool" aria-label={writing ? "关闭申请" : "关闭搜索"} onClick={onClose} disabled={busy}><X size={18} /></button>
      </header>
      {writing && person ? <>
        <Identity person={person} />
        <label className="fr-note-label" htmlFor="verification">验证信息 <small>选填</small>
          <span>{Array.from(verification).length}/200</span>
        </label>
        <textarea id="verification" ref={note} aria-label="验证信息" rows={4} placeholder="介绍一下自己，让对方知道你是谁"
          disabled={busy} value={verification} onChange={event => setVerification(Array.from(event.target.value).slice(0, 200).join(""))} />
        {error && <p className="fr-error" role="alert">{error}</p>}
        <footer>
          <button className="fr-button" disabled={busy} onClick={back}>取消</button>
          <button className="fr-button action" onClick={() => void submit()} disabled={busy}>
            {busy ? "发送中…" : error ? "重试" : "发送申请"}
          </button>
        </footer>
      </> : <>
        <form onSubmit={event => { event.preventDefault(); void lookup(); }}>
          <label className="fr-search"><Search size={16} />
            <input ref={input} aria-label="对方账号" type="search" inputMode="numeric" autoComplete="off"
              placeholder="8–12 位完整数字账号" value={account}
              onChange={event => {
                generation.current++;
                setSearching(false);
                setAccount(event.target.value);
                setPerson(null);
                setError("");
              }} />
          </label>
          <button type="submit" className="fr-button action" disabled={searching}>{searching ? "搜索中…" : "搜索"}</button>
        </form>
        {error && <p className="fr-error" role="alert">{error}</p>}
        <div aria-live="polite">
          {person && <div className="fr-match">
            <Identity person={person} />
            {person.signature && <p>{person.signature}</p>}
            {person.userId === self.userId ? <span>这是你的账号</span>
              : existing ? <button className="fr-button action" disabled={!existing.conversationId}
                  onClick={() => { onClose(); onEnterConversation(existing); }}>发消息</button>
              : confirmedFriendId === person.userId ? <button className="fr-link" onClick={() => void onRefreshFriends()}>
                  你们已是好友，刷新好友列表 <ChevronRight size={14} /></button>
              : incoming ? <button className="fr-link" onClick={() => onList("incoming")}>对方向你发来申请 <ChevronRight size={14} /></button>
              : outgoing ? <button className="fr-link" onClick={() => onList("outgoing")}>申请已发送，等待对方处理 <ChevronRight size={14} /></button>
              : <button className="fr-button action" onClick={() => setWriting(true)}>添加好友</button>}
          </div>}
        </div>
      </>}
    </div>
  </dialog>;
}
