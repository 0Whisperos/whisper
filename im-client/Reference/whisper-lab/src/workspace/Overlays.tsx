import { useEffect, useRef, useState } from "react";
import { ArrowRight, Bell, BellOff, ChevronRight, Clock3, CornerUpRight, LogOut, Pin, PinOff, Search, UserRound, X } from "lucide-react";
import { Avatar, Theme, Tool, names } from "../ui";
import { asset } from "../media";
import { self } from "../friends/people";
import { Directory, RoomRow } from "./Navigation";
import { ImageViewer, Context } from "./Transient";
import { preview, type DeskProps } from "./useDesk";
import "../styles/overlays.css";

const titles={rooms:"会话",profile:"账号与外观",details:"会话详情",find:"搜索聊天记录",jump:"快速查找",contacts:"发起聊天",dates:"按日期浏览",forward:"转发给",peek:"预览会话",switcher:"切换方案"};
type WithContact = DeskProps & { onContact?: (id:string)=>void };
export function Detail({d,onContact}:WithContact){
  const r=d.chat.active;
  const photoLog=r.messages.filter(m=>m.image).reverse();
  const quotes=r.messages.filter(m=>m.quoteId).reverse();
  return <div className="details">
    <div className="panel-title"><h3>会话详情</h3><Tool icon={X} label="关闭详情" onClick={()=>d.surface?d.show(null):d.details()}/></div>
    <div className="peer"><Avatar src={r.avatar} size={60}/><b>{r.name}</b><small>{r.about}</small></div>
    <div className="pref-group">
      {onContact&&!r.group&&<button onClick={()=>onContact(r.id)}><UserRound/>查看好友资料<ChevronRight/></button>}
      <button onClick={()=>d.chat.pin(r.id)}>{r.pinned?<PinOff/>:<Pin/>}置顶聊天<i className="switch" data-on={r.pinned}/></button>
      <button onClick={()=>d.chat.mute(r.id)}>{r.muted?<BellOff/>:<Bell/>}消息免打扰<i className="switch" data-on={r.muted}/></button>
      <button onClick={()=>d.show("find")}><Search/>查找聊天记录<ChevronRight/></button>
    </div>
    <div className="shared-log">
      <h4>共享图片 <span>{photoLog.length}</span></h4>
      {!photoLog.length&&<p>还没有分享过图片</p>}
      <div className={"media-log"+(photoLog.length===1?" single":"")}>
        {photoLog.map(m=><button key={m.id} title="查看图片" onClick={()=>d.setImage(m.image)}><img src={asset(m.image)} alt="共享图片"/></button>)}
      </div>
      {quotes.length>0&&<><h4>最近引用</h4>{quotes.slice(0,4).map(m=><button className="ref-row" key={m.id} onClick={()=>d.jump(m.id)}><CornerUpRight size={14}/><span>{m.text||"[图片]"}</span></button>)}</>}
    </div>
  </div>
}
function Profile({d}:DeskProps){
  return <div className="profile">
    <div className="peer"><Avatar src={self.avatar} size={65}/><b>{self.name}</b><small>{self.account} · 演示账号</small></div>
    <div className="pref-group">
      <div><span>外观</span><Theme scheme={d.scheme}/></div>
      <button onClick={()=>{location.hash="gallery"}}>返回方案选择 <span>{names[d.variant]}</span><ChevronRight/></button>
      <button className="danger" onClick={()=>{location.hash=d.variant+"/login"}}><LogOut/>退出演示账号</button>
    </div>
  </div>
}
function SearchPanel({d}:DeskProps){
  const [query,change]=useState("");
  const {rooms,active}=d.chat;
  const word=query.trim().toLowerCase();
  const jump=d.surface==="jump", find=d.surface==="find",forward=d.surface==="forward";
  const matches=rooms.filter(r=>r.name.toLowerCase().includes(word)&&(!forward||r.id!==active.id));
  const rows=(find?[active]:jump&&word?rooms:[]).flatMap(r=>r.messages.filter(m=>m.status!=="recalled"&&
    (preview(m)+" "+(m.author==="me"?"陈屿":m.author)).toLowerCase().includes(word)).reverse().map(m=>({r,m})));
  function choose(id:string){
    if(forward&&d.target){
      d.chat.forward(d.target.id,id);d.tell("已转发给"+rooms.find(r=>r.id===id)?.name);d.show(null);
    }else d.pick(id);
  }
  function first(){
    if(!find&&matches.length)choose(matches[0].id);
    else if(rows[0])d.pick(rows[0].r.id,rows[0].m.id);
  }
  return <>
    {forward&&<div className="send-preview">转发内容　{preview(d.target)}</div>}
    <label className="searchbar modal-search"><Search size={17}/>
      <input type="search" aria-label="输入关键词" autoFocus value={query} placeholder={find?"在"+active.name+"的聊天记录中搜索":jump?"查找联系人或消息":"搜索联系人"}
        onChange={e=>change(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.nativeEvent.isComposing)first();
          if(e.key==="ArrowDown"){e.preventDefault();e.currentTarget.closest(".dialog")?.querySelector<HTMLButtonElement>(".result-list button")?.focus()}}}/>
    </label>
    <div className="result-list">
      {!find&&matches.length>0&&<h4>{jump&&!word?"最近会话":"联系人与群聊"}</h4>}
      {!find&&matches.map(r=><div className="result-person" key={r.id}>
        <RoomRow d={d} room={r} detail onPick={()=>choose(r.id)}/>
        {jump&&r.id!==active.id&&<button className="preview-btn" onClick={()=>d.peek(r)}>预览</button>}
      </div>)}
      {rows.length>0&&<h4>{!word?"最近消息":"匹配的消息"}</h4>}
      {rows.map(({r,m})=><button key={r.id+m.id} className="result" onClick={()=>d.pick(r.id,m.id)}>
        <span><b>{r.name}</b><time>{m.time}</time></span>
        <span>{m.author==="me"?"陈屿":m.author}　{preview(m)}</span>
      </button>)}
      {!rows.length&&(find||!matches.length)&&<p className="nothing">没有找到匹配的结果</p>}
    </div>
  </>
}
function ExtraPanel({d}:DeskProps){
  if(d.surface==="profile")return <Profile d={d}/>;
  if(d.surface==="dates")return <div className="result-list dates">
    {d.chat.active.messages.filter(m=>m.day).reverse().map(m=><button key={m.id} onClick={()=>d.jump(m.id)}><Clock3 size={16}/><b>{m.day}</b><span>{preview(m)}</span><ChevronRight size={15}/></button>)}
    {!d.chat.active.messages.length&&<p className="nothing">还没有聊天记录</p>}
  </div>;
  if(d.surface==="peek"){
    const room=d.chat.rooms.find(r=>r.id===d.peekId)!;
    return <div className="peek">
      <RoomRow d={d} room={room} detail/>
      <div className="result-list">{room.messages.slice(-6).map(m=><div className="peek-row" key={m.id}><b>{m.author==="me"?"陈屿":m.author}</b>
        {m.image&&<img src={asset(m.image)} alt="消息图片"/>}{m.text||(!m.image&&preview(m))}</div>)}</div>
      <button className="primary" onClick={()=>d.pick(room.id)}>进入会话 <ArrowRight size={15}/></button></div>
  }
  return <SearchPanel d={d}/>;
}
export function Overlays({d,onContact}:WithContact){
  const panel=useRef<HTMLElement>(null);
  const drawer=d.surface==="rooms"||d.surface==="details";
  useEffect(()=>{
    const el=panel.current;
    if(el&&!el.contains(document.activeElement))el.focus();
  },[d.surface]);
  return <>
    {d.surface&&<div className={"veil "+(drawer?"slide "+d.surface:"")} onMouseDown={e=>{if(e.target===e.currentTarget)d.show(null)}}>
      <section role="dialog" key={d.surface} tabIndex={-1} className="dialog" aria-modal="true" aria-label={titles[d.surface]} ref={panel}
        onKeyDown={e=>{
          const keys=Array.from(e.currentTarget.querySelectorAll<HTMLElement>("input,button:not([disabled])")).filter(item=>item.getClientRects().length);
          const current=keys.indexOf(document.activeElement as HTMLElement);
          if(e.key==="Tab"&&keys.length&&((e.shiftKey&&current<=0)||(!e.shiftKey&&current===keys.length-1))){e.preventDefault();keys[e.shiftKey?keys.length-1:0].focus()}
          if(e.target instanceof HTMLButtonElement&&["ArrowDown","ArrowUp"].includes(e.key)&&keys.length){
            e.preventDefault();keys[(current+(e.key==="ArrowDown"?1:-1)+keys.length)%keys.length].focus();
          }
        }}>
        {d.surface==="rooms"?<Directory drawer d={d}/>:d.surface==="details"?<Detail d={d} onContact={onContact}/>:<>
          <div className="panel-title"><h3>{titles[d.surface]}</h3><Tool label="关闭" icon={X} onClick={()=>d.show(null)}/></div>
          <ExtraPanel d={d}/>
        </>}
      </section>
    </div>}
    {d.menu&&<Context d={d}/>}
    {d.image&&<ImageViewer d={d}/>}
  </>
}
