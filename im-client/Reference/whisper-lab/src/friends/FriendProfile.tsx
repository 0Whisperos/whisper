import { useEffect, useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { Avatar, Tool } from "../ui";
import { asset } from "../media";
import type { FriendState } from "./useFriends";

interface ProfileProps {
  friends: FriendState;
  onChat: (id: string) => void;
  onImage?: (url: string, id: string) => void;
}

export function FriendProfile({ friends, onChat, onImage }: ProfileProps) {
  const { active: person, activeRoom } = friends;
  const [copyMessage, setCopyMessage] = useState("");
  useEffect(() => {
    if (!copyMessage) return;
    const timer = window.setTimeout(() => setCopyMessage(""), 2200);
    return () => window.clearTimeout(timer);
  }, [copyMessage]);

  if (!person) return <p className="list-empty">当前没有好友</p>;
  const photos = activeRoom?.messages.flatMap(message => message.image ? [message.image] : []).slice(-3).reverse() ?? [];
  async function copy() {
    try {
      await navigator.clipboard.writeText(person.account);
      setCopyMessage("已复制");
    } catch {
      setCopyMessage("请选中账号手动复制");
    }
  }

  return <div className="fr-profile">
    <div className="fr-profile-head">
      <Avatar src={person.avatar} size={82} />
      <div>
        <h2>{person.name}</h2>
        <p>{person.about === "在线" && <i className="online" />}{person.about}</p>
      </div>
      <button className="fr-button action" disabled={!activeRoom} onClick={() => onChat(person.id)}>
        <MessageCircle size={17} />发消息
      </button>
    </div>
    <dl className="fr-info">
      <dt>备注</dt><dd>{person.note || "未设置"}</dd>
      <dt>账号</dt><dd className="fr-account">
        <span>{person.account || "未提供"}</span>
        {person.account && <Tool icon={copyMessage === "已复制" ? Check : Copy} size={14} label="复制账号" onClick={copy} />}
        <output>{copyMessage}</output>
      </dd>
      <dt>地区</dt><dd>{person.region}</dd>
      <dt>个性签名</dt><dd>{person.signature || "未填写"}</dd>
    </dl>
    {!!photos.length && onImage && <section className="fr-photos" aria-label="最近共享图片">
      <h3>最近共享图片</h3>
      <div>{photos.map((url, i) => <button key={i} aria-label={`查看共享图片 ${i + 1}`} onClick={() => onImage(url, person.id)}>
        <img src={asset(url)} alt="" />
      </button>)}</div>
    </section>}
  </div>;
}
