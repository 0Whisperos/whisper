import { useState } from "react";
import { ArrowRightLeft, ChevronDown, X } from "lucide-react";
import { Avatar, Tool } from "../ui";
import { asset } from "../media";
import { Detail } from "./Overlays";
import { preview, type DeskProps } from "./useDesk";
import "../styles/inspector.css";

// The second conversation is read-only. Enter always sends to the main thread.
export function RelayInspector({d}:DeskProps){
  const [compare,change]=useState(false);
  const [reference,choose]=useState("walk");
  const choices=d.chat.rooms.filter(r=>r.id!==d.chat.active.id);
  const room=choices.find(r=>r.id===reference)??choices[0];
  return <div className="relay-inspector">
    <div className="inspect-tabs">
      <button aria-pressed={!compare} onClick={()=>change(false)}>会话资料</button>
      <button aria-pressed={compare} onClick={()=>change(true)}>对照阅读</button>
      <Tool icon={X} size={16} label="关闭侧栏" onClick={d.details}/>
    </div>
    {!compare?<Detail d={d}/>:<div className="comparison">
      <label>
        <Avatar src={room.avatar} size={24}/><b>{room.name}</b><ChevronDown size={15}/>
        <select aria-label="选择对照会话" value={room.id} onChange={e=>choose(e.target.value)}>
          {choices.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>
      <div className="side-thread" key={room.id}>
        {room.messages.slice().reverse().map(m=><div key={m.id}>
          <div className="side-who"><strong>{m.author==="me"?"陈屿":m.author}</strong><time>{m.time}</time></div>
          {m.image&&<img src={asset(m.image)} alt="对照消息图片"/>}
          {(m.text||!m.image)&&<p>{preview(m)}</p>}
        </div>)}
        {!room.messages.length&&<p className="nothing">暂时没有聊天记录</p>}
      </div>
      <button className="swap" onClick={()=>{choose(d.chat.active.id);d.pick(room.id)}}><ArrowRightLeft size={15}/>交换主次会话</button>
    </div>}
  </div>
}
