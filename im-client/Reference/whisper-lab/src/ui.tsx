import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ArrowLeft, LayoutGrid, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import type { Variant } from "./chat/model";
import { asset } from "./media";

export type Mode = "system" | "light" | "dark";
export type Scheme = {mode: Mode; theme: "light"|"dark"; setMode: (mode: Mode) => void};
export const variants: Variant[] = ["tide","folio","relay"];
export const names = { tide: "潮汐", folio: "页间", relay: "接力" };

export function Mark() {
  return <svg className="mark" width="1.42em" height="1.25em" viewBox="0 0 40 36" fill="none" aria-hidden="true">
    <path fill="currentColor" d="M2.2 12C3.9 5.3 10.5 1.5 19 1.5c10.8 0 18.8 6.1 18.8 15.2 0 9.1-7.5 15.4-17.5 15.4-2.9 0-5.5-.4-7.6-1.2L5 34.7l1.3-8.8C2 21.7 1 16.7 2.2 12Z"/>
    <path d="m9.2 14.9 3.8 6.6c.6 1 1.4 1.1 2.1 0l4.3-8 4.2 8c.6 1.1 1.5 1.1 2.1.1l4.7-9.5" stroke="var(--logo-cut,var(--panel))" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}
export function Brand() {return <span className="brand"><Mark/>Whisper</span>}

type ToolProps = ButtonHTMLAttributes<HTMLButtonElement> & {icon: LucideIcon, label:string, size?:number};
export const Tool = forwardRef<HTMLButtonElement,ToolProps>(({icon:Icon,label,size=18,className="",...props},ref)=>
  <button ref={ref} type="button" className={"tool "+className} aria-label={label} title={label} {...props}><Icon size={size}/></button>
);
export function Theme({scheme, compact=false}:{scheme:Scheme;compact?:boolean}) {
  const options = [["light","浅色",Sun],["dark","深色",Moon],["system","跟随系统",Monitor]] as const;
  if(compact) return <Tool icon={scheme.theme==="dark"?Sun:Moon} label={scheme.theme==="dark"?"切换浅色":"切换深色"} onClick={()=>scheme.setMode(scheme.theme==="dark"?"light":"dark")}/>;
  return <div className="themes" role="group" aria-label="外观">
    {options.map(([key,label,Icon])=><Tool key={key} label={label} icon={Icon} size={16} aria-pressed={scheme.mode===key} onClick={()=>scheme.setMode(key)}/>)}
  </div>
}
export function GalleryLink({back=false}:{back?:boolean}) {
  return <Tool icon={back?ArrowLeft:LayoutGrid} label="返回方案选择" onClick={()=>location.hash="gallery"}/>;
}
export function Avatar({src,size=38,children}:{src:string,size?:number,children?:ReactNode}) {
  return <span className="avatar" style={{width:size,height:size}}><img alt="" draggable={false} src={asset(src)}/>{children}</span>
}
export function initials(v:Variant) {return v[0].toUpperCase()+v.slice(1)}
