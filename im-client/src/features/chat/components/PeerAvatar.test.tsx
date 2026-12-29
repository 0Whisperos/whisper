import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { PeerAvatar, PeerAvatarProvider } from "./PeerAvatar";
import type { FriendRequestUserDto } from "../types";

const person: FriendRequestUserDto = { userId: 22, account: "00010002", nickname: "风铃", signature: "", avatarObjectKey: "avatar/22" };
const grant = { object_key: "avatar/22", download_url: "https://store.test/picture", expires_at: "2099-01-01T00:00:00Z" };
const fetchMock = vi.fn<typeof fetch>();
const revoke = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = () => "blob:portrait";
    static revokeObjectURL = revoke;
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.resetAllMocks(); });

it("removes old object URLs and prevents a previous user's photo flashing after a switch", async () => {
  // 测试目标：验证登录账号变化时不得沿用上一个用户的头像授权和缓存。
  // 构造方法：为同一个目标先授权成功，切换登录用户后返回空授权，检查可见头像及回收行为。
  // 输入数据：登录用户 1、2，目标 22，第二次授权为空。
  // 预期行为：新用户首帧即显示首字，旧地址释放，新令牌发起独立请求。
  const view = (userId: number) => <PeerAvatarProvider apiBaseUrl="https://api.test" accessToken={"token-" + userId} userId={userId}>
    <button aria-label="风铃"><PeerAvatar profile={person} /></button>
  </PeerAvatarProvider>;
  fetchMock.mockResolvedValueOnce(Response.json({ avatars: [{ ...grant, user_id: 22 }] }))
    .mockResolvedValueOnce(new Response("png")).mockResolvedValueOnce(Response.json({ avatars: [] }));
  const { rerender } = render(view(1));
  const row = within(screen.getByRole("button", { name: "风铃" }));
  expect(await row.findByRole("presentation")).toHaveAttribute("src", "blob:portrait");
  rerender(view(2));
  expect(row.getByText("风")).toBeVisible();
  expect(revoke).toHaveBeenCalledWith("blob:portrait");
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  expect(fetchMock.mock.calls[2][1]?.headers).toMatchObject({ Authorization: "Bearer token-2" });
  expect(row.queryByRole("presentation")).not.toBeInTheDocument();
});

it("uses exact-account authorization without needing a friendship and falls back on decode failure", async () => {
  // 测试目标：验证未建立好友关系的精确搜索用户可展示真实头像，损坏图片回退到首字。
  // 构造方法：提供带单人授权的搜索资料，模拟存储下载，再触发浏览器图片损坏事件。
  // 输入数据：账号 00010002、头像键 avatar/22 和对象下载地址。
  // 预期行为：直接向存储请求一次且不携带应用凭据，图片失败后显示风。
  const profile = { ...person, avatarDownloadAuthorization: {
    objectKey: grant.object_key, downloadUrl: grant.download_url, expiresAt: grant.expires_at,
  } };
  fetchMock.mockResolvedValueOnce(new Response("png"));
  render(<PeerAvatarProvider apiBaseUrl="https://api.test" accessToken="token" userId={1}>
    <PeerAvatar profile={profile} />
  </PeerAvatarProvider>);
  const image = await screen.findByRole("presentation");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(grant.download_url, { credentials: "omit" });
  fireEvent.error(image);
  expect(await screen.findByText("风")).toBeVisible();
});
