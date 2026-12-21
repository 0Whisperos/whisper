import { useState } from "react";
import { ChevronDown, Inbox } from "lucide-react";
import { Avatar } from "../ui";
import type { Application } from "./people";
import type { FriendState } from "./useFriends";
import "./requests.css";

interface RequestProps {
  friends: FriendState;
  onSelect: (id: string) => void;
}

function RecordRow({ record, friends, onSelect }: RequestProps & { record: Application }) {
  const { person, verification, status, direction, time } = record;
  const incoming = direction === "incoming";
  const actionable = incoming && status === "pending";
  const label = status === "accepted" ? incoming ? "已同意" : "已通过" : status === "pending" ? "未处理" : "已拒绝";
  return <article className="fr-request" aria-label={person.name}>
    <Avatar src={person.avatar} size={43} />
    <div className="fr-request-info">
      <div><b>{person.name}</b><small>{person.account}</small></div>
      <p>{verification || "未填写验证信息"}</p>
      <time>{time}</time>
    </div>
    <div className="fr-response" aria-live="polite">
      {actionable ? <>
        <button className="fr-button" onClick={() => friends.respond(record, "rejected")}>拒绝</button>
        <button className="fr-button action" onClick={() => friends.respond(record, "accepted")}>同意</button>
      </> : <>
        <span>{label}</span>
        {status === "accepted" && <button className="fr-link" onClick={() => onSelect(person.id)}>查看资料</button>}
      </>}
    </div>
  </article>;
}

export function Applications({ friends, onSelect }: RequestProps) {
  const [unresolved, setUnresolved] = useState(false);
  const [length, setLength] = useState(3);
  const entries = friends.requests.filter(record => record.direction === friends.direction && (!unresolved || record.status === "pending"));
  const incoming = friends.direction === "incoming";
  return <div className="fr-requests">
    <div className="fr-tabs" role="group" aria-label="申请方向">
      <button aria-pressed={incoming} onClick={() => friends.setDirection("incoming")}>收到的申请</button>
      <button aria-pressed={!incoming} onClick={() => friends.setDirection("outgoing")}>发出的申请</button>
      <label><input type="checkbox" checked={unresolved} onChange={event => setUnresolved(event.target.checked)} />只看待处理</label>
    </div>
    <div className="fr-records" key={friends.direction}>
      {entries.slice(0, length).map(record => <RecordRow key={record.person.id} record={record} friends={friends} onSelect={onSelect} />)}
      {entries.length > length && <button className="fr-more fr-link" onClick={() => setLength(current => current + 3)}>
        加载更早记录<ChevronDown size={15} />
      </button>}
      {!entries.length && <p className="list-empty"><Inbox size={25} />{unresolved ? "没有待处理的申请" : incoming ? "暂无收到的好友申请" : "暂无发出的好友申请"}</p>}
    </div>
  </div>;
}
