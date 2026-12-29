import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CornerUpLeft, Feather, ImagePlus, Paperclip, Send, SendHorizontal, Smile, X } from "lucide-react";
import { Tool } from "../ui";
import { preview, type DeskProps } from "./useDesk";

const emojis=Array.from("😄😂🥹😍😎🥰😅🤔🙃😴😮🥲🤣🥳😌🥺🤗🫡🤭😋😇👍👏🙏👌✌🤝🙌💪🫶🐈🦖🐕🐳🌙☀🌿🌸🍀🌊☕🍵🍉🍕🍰🍻🎵📷💡✨🎉🔥💙🧡❤💌");
export function Composer({d,divider}:DeskProps&{divider?:ReactNode}){
  const {draft,edit,active}=d.chat;
  const [picker,open]=useState(false);
  const file=useRef<HTMLInputElement>(null);
  const ref=d.composeRef;
  const quote=active.messages.find(m=>m.id===draft.quoteId);
  const tide=d.variant==="tide", folio=d.variant==="folio";
  const ready=!!(draft.text.trim()||draft.image);
  useLayoutEffect(()=>{
    const area=ref.current!;
    // A user-resized minimum is a layout preference, not the height of the draft.
    area.style.minHeight="0";
    area.style.height="0";
    area.style.height=Math.min(118,area.scrollHeight)+"px";
    area.style.removeProperty("min-height");
  },[draft.text]);
  function send(){
    if(!d.chat.send())return;
    open(false);d.focusEditor();requestAnimationFrame(d.scrollEnd.current);
  }
  function key(e:KeyboardEvent<HTMLTextAreaElement>){
    if(e.nativeEvent.isComposing||e.keyCode===229)return;
    if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send()}
  }
  function insert(text:string){
    const el=ref.current!,a=el.selectionStart,b=el.selectionEnd;
    edit({text:draft.text.slice(0,a)+text+draft.text.slice(b)});
    open(false);requestAnimationFrame(()=>{el.focus();el.setSelectionRange(a+text.length,a+text.length)});
  }
  function attach(f?:File){
    if(!f)return;
    if(!["image/png","image/jpeg","image/webp"].includes(f.type)||f.size>50*1024*1024){d.tell("请选择 50 MB 以内的 JPG、PNG 或 WebP 图片");return}
    const url=URL.createObjectURL(f);
    const img=new Image();
    img.onload=()=>{if(ref.current?.dataset.room===active.id){
      edit({image:url});d.focusEditor();
    }else URL.revokeObjectURL(url)};
    img.onerror=()=>{URL.revokeObjectURL(url);d.tell("图片无法读取，请重试")};img.src=url;
  }
  return <footer className="composer" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();attach(e.dataTransfer.files[0])}}>
    {divider}
    <div className="write">
      {quote&&<div className="replying"><CornerUpLeft size={16}/><b>回复{quote.author==="me"?"陈屿":quote.author}</b>
        <span>{preview(quote)}</span><Tool icon={X} label="取消回复" size={15} onClick={()=>edit({quoteId:undefined})}/></div>}
      {draft.image&&<div className="attached"><img src={draft.image} alt="待发送的图片"/><Tool icon={X} label="移除图片" size={14} onClick={()=>edit({image:undefined})}/></div>}
      <div className="input-row">
        <input hidden type="file" accept="image/png,image/jpeg,image/webp" ref={file} onChange={e=>{attach(e.target.files?.[0]);e.target.value=""}}/>
        <Tool className="attach-btn" icon={tide?Paperclip:ImagePlus} label="发送图片" size={20} onClick={()=>file.current?.click()}/>
        <textarea ref={ref} data-room={active.id} rows={1} aria-label="输入消息"
          value={draft.text} onChange={e=>edit({text:e.target.value})} onKeyDown={key}
          placeholder={folio?"写给"+active.name+"…":tide?"输入消息…":"发给 "+active.name+" 的消息"}
          onPaste={e=>{const f=e.clipboardData.files[0];if(f){e.preventDefault();attach(f)}}}/>
        <Tool className="emoji-btn" icon={Smile} label="表情" size={20} onClick={()=>open(!picker)} aria-expanded={picker}/>
        <button className="send" title="发送 (Enter)" aria-label="发送消息" disabled={!ready} onClick={send}>
          {tide?<Send size={18}/>:folio?<><Feather size={16}/>发送</>:<><span>发送</span><SendHorizontal size={15}/></>}
        </button>
      </div>
      {picker&&<>
        <div className="dismiss-picker" onClick={()=>open(false)}/>
        <div className="emoji-pop" role="dialog" aria-label="选择表情" onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();open(false);d.focusEditor()}}}>
          {emojis.map((emoji,i)=><button autoFocus={i===0} key={emoji} onClick={()=>insert(emoji)}>{emoji}</button>)}
        </div>
      </>}
    </div>
  </footer>
}
