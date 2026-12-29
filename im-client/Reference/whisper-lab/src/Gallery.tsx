import { useState } from "react";
import { ArrowUpRight, ArrowRight, MessagesSquare, Gamepad2 } from "lucide-react";
import { Brand, Theme, initials, names, variants, type Scheme } from "./ui";
import { asset } from "./media";
import { HarborPreview } from "./login/HarborPreview";
import "./styles/gallery.css";

const notes = {
  tide: ["日常沟通","在像素海港看日落，和好友相约去拍灯塔。"],
  folio: ["专注阅读","沿着日期翻阅对话，给长文和照片留出空间。"],
  relay: ["并行会话","用标签切换会话，边看另一段聊天边写回复。"]
};
export function Gallery({scheme}:{scheme:Scheme}) {
  const [login,showLogin]=useState(true);
  return <main className="gallery">
    <div className="gallery-inner">
      <header><Brand/><Theme scheme={scheme}/></header>
      <div className="gallery-title">
        <h1>三种聊天方式</h1>
        <div className="preview-toggle">
          <button aria-pressed={login} onClick={()=>showLogin(true)}><Gamepad2 size={17}/>登录与游戏</button>
          <button aria-pressed={!login} onClick={()=>showLogin(false)}><MessagesSquare size={16}/>聊天</button>
        </div>
      </div>
      <section className="concepts">
        {variants.map((id,i)=><article key={id} className={"concept concept-"+id}>
          <a href={"#"+id+"/"+(login?"login":"chat")} className="shot" aria-label={"体验"+names[id]+(login?"登录":"聊天")}>
            {id==="tide"&&login?<HarborPreview theme={scheme.theme}/>:
              <img alt={names[id]+"界面预览"} src={asset("previews/"+id+"-"+(login?"login":"chat")+"-"+scheme.theme+".jpg")}/>}
          </a>
          <div className="concept-head"><span>0{i+1}</span><h2>{names[id]} <em>{initials(id)}</em></h2><small>{notes[id][0]}</small></div>
          <p>{notes[id][1]}</p>
          <div className="entry-links"><a href={"#"+id+"/chat"}>进入聊天 <ArrowRight size={16}/></a>
            <a href={"#"+id+"/login"}>体验登录 <ArrowUpRight size={15}/></a>
            {id==="tide"&&<a href="#tide/contacts">好友管理 <ArrowUpRight size={15}/></a>}
          </div>
        </article>)}
      </section>
      <footer><span>独立原型 · 仅使用本地模拟数据</span><span>通过四格图标返回此页</span></footer>
    </div>
  </main>
}
