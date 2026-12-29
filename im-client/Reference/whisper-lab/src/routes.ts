import { variants } from "./ui";

export type WorkspacePage = "chat" | "contacts" | "requests";
export const pageNames = { login: "登录", chat: "消息", contacts: "好友", requests: "好友申请" };

export function readRoute(hash: string) {
  const [id, part] = hash.slice(1).split("/");
  const variant = variants.find(value => value === id);
  const page = variant === "tide" && (part === "contacts" || part === "requests")
    ? part : part === "chat" ? "chat" : "login";
  return { variant, page } as const;
}

export function openTide(page: WorkspacePage) {
  location.hash = "tide/" + page;
}
