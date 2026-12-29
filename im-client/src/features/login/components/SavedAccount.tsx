import { useState } from "react";
import { ChevronDown, ChevronRight, UserRound } from "lucide-react";
import type { SavedUser } from "../types";

interface SavedAccountProps {
  users: SavedUser[];
  loading: boolean;
  busy: boolean;
  pending: boolean;
  onLogin: (user: SavedUser) => void;
}

export function SavedAccount({ users, loading, busy, pending, onLogin }: SavedAccountProps) {
  const [selectedId, setSelectedId] = useState<number>();
  const user = users.find(candidate => candidate.userId === selectedId) ?? users[0];

  return (
    <div className="log-saved" aria-label="已保存用户">
      {loading ? <span role="status">正在读取...</span> : user && (
        <>
          <span className="log-saved-icon"><UserRound size={19} /></span>
          {users.length > 1 && (
            <div className="log-account-choice">
              <select value={user.userId} aria-label="选择已保存账号" disabled={busy}
                onChange={event => setSelectedId(Number(event.target.value))}>
                {users.map(candidate => (
                  <option key={candidate.userId} value={candidate.userId}>{candidate.account}</option>
                ))}
              </select>
              <ChevronDown size={14} />
            </div>
          )}
          <button type="button" disabled={busy} aria-label={user.account} aria-description="使用已保存的账号快捷登录"
            title={`使用 ${user.account} 快捷登录`} onClick={() => onLogin(user)}>
            {users.length === 1 && <span>{user.account}</span>}
            {pending ? "登录中..." : "快捷登录"} <ChevronRight size={15} />
          </button>
        </>
      )}
    </div>
  );
}
