import { useState } from "react";
import { ChevronDown, Inbox } from "lucide-react";

import type { FriendRequestDirection, FriendRequestDto } from "../../types";
import { respondToFriendRequest } from "../../friendRequestsApi";
import type { ContactsPanelProps } from "../ContactsPanel";
import { PeerAvatar } from "../PeerAvatar";
import "./applications.css";

interface ApplicationProps extends Pick<ContactsPanelProps, "contacts" | "friendRequests" | "onRefreshFriends" | "apiBaseUrl" | "accessToken"> {
  direction: FriendRequestDirection;
  setDirection: (direction: FriendRequestDirection) => void;
  onChoose: (id: string) => void;
}

function RequestRow({ request, direction, contactId, onChoose, busy, onRespond }: {
  request: FriendRequestDto;
  direction: FriendRequestDirection;
  contactId?: string;
  onChoose: (id: string) => void;
  busy: boolean;
  onRespond: (action: "accept" | "reject") => void;
}) {
  const incoming = direction === "incoming";
  const person = incoming ? request.sender : request.recipient;
  const label = request.status === "accepted" ? (incoming ? "已同意" : "已通过")
    : request.status === "pending" ? "未处理" : "已拒绝";
  const name = person.nickname.trim() || person.account;
  const date = new Date(request.createdAt);
  return <article className="fr-request" aria-label={name}>
    <PeerAvatar profile={person} />
    <div className="fr-request-info">
      <div><b>{name}</b><small>{person.account}</small></div>
      <p aria-label={incoming ? "验证信息" : "我发送的验证信息"}>{request.verificationMessage || "未填写验证信息"}</p>
      {Number.isFinite(date.getTime()) && <time dateTime={request.createdAt}>
        {date.toLocaleString("zh-CN", { year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
      </time>}
    </div>
    <div className="fr-response" aria-live="polite">
      {incoming && request.status === "pending" ? <>
        <button className="fr-button" disabled={busy} onClick={() => onRespond("reject")}>拒绝</button>
        <button className="fr-button action" disabled={busy} onClick={() => onRespond("accept")}>同意</button>
      </> : <>
        <span>{label}</span>
        {request.status === "accepted" && contactId && <button className="fr-link" onClick={() => onChoose(contactId)}>查看资料</button>}
      </>}
    </div>
  </article>;
}

export function FriendApplications({ direction, setDirection, friendRequests: requests, apiBaseUrl, accessToken,
  onRefreshFriends, contacts, onChoose }: ApplicationProps) {
  const [pendingOnly, setPendingOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const incoming = direction === "incoming";
  const list = requests[direction];
  const entries = pendingOnly ? list.filter(request => request.status === "pending") : list;
  const more = incoming ? requests.incomingHasMore : requests.outgoingHasMore;
  const olderPending = incoming && more ? requests.pendingCount - list.filter(item => item.status === "pending").length : 0;
  const contactIds = new Map(contacts.map(contact => [contact.userId, contact.id]));

  async function respond(requestId: string, action: "accept" | "reject") {
    if (busy) return;
    setBusy(true);
    setActionError("");
    try {
      await respondToFriendRequest(apiBaseUrl, accessToken, requestId, action);
      await Promise.all([requests.refresh(), onRefreshFriends()]);
    } catch {
      setActionError("处理申请失败，请稍后重试");
    } finally {
      setBusy(false);
    }
  }

  return <div className="fr-requests">
    <div className="fr-tabs" role="group" aria-label="申请方向">
      <button aria-pressed={incoming} onClick={() => setDirection("incoming")}>收到的申请</button>
      <button aria-pressed={!incoming} onClick={() => setDirection("outgoing")}>发出的申请</button>
      <label><input type="checkbox" checked={pendingOnly} onChange={event => setPendingOnly(event.target.checked)} />只看待处理</label>
    </div>
    <div className="fr-records" key={direction} aria-busy={requests.loading}>
      {actionError && <p className="fr-error" role="alert">{actionError}</p>}
      {requests.error && <p className="fr-error" role="alert">申请列表加载失败　
        <button className="fr-link" onClick={() => void requests.refresh()}>重试</button>
      </p>}
      {entries.map(request => <RequestRow key={request.requestId} request={request} direction={direction}
        contactId={contactIds.get((incoming ? request.sender : request.recipient).userId)}
        onChoose={onChoose} busy={busy} onRespond={action => void respond(request.requestId, action)} />)}
      {olderPending > 0 && <p className="fr-earlier">较早的记录中还有 {olderPending} 条待处理申请</p>}
      {requests.loading && !entries.length && <p className="fr-empty" role="status">正在加载申请…</p>}
      {more && <button className="fr-more fr-link" disabled={requests.loading || busy} onClick={() => void requests.loadMore(direction)}>
        加载更早记录<ChevronDown size={15} />
      </button>}
      {!entries.length && !more && !requests.loading && !requests.error && <p className="fr-empty"><Inbox size={25} />
        {pendingOnly ? "没有待处理的申请" : incoming ? "暂无收到的好友申请" : "暂无发出的好友申请"}
      </p>}
    </div>
  </div>;
}
