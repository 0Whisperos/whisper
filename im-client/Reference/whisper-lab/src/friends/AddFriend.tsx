import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Search, X } from "lucide-react";
import { Avatar, Tool } from "../ui";
import { findPerson, sample, type Direction, type Person } from "./people";
import type { FriendState } from "./useFriends";
import "./add.css";

interface AddFriendProps {
  friends: FriendState;
  onClose: () => void;
  onChat: (roomId: string) => void;
  onList: (direction: Direction) => void;
}

function Identity({ person }: { person: Person }) {
  return <div className="fr-person">
    <Avatar src={person.avatar} size={46} />
    <div><b>{person.name}</b><small>账号 {person.account}</small></div>
  </div>;
}

export function AddFriend({ friends, onClose, onChat, onList }: AddFriendProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const note = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<number | null>(null);
  const [account, setAccount] = useState("");
  const [person, setPerson] = useState<Person>();
  const [error, setError] = useState("");
  const [writing, setWriting] = useState(false);
  const [verification, setVerification] = useState("");
  const [busy, setBusy] = useState(false);
  const relation = person && friends.relationship(person);

  useLayoutEffect(() => {
    const el = dialog.current!;
    const trigger = document.activeElement as HTMLElement | null;
    if (el.showModal) el.showModal();
    else el.setAttribute("open", "");
    return () => {
      el.close?.();
      trigger?.focus({ preventScroll: true });
    };
  }, []);
  useLayoutEffect(() => {
    if (writing) note.current?.focus();
    else input.current?.focus();
  }, [writing]);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  function lookup(value: string) {
    const term = value.trim();
    setAccount(term);
    setVerification("");
    const valid = /^\d{8,12}$/.test(term);
    const found = valid ? findPerson(term, friends.contacts) : undefined;
    setPerson(found);
    setError(!term ? "请输入账号" : !valid ? "请输入 8–12 位完整数字账号" : !found ? "没有找到该用户" : "");
    if (!found) input.current?.focus();
  }

  function submit() {
    if (!person || timer.current !== null) return;
    setBusy(true);
    setError("");
    timer.current = window.setTimeout(() => {
      timer.current = null;
      const result = friends.submit(person, verification);
      setBusy(false);
      if (result === "sent") onList("outgoing");
      else if (result === "failed") setError("申请未发出，请重试。");
      else { setWriting(false); setError(""); }
    }, 260);
  }

  function back() {
    if (busy) return;
    if (writing) { setError(""); setWriting(false); }
    else onClose();
  }

  return <dialog ref={dialog} className="fr-dialog" aria-labelledby="add-friend-title" aria-modal="true"
    onCancel={event => { event.preventDefault(); back(); }}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.nativeEvent.isComposing) return;
      if (event.key === "Escape") { event.preventDefault(); back(); }
      if ((event.ctrlKey || event.metaKey) && ["f", "k"].includes(event.key.toLowerCase())) {
        event.preventDefault();
        input.current?.select();
      }
    }}
    onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <div className="fr-dialog-inner">
      <header>
        {writing && <Tool icon={ArrowLeft} label="返回搜索" onClick={back} disabled={busy} />}
        <h2 id="add-friend-title">{writing ? "申请添加好友" : "添加好友"}</h2>
        <Tool icon={X} label="关闭" onClick={onClose} disabled={busy} />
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
          <button className="fr-button" disabled={busy} onClick={onClose}>取消</button>
          <button className="fr-button action" onClick={submit} disabled={busy}>
            {busy ? "发送中…" : error ? "重试" : "发送申请"}
          </button>
        </footer>
      </> : <>
        <form onSubmit={event => { event.preventDefault(); lookup(account); }}>
          <label className="searchbar"><Search size={16} />
            <input ref={input} aria-label="对方账号" type="search" inputMode="numeric" autoComplete="off"
              placeholder="8–12 位完整数字账号" value={account}
              onChange={event => { setAccount(event.target.value); setPerson(undefined); setError(""); }} />
          </label>
          <button type="submit" className="fr-button action">搜索</button>
        </form>
        {error && <p className="fr-error" role="alert">{error}</p>}
        <div aria-live="polite">
          {!person ? <button className="fr-sample" onClick={() => lookup(sample.account)}>
            <span>试试演示账号</span><b>{sample.account}</b><ChevronRight size={14} />
          </button> : <div className="fr-match">
            <Identity person={person} />
            {person.signature && <p>{person.signature}</p>}
            {relation === "self" && <span>这是你的账号</span>}
            {relation === "friend" && <button className="fr-button action" onClick={() => { onClose(); onChat(person.id); }}>发消息</button>}
            {relation === "incoming" && <button className="fr-link" onClick={() => onList("incoming")}>对方向你发来申请 <ChevronRight size={14} /></button>}
            {relation === "outgoing" && <button className="fr-link" onClick={() => onList("outgoing")}>申请已发送，等待对方处理 <ChevronRight size={14} /></button>}
            {relation === "new" && <button className="fr-button action" onClick={() => setWriting(true)}>添加好友</button>}
          </div>}
        </div>
      </>}
    </div>
  </dialog>;
}
