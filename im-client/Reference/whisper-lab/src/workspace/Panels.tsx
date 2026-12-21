import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, BookOpen, CalendarDays, ChevronDown, Maximize2, Minimize2, Menu, MoreHorizontal, PanelLeft, PanelRight, Search } from "lucide-react";
import { Avatar, Theme, Tool } from "../ui";
import type { DeskProps } from "./useDesk";
import { Thread } from "./Thread";
import { Composer } from "./Composer";
import { Overlays } from "./Overlays";

function ConversationHead({d}:DeskProps){
  const {active}=d.chat;
  const folio=d.variant==="folio",relay=d.variant==="relay";
  return <header className="conversation-head">
    <Tool label="会话列表" icon={ArrowLeft} className="mobile-only"
      onClick={()=>d.variant==="tide"?d.setListOnly(true):d.show("rooms")}/>
    {!folio&&<Tool label={d.compact?"展开会话列表":"收起会话列表"} className="hide-small fold" icon={PanelLeft} onClick={()=>d.setCompact(!d.compact)}/>}
    {folio&&<Tool label="全部会话" icon={Menu} className="hide-small" onClick={()=>d.show("rooms")}/>}
    <button className="identity" onClick={d.details} title="查看会话资料">
      {!folio&&<Avatar src={active.avatar} size={relay?31:38}/>}
      <span><b>{active.name}{!relay&&<ChevronDown size={14}/>}</b>
      <small>{active.about==="在线"&&<i className="online"/>}{active.about}</small></span>
    </button>
    <div className="head-tools">
      {folio&&<><Tool icon={d.compact?Minimize2:Maximize2} className="hide-small" label={d.compact?"退出专注阅读":"专注阅读"} onClick={()=>d.setCompact(!d.compact)}/>
        <Tool icon={CalendarDays} label="按日期浏览" onClick={()=>d.show("dates")}/></>}
      <Tool label="搜索聊天记录" icon={Search} onClick={()=>d.show("find")}/>
      <Tool label="会话详情" aria-pressed={d.side} icon={relay?PanelRight:folio?BookOpen:MoreHorizontal} size={relay||folio?18:21} onClick={d.details}/>
      {d.variant!=="tide"&&<div className="mobile-only"><Theme scheme={d.scheme} compact/></div>}
    </div>
  </header>
}
export function Conversation({d,divider}:DeskProps&{divider?:ReactNode}){
  return <article className="conversation" aria-label="聊天详情">
    <ConversationHead d={d}/>
    <Thread d={d} key={d.chat.active.id}/>
    <Composer d={d} key={"compose-"+d.chat.active.id} divider={divider}/>
  </article>;
}

interface ShellProps extends DeskProps {
  children:ReactNode;
  style:CSSProperties;
  onContact?:(id:string)=>void;
}
export function Shell({d,children,style,onContact}:ShellProps){
  const wrap=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{if(wrap.current)wrap.current.inert=!!(d.surface||d.image)},[d.surface,d.image]);
  return <main className={"chat-view "+d.variant} data-page={d.page} data-fold={d.compact} data-details={d.side} style={style}>
    <div ref={wrap} className="desk">{children}</div>
    <Overlays d={d} onContact={onContact}/>
    {d.toast&&<output className="toast" aria-live="polite">{d.toast}</output>}
  </main>;
}
