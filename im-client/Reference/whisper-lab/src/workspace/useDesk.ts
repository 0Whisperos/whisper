import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useChat, type Message, type Room, type Variant } from "../chat/model";
import type { Scheme } from "../ui";
import type { WorkspacePage } from "../routes";

type Surface = "rooms"|"profile"|"details"|"find"|"jump"|"contacts"|"dates"|"forward"|"peek"|"switcher";
type Menu = {x:number;y:number} & ({room:Room}|{message:Message});
export function preview(message?: Message){
  if(!message)return "开始一段新对话";
  if(message.status==="recalled")return "消息已撤回";
  return message.text || (message.image?"[图片]":"");
}
export function useDesk(variant:Variant,scheme:Scheme,page:WorkspacePage){
  const chat=useChat(variant);
  const attachments=useRef(new Set<string>());
  useEffect(()=>{
    const live=new Set([...chat.rooms.flatMap(r=>r.messages.map(m=>m.image)),...Object.values(chat.drafts).map(d=>d.image)]
      .filter((url):url is string=>!!url&&url.startsWith("blob:")));
    attachments.current.forEach(url=>{if(!live.has(url))URL.revokeObjectURL(url)});
    attachments.current=live;
  },[chat.rooms,chat.drafts]);
  useEffect(()=>()=>attachments.current.forEach(url=>URL.revokeObjectURL(url)),[]);
  const [surface,setSurface]=useState<Surface|null>(null);
  const [menu,setMenu]=useState<Menu|null>(null);
  const [image,displayImage]=useState<string>();
  const [album,setAlbum]=useState<string>();
  const photoRoom=chat.rooms.find(room=>room.id===album)??chat.active;
  const opener=useRef<HTMLElement|null>(null);
  function setImage(url?:string,roomId?:string){
    if(!image&&url){
      setAlbum(roomId);
      opener.current=document.activeElement as HTMLElement;
      if(menu&&"message" in menu){
        const row=document.querySelector<HTMLElement>('[data-message-id="'+menu.message.id+'"]');
        opener.current=row?.querySelector("button.photo")??null;
      }
    }
    displayImage(url);
    if(!url)requestAnimationFrame(()=>{
      const destination=opener.current?.isConnected?opener.current:composeRef.current;
      destination?.focus({preventScroll:true});
    });
  }
  const [target,setTarget]=useState<Message>();
  const [peekId,setPeekId]=useState("");
  const [toast,setToast]=useState("");
  const [tabs,setTabs]=useState(["xia","walk","ran"]);
  const [compact,setCompact]=useState(false);
  const [listOnly,setListOnly]=useState(false);
  const [inspector,inspect]=useState(variant==="relay");
  const [wide,setWide]=useState(()=>window.innerWidth>=1080);
  const [destination,locate]=useState<{id:string,serial:number}>();
  const [width,resize]=useState(variant==="relay"?255:310);
  const toastTimer=useRef<number>(0);
  const composeRef=useRef<HTMLTextAreaElement>(null);
  const scrollEnd=useRef<()=>void>(()=>{});
  const origin=useRef<HTMLElement|null>(null);
  const serial=useRef(0);
  const side=inspector&&wide;
  const focusEditor=()=>requestAnimationFrame(()=>composeRef.current?.focus());
  function tell(text:string){
    window.clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current=window.setTimeout(()=>setToast(""),2100);
  }
  function show(next:Surface|null){
    if(!surface&&next) origin.current=document.activeElement as HTMLElement;
    setMenu(null);setSurface(next);
    if(!next&&surface) requestAnimationFrame(()=>origin.current?.focus({preventScroll:true}));
  }
  function pick(id:string,anchor?:string){
    setMenu(null);setSurface(null);
    setListOnly(false);
    chat.select(id);
    if(variant==="relay")setTabs(prev=>prev.includes(id)?prev:[...prev,id]);
    if(anchor)locate({id:anchor,serial:++serial.current});
    else locate(undefined);
  }
  function jump(id:string){
    setListOnly(false);setSurface(null);locate({id,serial:++serial.current});
  }
  function closeTab(id:string){
    if(tabs.length<=1)return;
    const other=tabs.filter(t=>t!==id);
    if(chat.active.id===id)pick(other[Math.max(0,tabs.indexOf(id)-1)]);
    setTabs(other);
  }
  function details(){
    if(wide)inspect(!inspector);else show("details");
  }
  function reply(message:Message){
    chat.edit({quoteId:message.id});setMenu(null);focusEditor();
  }
  function forward(message:Message){
    setTarget(message);show("forward");
  }
  function peek(room:Room){
    setPeekId(room.id);show("peek");
  }
  useLayoutEffect(()=>{
    setSurface(null);setMenu(null);displayImage(undefined);locate(undefined);
    inspect(variant==="relay");
    setToast("");
  },[page,variant]);
  useEffect(()=>{
    const update=()=>{
      setWide(window.innerWidth>=1080);
      if(window.innerWidth>=680)setListOnly(false);
    };
    window.addEventListener("resize",update);
    return ()=>{window.removeEventListener("resize",update);window.clearTimeout(toastTimer.current)};
  },[]);
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.isComposing||e.defaultPrevented)return;
      if(e.key==="Escape"){
        if(image)setImage(undefined);
        else if(menu)setMenu(null);
        else if(surface)show(null);
        else if(page!=="chat")return;
        else if(listOnly)setListOnly(false);
        else if(chat.draft.quoteId)chat.edit({quoteId:undefined});
        else if(side)inspect(false);
        else if(compact)setCompact(false);
        else focusEditor();
      }
      if(image||page!=="chat")return;
      if((e.ctrlKey||e.metaKey)&&["k","f"].includes(e.key.toLowerCase())){
        e.preventDefault();show(e.key.toLowerCase()==="k"?"jump":"find");
      }
      if(surface||menu)return;
      if(e.altKey&&["ArrowDown","ArrowUp"].includes(e.key)){
        e.preventDefault();
        const list=variant==="relay"?tabs:chat.rooms.map(r=>r.id);
        pick(list[(list.indexOf(chat.active.id)+(e.key==="ArrowUp"?-1:1)+list.length)%list.length]);
      }
    }
    const blur=()=>setMenu(null);
    window.addEventListener("keydown",key);
    window.addEventListener("blur",blur);
    return ()=>{window.removeEventListener("keydown",key);window.removeEventListener("blur",blur)};
  });
  return {variant,scheme,page,chat,surface,show,menu,setMenu,target,reply,forward,image,setImage,photoRoom,tabs,setTabs,closeTab,listOnly,setListOnly,
    compact,setCompact,side,details,wide,peekId,peek,tell,toast,pick,jump,destination,composeRef,focusEditor,scrollEnd,width,resize};
}
export type Desk = ReturnType<typeof useDesk>;
export type DeskProps = {d:Desk};
