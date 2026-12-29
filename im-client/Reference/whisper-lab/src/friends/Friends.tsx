import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight, Mail, Search, UserRoundPlus, UsersRound } from "lucide-react";
import { Avatar, Tool } from "../ui";
import { AddFriend } from "./AddFriend";
import { Applications } from "./Applications";
import { FriendProfile } from "./FriendProfile";
import type { Direction } from "./people";
import type { FriendState } from "./useFriends";
import "./friends.css";
export { useFriends } from "./useFriends";

interface FriendsProps {
  friends: FriendState;
  requests: boolean;
  onRequests: (show: boolean) => void;
  onChat: (roomId: string) => void;
  onImage?: (url: string, roomId: string) => void;
  divider: ReactNode;
  narrow: boolean;
  showDetail: boolean;
  onDetail: (show: boolean) => void;
}

export function Friends({ friends, requests, onRequests, onChat, onImage, divider, narrow, showDetail, onDetail }: FriendsProps) {
  const { active, results, pendingCount, query, search, listPosition } = friends;
  const [adding, setAdding] = useState(false);
  const [revision, setRevision] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const inbox = useRef<HTMLButtonElement>(null);
  const hidden = narrow && showDetail;
  const wasHidden = useRef(hidden);
  const title = requests ? "好友申请" : "好友资料";

  function returnToList() {
    onDetail(false);
    if (requests) onRequests(false);
  }

  function choose(id: string) {
    friends.openContact(id);
    onRequests(false);
    onDetail(true);
  }

  function openList(direction: Direction) {
    setAdding(false);
    friends.setDirection(direction);
    setRevision(old => old + 1);
    onRequests(true);
    onDetail(true);
  }

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const changed = wasHidden.current !== hidden;
    wasHidden.current = hidden;
    if (hidden) {
      if (changed) back.current?.focus({ preventScroll: true });
      return;
    }
    el.scrollTop = listPosition.current;
    const row = el.querySelector<HTMLElement>("[aria-current=true]");
    row?.scrollIntoView?.({ block: "nearest" });
    if (narrow && changed) (requests ? inbox.current : row ?? input.current)?.focus({ preventScroll: true });
  }, [narrow, hidden, active?.id, requests, listPosition]);

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (adding || event.defaultPrevented || event.isComposing || input.current?.closest("[inert]")) return;
      if ((event.ctrlKey || event.metaKey) && ["f", "k"].includes(event.key.toLowerCase())) {
        event.preventDefault();
        if (hidden) returnToList();
        requestAnimationFrame(() => { input.current?.focus(); input.current?.select(); });
      }
      if (event.key === "Escape") {
        if (hidden) returnToList();
        else if (query) search("");
        else if (requests) onRequests(false);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [adding, hidden, onDetail, onRequests, query, requests, search]);

  return <>
    <nav className="fr-directory" aria-label="好友列表" hidden={hidden}>
      <div className="dir-title">
        <h1>好友</h1>
        <Tool label="添加好友" icon={UserRoundPlus} size={19} onClick={() => setAdding(true)} />
      </div>
      <div className="dir-search">
        <label className="searchbar"><Search size={16} />
          <input type="search" ref={input} placeholder="搜索好友" aria-label="搜索好友" value={query}
            onChange={event => search(event.target.value)}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter" && results[0]) choose(results[0].id);
              if (event.key === "ArrowDown") { event.preventDefault(); list.current?.querySelector("button")?.focus(); }
            }} />
        </label>
      </div>
      <button ref={inbox} className="fr-inbox" aria-label="新的朋友" aria-current={requests || undefined} onClick={() => openList("incoming")}>
        <span><Mail size={19} /></span>新的朋友
        {pendingCount > 0 && <b className="badge" aria-label={pendingCount + " 个待处理申请"}>{pendingCount > 99 ? "99+" : pendingCount}</b>}
        <ChevronRight size={15} />
      </button>
      <h3>{query ? "搜索结果" : "全部好友"}<span>{results.length}</span></h3>
      <div className="fr-people" ref={list} onScroll={event => { listPosition.current = event.currentTarget.scrollTop; }}
        onKeyDown={event => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
          const index = buttons.indexOf(event.target as HTMLButtonElement);
          const next = index + (event.key === "ArrowDown" ? 1 : -1);
          if (next < 0) input.current?.focus();
          else buttons[next]?.focus();
        }}>
        {results.map(person => <button key={person.id} aria-label={person.name} className="fr-row" onClick={() => choose(person.id)}
          aria-current={!requests && active?.id === person.id || undefined}>
          <Avatar src={person.avatar} size={34} />
          <b>{person.name}</b>
          {person.about === "在线" && <i className="online" aria-label="在线" />}
        </button>)}
        {!results.length && <p className="list-empty"><UsersRound size={23} />
          {query ? "没有匹配的好友" : "好友将在这里出现"}
          {query && <button onClick={() => search("")}>查看全部</button>}
        </p>}
      </div>
    </nav>
    {!narrow && divider}
    <section className="fr-detail" aria-label={title} hidden={narrow && !showDetail}>
      <header>
        {narrow && <Tool ref={back} label="返回好友列表" icon={ArrowLeft} onClick={returnToList} />}
        <h2>{title}</h2>
      </header>
      {requests ? <Applications key={revision + friends.direction} friends={friends} onSelect={choose} />
        : <FriendProfile key={active?.id} friends={friends} onChat={onChat} onImage={onImage} />}
    </section>
    {adding && <AddFriend friends={friends} onClose={() => setAdding(false)} onChat={onChat} onList={openList} />}
  </>;
}
