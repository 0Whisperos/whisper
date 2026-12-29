import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Bell, BellOff, Copy, Eye, Forward, Mail, Maximize, Minus, Pin, PinOff, Plus, Reply, RotateCw, Undo2, X } from "lucide-react";
import { Tool } from "../ui";
import { asset } from "../media";
import { type DeskProps } from "./useDesk";

export function Context({d}:DeskProps){
  const m=d.menu!;
  const pop=useRef<HTMLDivElement>(null);
  const close=()=>d.setMenu(null);
  useLayoutEffect(()=>{
    const el=pop.current!;
    el.style.left=Math.max(6,Math.min(m.x,window.innerWidth-el.offsetWidth-8))+"px";
    el.style.top=Math.max(6,Math.min(m.y,window.innerHeight-el.offsetHeight-8))+"px";
    el.querySelector("button")?.focus({preventScroll:true});
    window.addEventListener("resize",close);
    return ()=>window.removeEventListener("resize",close);
  },[]);
  async function copy(text:string){
    try{await navigator.clipboard.writeText(text);d.tell("已复制")}catch{d.tell("无法访问剪贴板，请选择文本手动复制")}
  }
  const room="room" in m?m.room:null;
  const msg="message" in m?m.message:null;
  return <div className="context-cover" onMouseDown={e=>{if(e.currentTarget===e.target)close()}} onContextMenu={e=>{e.preventDefault();close()}}>
    <div className="context-menu" ref={pop} role="menu" onClick={close}
      onKeyDown={e=>{
        const items=Array.from(e.currentTarget.querySelectorAll("button"));
        if(["ArrowDown","ArrowUp","Tab"].includes(e.key)){
          e.preventDefault();
          const i=items.indexOf(document.activeElement as HTMLButtonElement);
          items[(i+(e.key==="ArrowUp"||e.shiftKey?-1:1)+items.length)%items.length].focus();
        }
      }}>
      {room&&<>
        <button onClick={()=>d.chat.pin(room.id)}>{room.pinned?<PinOff/>:<Pin/>}{room.pinned?"取消置顶":"置顶聊天"}</button>
        <button onClick={()=>d.chat.mute(room.id)}>{room.muted?<Bell/>:<BellOff/>}{room.muted?"开启提醒":"消息免打扰"}</button>
        <button onClick={()=>room.unread?d.pick(room.id):d.chat.unread(room.id)}><Mail/>{room.unread?"打开并阅读":"标为未读"}</button>
        <button onClick={()=>d.peek(room)}><Eye/>预览会话</button>
      </>}
      {msg&&<>
        {msg.text&&<button onClick={()=>void copy(msg.text)}><Copy/>复制文字</button>}
        {msg.image&&<button onClick={()=>d.setImage(msg.image)}><Eye/>查看图片</button>}
        {msg.status!=="failed"&&msg.status!=="sending"&&<>
          <button onClick={()=>d.reply(msg)}><Reply/>回复</button>
          <button onClick={()=>d.forward(msg)}><Forward/>转发</button>
          {msg.author==="me"&&<button className="danger" onClick={()=>d.chat.recall(msg.id)}><Undo2/>撤回</button>}
        </>}
      </>}
    </div>
  </div>
}
export function ImageViewer({d}:DeskProps){
  const list=d.photoRoom.messages.flatMap(m=>m.image?[m.image]:[]);
  const i=list.indexOf(d.image!);
  const [angle,turn]=useState(0);
  const [scale,zoom]=useState(1);
  const [xy,move]=useState([0,0]);
  const delta=useRef([0,0]);
  function reset(){zoom(1);move([0,0]);turn(0)}
  function resize(inc:number){
    zoom(s=>Math.min(5,Math.max(.25,s+inc)));
    if(scale+inc<=1)move([0,0]);
  }
  function next(step:number){if(list[i+step]){reset();d.setImage(list[i+step])}}
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.key==="ArrowLeft"||e.key==="ArrowRight")next(e.key==="ArrowLeft"?-1:1);
      if(e.key==="+"||e.key==="="||e.key==="-")resize(e.key==="-"?-.25:.25);
    }
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  });
  return <section className="viewer" aria-modal="true" role="dialog" aria-label="图片查看器">
    <Tool icon={X} className="view-close" autoFocus label="关闭图片" onClick={()=>d.setImage(undefined)}/>
    <div className="image-stage" onClick={e=>{if(e.target===e.currentTarget)d.setImage(undefined)}} onWheel={e=>resize(e.deltaY<0?.25:-.25)}>
      <img src={asset(d.image)} alt="查看原图" style={{transform:"translate("+xy[0]+"px,"+xy[1]+"px) rotate("+angle+"deg) scale("+scale+")"}}
        onDoubleClick={()=>scale>1?reset():zoom(2)} draggable={false} onPointerDown={e=>{delta.current=[e.clientX-xy[0],e.clientY-xy[1]];e.currentTarget.setPointerCapture(e.pointerId)}}
        onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))move([e.clientX-delta.current[0],e.clientY-delta.current[1]])}}/>
    </div>
    <div className="viewer-tools">
      {list.length>1&&<><Tool icon={ArrowLeft} label="上一张" disabled={!i} onClick={()=>next(-1)}/><span>{i+1} / {list.length}</span>
      <Tool icon={ArrowRight} label="下一张" disabled={i===list.length-1} onClick={()=>next(1)}/></>}
      <Tool icon={Minus} label="缩小" onClick={()=>resize(-.25)}/><span>{Math.round(scale*100)}%</span>
      <Tool icon={Plus} label="放大" onClick={()=>resize(.25)}/>
      <Tool icon={RotateCw} label="旋转" onClick={()=>turn(angle+90)}/><Tool icon={Maximize} label="适应窗口" onClick={reset}/>
    </div>
  </section>
}
