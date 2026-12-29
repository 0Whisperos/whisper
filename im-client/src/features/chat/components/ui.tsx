import type { ButtonHTMLAttributes, ReactNode } from "react";

import { ArrowLeft, Camera, Check, X, ContactRound, Paperclip, Ellipsis, MessageCircle, SquarePen, Search, Settings, Smile, Mic, Video, Scissors } from "lucide-react";
import type { AvatarTone } from "../types";

export type IconName =
  | "back"
  | "camera"
  | "check"
  | "close"
  | "contact"
  | "file"
  | "info"
  | "message"
  | "plus"
  | "search"
  | "settings"
  | "smile"
  | "voice"
  | "video"
  | "cut";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  active?: boolean;
  children?: ReactNode;
}

const icons = {
  back: ArrowLeft, camera: Camera, check: Check, close: X, contact: ContactRound,
  file: Paperclip, info: Ellipsis, message: MessageCircle, plus: SquarePen, search: Search,
  settings: Settings, smile: Smile, voice: Mic, video: Video, cut: Scissors,
};

export function Icon({ name }: { name: IconName }) {
  const Glyph = icons[name];
  return <Glyph aria-hidden="true" size={18}/>;
}

export function IconButton({ icon, label, active, className, children, ...props }: IconButtonProps) {
  const classes = ["auth-icon-button", active ? "is-active" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <button type="button" aria-label={label} title={label} className={classes} {...props}>
      <Icon name={icon} />
      {children}
    </button>
  );
}

export function Avatar({ avatar, tone, className = "", imageUrl, onImageError }: {
  avatar: string; tone: AvatarTone; className?: string; imageUrl?: string | null; onImageError?: () => void;
}) {
  return (
    <span className={`auth-person-avatar ${tone} ${className}`.trim()}>
      {imageUrl ? <img src={imageUrl} alt="" draggable={false} onError={onImageError} /> : avatar}
    </span>
  );
}
