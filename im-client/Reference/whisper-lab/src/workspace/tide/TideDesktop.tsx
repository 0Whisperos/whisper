import { useLayoutEffect, useState } from "react";
import { Friends, useFriends } from "../../friends/Friends";
import { openTide } from "../../routes";
import { Directory } from "../Navigation";
import { Detail } from "../Overlays";
import { Shell, Conversation } from "../Panels";
import type { DeskProps } from "../useDesk";
import { useTideLayout } from "./Layout";
import { Rail } from "./Rail";
import "./desktop.css";

export function TideDesktop({d}:DeskProps) {
  const messages = d.page==="chat";
  const layout = useTideLayout(messages && d.side);
  const friends = useFriends(d.chat.rooms, d.chat.addRoom);
  const [detail, showDetail] = useState(d.page==="requests");
  const [fromFriend, setFromFriend] = useState(false);
  const listOnly = layout.narrow && d.listOnly;
  useLayoutEffect(()=>{
    if(d.page==="requests")showDetail(true);
  },[d.page]);
  useLayoutEffect(()=>{
    if(messages && fromFriend){
      setFromFriend(false);
      d.focusEditor();
    }
  },[messages,fromFriend]);

  function contact(id:string) {
    friends.openContact(id);
    showDetail(true);
    openTide("contacts");
  }
  function write(id:string) {
    d.pick(id);
    setFromFriend(true);
    openTide("chat");
  }
  function goToContacts() {
    showDetail(false);
    openTide("contacts");
  }
  function goToChats() {
    if(layout.narrow)d.setListOnly(true);
    else if(messages)d.setCompact(false);
    openTide("chat");
  }
  return <Shell d={d} style={layout.style} onContact={contact}>
    <div className="workspace tide-workspace">
      <Rail d={d} expanded={layout.expanded} pending={friends.pendingCount}
        onMessages={goToChats} onContacts={goToContacts}/>
      {!layout.narrow&&layout.divider("rail")}
      <div className="tide-chats" hidden={!messages} data-list-only={listOnly}>
        <Directory d={d} revealActive={messages && fromFriend}/>
        {!d.compact&&!layout.narrow&&layout.divider("list")}
        {messages&&!listOnly&&<Conversation d={d} divider={!layout.narrow&&layout.divider("editor")}/>}
        {messages&&d.side&&<aside className="inspector"><Detail d={d} onContact={contact}/></aside>}
      </div>
      {!messages&&<div className="tide-friends">
        <Friends friends={friends} narrow={layout.narrow} requests={d.page==="requests"}
          divider={!layout.narrow&&layout.divider("list")} onImage={d.setImage}
          onRequests={show=>openTide(show?"requests":"contacts")} onChat={write}
          showDetail={!layout.narrow||detail} onDetail={showDetail}/>
      </div>}
    </div>
  </Shell>;
}
