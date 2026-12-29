import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { imageViewerCoordinator } from "../../../image-viewer/coordinator";
import { AttachmentResourceCache } from "../../attachmentResourceCache";
import { chatMockData } from "../../mockData";
import type { ChatMessage } from "../../types";
import { FriendProfile } from "./FriendProfile";

it("opens the newest three shared photos through the native viewer without entering a chat", async () => {
  // 测试目标：验证好友照片只来自已加载、已确认且未撤回的图片，查看时沿用原消息图文块位置。
  // 构造方法：构建带四张有效图、一条撤回与一条发送中图片的会话，拦截资源加载与查看器并点击首图。
  // 输入数据：序号 1 至 4 有效，5 已撤回，6 发送中，正文为文字后接图片。
  // 预期行为：只加载图片 4、3、2，打开目标 msg-4:1，无跳转到会话的副作用。
  const person = chatMockData.contacts.find(item => item.conversationId === 10005)!;
  const source = chatMockData.conversations[10005];
  const messages = [1, 2, 3, 4, 5, 6].map((n): ChatMessage => ({
    ...source.messages[0], messageId: "msg-" + n, conversationSeq: n, localStatus: n === 6 ? "sending" : "accepted",
    recalledAt: n === 5 ? "2026-10-05T09:10:10Z" : null, messageType: "rich",
    content: { blocks: [{ type: "text", text: "图片" }, { type: "image", attachment_id: "img-" + n }] },
  }));
  const conversation = { ...source, messages };
  const cache = new AttachmentResourceCache();
  const load = vi.spyOn(cache, "loadMany").mockImplementation(async (_, ids) =>
    ids.map(attachmentId => ({ attachmentId, resource: { attachmentId, src: "blob:" + attachmentId, source: "asset" } })));
  const open = vi.spyOn(imageViewerCoordinator, "open").mockResolvedValue();
  const onChat = vi.fn();
  const context = { userId: 1, accessToken: "token", apiBaseUrl: "https://api.test" };
  try {
    render(<FriendProfile contact={person} onChat={onChat} context={context} cache={cache} conversation={conversation} />);
    const button = await screen.findByRole("button", { name: "查看共享图片 1" });
    expect(screen.getAllByRole("button", { name: /查看共享图片/ })).toHaveLength(3);
    expect(load).toHaveBeenCalledWith({ ...context, conversationId: 10005 }, ["img-4", "img-3", "img-2"]);
    await userEvent.click(button);
    await waitFor(() => expect(open).toHaveBeenCalledWith({ ...context, conversationId: 10005 }, conversation, "msg-4:1", cache));
    expect(onChat).not.toHaveBeenCalled();
  } finally {
    vi.restoreAllMocks();
  }
});
