import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import "./styles/base.css";
import { GalleryLink, Theme, names, type Mode } from "./ui";
import { pageNames, readRoute } from "./routes";
import { Login } from "./login/Login";
import { Gallery } from "./Gallery";
import { Workspace } from "./workspace/Workspace";
import type { Variant } from "./chat/model";

function getMode():Mode {
  try {
    const setting = new URLSearchParams(location.search).get("theme") || localStorage.getItem("whisper.lab.appearance");
    if (setting === "light" || setting === "dark") return setting;
  } catch { /* Browsers may restrict storage for offline documents. */ }
  return "system";
}
function App(){
  const [{variant,page},route]=useState(()=>readRoute(location.hash));
  const [mode,setMode]=useState<Mode>(getMode);
  const [system,setSystem]=useState(()=>matchMedia("(prefers-color-scheme: dark)").matches);
  const theme=mode==="system"?(system?"dark":"light"):mode;
  const scheme={theme,mode,setMode} as const;
  useEffect(()=>{
    const mq=matchMedia("(prefers-color-scheme: dark)");
    const change=()=>setSystem(mq.matches);
    const update=()=>route(readRoute(location.hash));
    mq.addEventListener("change",change);
    window.addEventListener("hashchange",update);
    return ()=>{mq.removeEventListener("change",change);window.removeEventListener("hashchange",update)};
  },[]);
  useEffect(()=>{
    document.documentElement.style.colorScheme=theme;
    document.title=variant?"Whisper · "+names[variant]+" · "+pageNames[page]:"Whisper · 设计实验室";
    try{localStorage.setItem("whisper.lab.appearance",mode)}catch{ /* Cosmetic preference only. */ }
  },[mode,theme,variant,page]);
  const enter=(v:Variant)=>{location.hash=v+"/chat"};
  return <div className="lab" data-variant={variant??"gallery"} data-theme={theme}>
    {!variant?<Gallery scheme={scheme}/>:page==="login"?<Login key={variant} variant={variant} theme={theme} onLogin={()=>enter(variant)}
      controls={<div className="login-controls"><Theme scheme={scheme}/><GalleryLink/></div>}/>
      :<Workspace key={variant} variant={variant} scheme={scheme} page={page}/>}
  </div>
}
createRoot(document.getElementById("root")!).render(<App/>);
