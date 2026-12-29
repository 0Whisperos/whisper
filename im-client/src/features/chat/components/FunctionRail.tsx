import type { RefObject } from "react";
import { Moon, Sun, Settings, MessageCircle, ContactRound } from "lucide-react";
import type { ChatSelfProfile, WorkspaceView } from "../types";
import { Avatar } from "./ui";

interface FunctionRailProps {
  self: ChatSelfProfile;
  view: WorkspaceView;
  accountButtonRef: RefObject<HTMLButtonElement | null>;
  isAccountMenuOpen: boolean;
  onOpenAccountMenu: (trigger: HTMLButtonElement) => void;
  onSelectView: (view: WorkspaceView) => void;
  unread: number;
  pending: number;
  dark: boolean;
  onTheme: () => void;
  bottom?: boolean;
}

export function FunctionRail({ self, view, accountButtonRef, isAccountMenuOpen, onOpenAccountMenu,
  onSelectView, unread, pending, dark, onTheme, bottom }: FunctionRailProps) {
  const theme = dark ? "切换浅色" : "切换深色";
  return <nav className={bottom ? "auth-bottom-nav" : "auth-function-rail"} aria-label={bottom ? "移动导航" : "主导航"}>
    <button ref={accountButtonRef} className="auth-avatar-button" type="button"
      aria-label="账号与设置" aria-haspopup="dialog" aria-expanded={isAccountMenuOpen} aria-controls="account-menu"
      title={self.name + " · 账号与设置"} onClick={event => onOpenAccountMenu(event.currentTarget)}>
      <Avatar avatar={self.avatar} tone={self.tone} imageUrl={self.avatarImageUrl} className="rail-mark" />
      <span className={bottom ? undefined : "auth-rail-label"}>{self.name}</span>
    </button>
    {([
      ["messages", "消息", MessageCircle, unread, "条未读消息"],
      ["contacts", "好友", ContactRound, pending, "个待处理申请"],
    ] as const).map(([key, label, Glyph, count, unit]) =>
      <button type="button" key={key} aria-label={label} title={label} aria-current={view === key ? "page" : undefined}
        aria-description={count ? count + unit : undefined} onClick={() => onSelectView(key)}>
        <Glyph size={22}/><span>{label}</span>
        {count > 0 && <b aria-label={count + unit}>{count > 99 ? "99+" : count}</b>}
      </button>)}
    <button className="rail-theme" aria-label={theme} title={theme} onClick={onTheme}>
      {dark ? <Sun size={19}/> : <Moon size={19}/>}<span>{theme}</span>
    </button>
    <button aria-label="设置" title="设置" aria-haspopup="dialog" aria-expanded={isAccountMenuOpen}
      onClick={event=>onOpenAccountMenu(event.currentTarget)}><Settings size={19}/><span>设置</span></button>
  </nav>;
}
