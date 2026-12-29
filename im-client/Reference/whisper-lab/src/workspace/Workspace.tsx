import type { CSSProperties } from "react";
import type { Scheme } from "../ui";
import type { Variant } from "../chat/model";
import type { WorkspacePage } from "../routes";
import { useDesk } from "./useDesk";
import { Directory, FolioRail, RelayBar, Splitter } from "./Navigation";
import { RelayInspector } from "./RelayInspector";
import { Detail } from "./Overlays";
import { Shell, Conversation } from "./Panels";
import "../styles/workspace.css";
import "../styles/tide.css";
import "../styles/folio.css";
import "../styles/relay.css";
import "../styles/small.css";
import { TideDesktop } from "./tide/TideDesktop";

export function Workspace({variant,scheme,page}:{variant:Variant;scheme:Scheme;page:WorkspacePage}){
  const d=useDesk(variant,scheme,page);
  if(variant==="tide")return <TideDesktop d={d}/>;
  const tabs=variant==="relay";
  return <Shell d={d} style={{"--list-w":d.width+"px"} as CSSProperties}>
    {tabs&&<RelayBar d={d}/>}
    <div className="workspace">
      {tabs?<><Directory d={d}/>{!d.compact&&<Splitter d={d}/>}</>:<FolioRail d={d}/>}
      <Conversation d={d}/>
      {d.side&&<aside className="inspector">{tabs?<RelayInspector d={d}/>:<Detail d={d}/>}</aside>}
    </div>
  </Shell>;
}
