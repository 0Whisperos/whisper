import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Check, CheckCheck, CircleAlert, Clock3, Ellipsis, Forward, Reply, RotateCcw, Waves } from "lucide-react";
import { Avatar, Tool } from "../ui";
import { asset } from "../media";
import { self as demoUser } from "../friends/people";
import { Courier } from "../login/Courier";
import type { Message } from "../chat/model";
import { tideStatus, tideTimeline, type TideTiming } from "../chat/tideTimeline";
import { preview, type DeskProps } from "./useDesk";

function minutes(time:string){
  const [hours,minutes]=time.split(":").map(Number);
  return hours*60+minutes;
}
function Stamp({message:m}:{message:Message}){
  const Icon=m.status==="read"?CheckCheck:m.status==="sent"?Check:m.status==="sending"?Clock3:null;
  return <span className="stamp"><time>{m.time}</time>{Icon&&<Icon size={14} aria-label={m.status==="read"?"已读":m.status==="sent"?"已发送":"发送中"}/>}</span>
}
function TideInfo({time,status}:{time?:string;status:ReturnType<typeof tideStatus>}){
  const receipt=status==="已读"||status==="已送达";
  return <>
    <span className="tide-info" aria-hidden="true">
      {time&&<time dateTime={time.slice(-8)}>{time}</time>}
      {status&&<span aria-label={status==="已发送"?status:undefined}>{status}</span>}
    </span>
    {receipt&&<span className="tide-receipt" role="img" aria-label={status}>
      {status==="已读"&&<Check size={11} aria-hidden="true"/>}
    </span>}
    {status==="发送中"&&<Clock3 className="tide-sending" role="img" aria-label={status} size={14}/>}
  </>
}
function DateLine({day,d}:DeskProps&{day:string}){
  return <div className="date-line" data-day={day}>
    {d.variant==="tide"&&<Waves size={14}/>}
    <button onClick={()=>d.show("dates")} title="按日期浏览">{day}</button>
  </div>
}
function MessageBlock({d,message:m,grouped,highlight,timing}:{message:Message;grouped:boolean;highlight:boolean;timing?:TideTiming}&DeskProps){
  const self=m.author==="me";
  const tide=d.variant==="tide";
  const who=self?demoUser.name:m.author;
  const src=self?demoUser.avatar:d.chat.rooms.find(r=>r.name===who)?.avatar??d.chat.active.avatar;
  const quote=m.quoteId?d.chat.active.messages.find(item=>item.id===m.quoteId):null;
  const failed=m.status==="failed";
  const pending=m.status==="sending";
  const recalled=m.status==="recalled";
  const status=tideStatus(m,!!d.chat.active.group);
  const separator=timing?timing.separator:m.day;
  const byline=!grouped&&(!tide||d.chat.active.group&&!self);
  const info=timing&&<TideInfo time={timing.preciseTime} status={status}/>;
  const action=(x:number,y:number)=>{if(!recalled)d.setMenu({x,y,message:m})};
  return <>
    {separator&&<DateLine d={d} day={separator}/>}
    <article data-message-id={m.id} aria-label={who+" "+m.time}
      className={"msg"+(self?" own":"")+(grouped?" grouped":"")+(highlight?" highlighted":"")+(m.id.startsWith("out-")?" fresh":"")}>
      {recalled?<div className="withdrawn">你撤回了一条消息</div>:<>
        <div className="byline-avatar">{!grouped&&<Avatar size={tide?32:d.variant==="folio"?38:30} src={src}/>}</div>
        <div className="msg-main" onContextMenu={e=>{e.preventDefault();action(e.clientX,e.clientY)}}
          role={tide?"group":undefined} tabIndex={tide?0:undefined}
          aria-label={tide?[who,timing?.preciseTime,status].filter(Boolean).join("，"):undefined}
          onKeyDown={e=>{
            if(!tide||e.target!==e.currentTarget)return;
            if(e.key==="ContextMenu"||(e.key==="F10"&&e.shiftKey)){
              e.preventDefault();
              const r=e.currentTarget.getBoundingClientRect();
              action(self?r.right:r.left,r.bottom);
            }
          }}>
          {byline?<div className="byline"><b>{who}</b>{info??<Stamp message={m}/>}</div>:info}
          <div className={"bubble"+(m.image&&!m.text&&!quote?" photo-only":"")}>
            {m.forwarded&&<small className="forwarded"><Forward size={12}/>转发的消息</small>}
            {quote&&<button className="quotation" onClick={()=>d.jump(quote.id)} title="定位被回复消息">
              <b>{quote.author==="me"?demoUser.name:quote.author}</b><span>{preview(quote)}</span>
            </button>}
            {m.image&&<button className="photo" aria-label="查看聊天图片" onClick={()=>d.setImage(m.image)}>
              <img src={asset(m.image)} alt="聊天图片" draggable={false}/>
            </button>}
            {m.text&&<span className="body-text">{m.text}</span>}
            {!tide&&grouped&&<Stamp message={m}/>}
          </div>
          {failed&&<button className="retry" onClick={()=>d.chat.retry(m.id)} aria-label="重试发送"><CircleAlert size={14}/>发送失败，重试</button>}
          {!pending&&<div className="msg-tools">
            {!failed&&<Tool icon={Reply} label="回复" size={15} onClick={()=>d.reply(m)}/>}
            <Tool label="更多消息操作" icon={Ellipsis} size={16} onClick={e=>{const rect=e.currentTarget.getBoundingClientRect();action(rect.left,rect.bottom+4)}}/>
          </div>}
        </div>
      </>}
    </article>
  </>
}
export function Thread({d}:DeskProps){
  const {active,positions}=d.chat;
  const timings=useMemo(()=>d.variant==="tide"?tideTimeline(active.messages):undefined,[d.variant,active.messages]);
  const view=useRef<HTMLDivElement>(null);
  const [previous,back]=useState<number>();
  const [highlight,mark]=useState("");
  const [away,move]=useState(false);
  const days=active.messages.filter(m=>m.day);
  const [date,setDate]=useState(days.at(-1)?.day);
  function updateIndex(el:HTMLDivElement){
    if(d.variant!=="folio")return;
    const limit=el.getBoundingClientRect().top+el.clientHeight*.45;
    const headings=Array.from(el.querySelectorAll<HTMLElement>("[data-day]"));
    const current=headings.filter(node=>node.getBoundingClientRect().top<limit).at(-1);
    setDate(el.scrollHeight-el.clientHeight-el.scrollTop<12?days.at(-1)?.day:current?.dataset.day??days[0]?.day);
  }
  const sticky=useRef(true);
  const end=()=>{const el=view.current;if(el){el.scrollTop=el.scrollHeight;sticky.current=true;move(false);back(undefined)}};
  useLayoutEffect(()=>{
    const el=view.current!;
    const y=positions.current[active.id];
    if(y==null||y<0)end();else {el.scrollTop=y;sticky.current=el.scrollHeight-y-el.clientHeight<12}
    updateIndex(el);
    const observer=new ResizeObserver(()=>{if(sticky.current)end()});
    observer.observe(el);observer.observe(el.firstElementChild!);
    d.scrollEnd.current=end;
    return ()=>{observer.disconnect();positions.current[active.id]=sticky.current?-1:el.scrollTop};
  },[]);
  useLayoutEffect(()=>{
    if(!d.destination)return;
    const el=view.current!;
    const row=Array.from(el.querySelectorAll<HTMLElement>("[data-message-id]")).find(item=>item.dataset.messageId===d.destination!.id);
    if(!row)return;
    back(y=>y??el.scrollTop);sticky.current=false;
    row.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    mark(d.destination.id);
    const timer=window.setTimeout(()=>mark(""),1800);
    return ()=>window.clearTimeout(timer);
  },[d.destination]);
  return <div className="reading">
    <div className="thread" ref={view} tabIndex={0} aria-label="消息记录" onScroll={e=>{
      const el=e.currentTarget, left=el.scrollHeight-el.scrollTop-el.clientHeight;
      sticky.current=left<12;move(left>120);updateIndex(el);if(d.menu)d.setMenu(null);
    }}>
      <div className="sheet">
        {active.messages.length===0&&<div className="start-chat"><div className={"welcome-dino log-"+d.variant}><Courier variant={d.variant}/></div><b>和{active.name}打个招呼</b><button onClick={()=>{d.chat.edit({text:"你好呀！"});d.focusEditor()}}>写下第一句话</button></div>}
        {active.messages.map((m,i)=>{
          const last=active.messages[i-1];
          return <MessageBlock key={m.id} d={d} message={m} highlight={m.id===highlight} timing={timings?.[i]}
            grouped={timings?.[i].grouped??(!!last&&!m.day&&last.author===m.author&&last.status!=="recalled"&&Math.abs(minutes(m.time)-minutes(last.time))<=5)}/>
        })}
      </div>
    </div>
    {d.variant==="folio"&&days.length>1&&!d.compact&&<nav className="page-index" aria-label="日期索引">
      {days.map(m=><button key={m.id} aria-current={date===m.day} onClick={()=>d.jump(m.id)}>{m.day}</button>)}
    </nav>}
    {(previous!==undefined||away)&&<div className="return-tools">
      {previous!==undefined&&<button onClick={()=>{view.current!.scrollTop=previous;back(undefined);mark("")}}><RotateCcw size={14}/>返回原位置</button>}
      {away&&<button onClick={end}><ArrowDown size={15}/>回到最新</button>}
    </div>}
  </div>
}
