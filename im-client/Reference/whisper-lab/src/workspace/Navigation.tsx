import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { BellOff, ChevronRight, CircleAlert, Inbox, Pin, Plus, Search, Settings2, SquarePen, Users, X } from "lucide-react";
import { Avatar, Brand, GalleryLink, Mark, Theme, Tool } from "../ui";
import type { Room } from "../chat/model";
import { preview, type Desk, type DeskProps } from "./useDesk";

export function RoomRow({d,room,onPick,detail=false}:{d:Desk;room:Room;onPick?:()=>void;detail?:boolean}){
  const last=room.messages.at(-1);
  const draft=d.chat.drafts[room.id];
  const hasDraft=!detail&&room.id!==d.chat.active.id&&(draft?.text||draft?.image||draft?.quoteId);
  const hasFailed=last?.status==="failed";
  const lastDay=room.messages.slice().reverse().find(m=>m.day)?.day;
  return <button className="room-row" aria-label={room.name} data-room-id={room.id}
      aria-current={!detail&&room.id===d.chat.active.id?"true":undefined} onClick={onPick??(()=>d.pick(room.id))}
      onContextMenu={e=>{if(detail)return;e.preventDefault();d.setMenu({room,x:e.clientX,y:e.clientY})}}>
    <Avatar src={room.avatar} size={detail?36:d.variant==="relay"?34:43}/>
    <span className="room-copy">
      <span className="room-top"><strong>{room.name}</strong>
        {room.group&&<Users size={13}/>}
        {room.muted&&<BellOff size={13}/>}
        {!detail&&room.pinned&&<Pin size={12} fill="currentColor" className="pin-mark"/>}
        {!detail&&<time>{lastDay==="今天"?last?.time:lastDay}</time>}
      </span>
      <span className="room-bottom">
        {hasFailed&&!hasDraft&&!detail&&<CircleAlert size={13} className="danger"/>}
        <span>{detail?room.about:hasDraft?<><em>草稿 </em>{draft.text|| (draft.image?"[图片]":"[回复]")}</>:
          (room.group&&last&&last.author!=="me"?last.author+"：":"")+preview(last)}</span>
        {!detail&&room.unread>0&&<b className={"badge"+(room.muted?" muted":"")}>{room.unread}</b>}
      </span>
    </span>
  </button>
}
export function MyAccount({d}:DeskProps){
  return <div className="account">
    <button className="me" onClick={()=>d.show("profile")} aria-label="账号与设置" title="账号与设置"><Avatar src="media/a0.jpg" size={29}/><b>陈屿</b></button>
    <Theme compact scheme={d.scheme}/><Tool icon={Settings2} size={17} label="偏好设置" onClick={()=>d.show("profile")}/><GalleryLink/>
  </div>
}
export function Directory({d,drawer=false,revealActive=false}:DeskProps&{drawer?:boolean;revealActive?:boolean}){
  const [filter,change]=useState("全部");
  const [word,search]=useState("");
  const list=useRef<HTMLDivElement>(null);
  const relay=d.variant==="relay";
  const rooms=d.chat.rooms;
  const query=word.trim().toLowerCase();
  const unread=rooms.filter(r=>r.unread>0);
  const matches=(r:Room)=>r.name.toLowerCase().includes(query)||!!query&&r.messages.some(m=>m.text.toLowerCase().includes(query));
  const selected=(filter==="未读"?unread:filter==="好友"?rooms.filter(r=>!r.group):rooms).filter(matches);
  const current=filter==="好友"?[...selected].sort((a,b)=>a.name.localeCompare(b.name,"zh-CN")):selected;
  const activeMatches=matches(d.chat.active);
  useLayoutEffect(()=>{
    if(!revealActive)return;
    if(!activeMatches)search("");
    change("全部");
    requestAnimationFrame(()=>list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({block:"nearest"}));
  },[revealActive,activeMatches]);
  return <nav className={"directory"+(drawer?" drawer-list":"")} aria-label="会话">
    <div className="dir-title">
      {relay?<strong>消息</strong>:<Brand/>}
      <div>{drawer&&<Tool icon={X} label="关闭会话列表" onClick={()=>d.show(null)}/>}
      {!drawer&&<Tool label="发起聊天" icon={SquarePen} onClick={()=>d.show("contacts")}/>}</div>
    </div>
    <div className="dir-search">
      <label className="searchbar"><Search size={16}/><input type="search" aria-label="搜索会话" placeholder="搜索" value={word}
        onChange={e=>search(e.currentTarget.value)}
        onKeyDown={e=>{if(!e.nativeEvent.isComposing&&e.key==="Enter"&&current[0]){d.pick(current[0].id);search("")}}}/>
        {!word&&<button type="button" className="key-tip" onClick={()=>d.show("jump")} title="快速查找">{/Mac/.test(navigator.platform)?"⌘ K":"Ctrl K"}</button>}
      </label>
    </div>
    <div className="filters">
      {(d.variant==="tide"?["全部","未读"]:["全部","未读","好友"]).map(item=><button key={item} aria-pressed={item===filter}
        title={item==="未读"?unread.length+" 个未读会话，包含已静音会话":undefined}
        onClick={()=>change(item)}>{item}{item==="未读"&&unread.length>0&&<span>{unread.length}</span>}</button>)}
      {filter==="未读"&&unread.length>0&&<Tool icon={ChevronRight} size={16} label="下一条未读" onClick={()=>d.pick(unread[0].id)}/>}
    </div>
    <div className="room-list" key={filter} ref={list}>
      {current.map((room,i)=><div key={room.id}>
        {relay&&filter==="全部"&&(!i||room.pinned!==current[i-1].pinned)&&<h3 className="section-label">{room.pinned?"置顶":"最近会话"}</h3>}
        <RoomRow d={d} room={room} detail={filter==="好友"}/>
      </div>)}
      {!current.length&&<div className="list-empty"><Inbox size={26}/>{word?"没有找到匹配的会话":"未读消息已清空"}<button onClick={()=>{change("全部");search("")}}>查看全部</button></div>}
    </div>
    {d.variant!=="tide"&&<MyAccount d={d}/>}
  </nav>
}
export function FolioRail({d}:DeskProps){
  return <nav className="folio-rail" aria-label="最近会话">
    <button title="全部会话" aria-label="打开会话索引" className="ink-logo" onClick={()=>d.show("rooms")}><Mark/></button>
    <Tool label="查找会话" icon={Search} size={19} onClick={()=>d.show("jump")}/>
    <div className="folio-people">
      {d.chat.rooms.map(r=><button key={r.id} title={r.name} aria-label={r.name} data-room-id={r.id}
        onContextMenu={e=>{e.preventDefault();d.setMenu({x:e.clientX,y:e.clientY,room:r})}}
        aria-current={r.id===d.chat.active.id} onClick={()=>d.pick(r.id)}>
        <Avatar src={r.avatar} size={38}>{r.unread>0&&<i className={"dot"+(r.muted?" muted":"")}/>}</Avatar><span>{r.name}</span>
      </button>)}
    </div>
    <Theme compact scheme={d.scheme}/><GalleryLink/>
    <button className="folio-self" title="账号与设置" aria-label="账号与设置" onClick={()=>d.show("profile")}><Avatar src="media/a0.jpg" size={32}/></button>
  </nav>
}
export function RelayBar({d}:DeskProps){
  const drag=useRef("");
  const bar=useRef<HTMLDivElement>(null);
  useEffect(()=>{bar.current?.querySelector("[aria-selected=true]")?.scrollIntoView({block:"nearest",inline:"nearest"})},[d.chat.active.id]);
  return <div className="relay-bar">
    <button className="relay-brand" title="快速查找" onClick={()=>d.show("jump")}><Brand/></button>
    <div className="tabs" ref={bar} role="tablist" aria-label="已打开的会话">
      {d.tabs.map(id=>{
        const r=d.chat.rooms.find(room=>room.id===id)!;
        return <div className="tab" key={id} draggable onDragStart={e=>{drag.current=id;e.dataTransfer.setData("text/plain",id)}}
          onDragOver={e=>e.preventDefault()} onDragEnd={()=>drag.current=""}
          onDrop={e=>{e.preventDefault();if(!drag.current||drag.current===id)return;
            const next=d.tabs.filter(item=>item!==drag.current);next.splice(d.tabs.indexOf(id),0,drag.current);d.setTabs(next);}}>
          <button role="tab" aria-selected={id===d.chat.active.id} onClick={()=>d.pick(id)}><Avatar src={r.avatar} size={21}/><span>{r.name}</span>{r.unread>0&&<i className="tab-dot"/>}</button>
          {d.tabs.length>1&&<Tool label={"关闭标签 "+r.name} icon={X} size={13} onClick={()=>d.closeTab(id)}/>}
        </div>
      })}
    </div>
    <Tool icon={Plus} label="新标签" onClick={()=>d.show("jump")}/>
    <button className="relay-search" onClick={()=>d.show("jump")}><Search size={15}/>快速查找 <kbd>{/Mac/.test(navigator.platform)?"⌘ K":"Ctrl K"}</kbd></button>
    <GalleryLink/>
  </div>
}
export function Splitter({d}:DeskProps){
  const start=useRef(0);
  const initial=d.variant==="relay"?255:310;
  function set(w:number){d.resize(Math.round(Math.max(212,Math.min(w,430,window.innerWidth*.44))))}
  function begin(e:PointerEvent<HTMLDivElement>){start.current=e.clientX-(e.currentTarget.previousElementSibling?.clientWidth||d.width);e.currentTarget.setPointerCapture(e.pointerId)}
  return <div className="splitter" role="separator" aria-label="调整列表宽度" aria-orientation="vertical"
    aria-valuenow={d.width} tabIndex={0} onPointerDown={begin} onDoubleClick={()=>d.resize(initial)}
    onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))set(e.clientX-start.current)}}
    onKeyDown={e=>{if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();set(d.width+(e.key==="ArrowRight"?12:-12))}if(e.key==="Home")d.resize(initial)}}/>
}
