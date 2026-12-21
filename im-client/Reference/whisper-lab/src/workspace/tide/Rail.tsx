import { ContactRound, LayoutGrid, MessageCircle, Moon, Settings, Sun } from "lucide-react";
import { Avatar } from "../../ui";
import { self } from "../../friends/people";
import type { DeskProps } from "../useDesk";

interface RailProps extends DeskProps {
  pending: number;
  expanded: boolean;
  onMessages: () => void;
  onContacts: () => void;
}

export function Rail({d,pending,expanded,onMessages,onContacts}:RailProps){
  const unread = d.chat.rooms.reduce((count,r)=>count+(r.muted ? 0 : r.unread),0);
  const dark=d.scheme.theme==="dark";
  const look = dark ? "切换浅色" : "切换深色";
  const items = [
    { name:"消息", icon:MessageCircle, current:d.page==="chat", action:onMessages, count:unread, label:"条未读消息" },
    { name:"好友", icon:ContactRound, current:d.page!=="chat", action:onContacts, count:pending, label:"个待处理申请" }
  ];
  return <nav aria-label="主导航" className="tide-rail" data-expanded={expanded}>
    <button className="rail-self" aria-label="账号与设置" title={self.name+" · 账号与设置"} onClick={()=>d.show("profile")}>
      <Avatar src={self.avatar} size={33}/><span>{self.name}</span>
    </button>
    {items.map(({name,icon:Icon,current,action,count,label})=>
      <button className="rail-destination" key={name} aria-label={name} title={name+(count?" · "+count+" "+label:"")}
        aria-description={count?count+" "+label:undefined}
        aria-current={current?"page":undefined} onClick={action}>
        <Icon size={22}/><span>{name}</span>
        {count>0&&<b aria-label={count+" "+label}>{count>99?"99+":count}</b>}
      </button>
    )}
    <div className="rail-tail">
      <button aria-label={look} title={look} onClick={()=>d.scheme.setMode(dark?"light":"dark")}>
        {dark?<Sun size={19}/>:<Moon size={19}/>}<span>{look}</span>
      </button>
      <button aria-label="设置" title="设置" onClick={()=>d.show("profile")}>
        <Settings size={20}/><span>设置</span>
      </button>
      <button aria-label="返回方案选择" title="返回方案选择" onClick={()=>location.hash="gallery"}>
        <LayoutGrid size={18}/><span>方案选择</span>
      </button>
    </div>
  </nav>;
}
