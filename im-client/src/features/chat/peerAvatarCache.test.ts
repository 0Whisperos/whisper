import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PeerAvatarCache } from "./peerAvatarCache";

const fetchMock = vi.fn<typeof fetch>();
const urlFor = (id: number) => "https://store.test/" + id;
const grant = (id: number) => ({
  user_id: id, object_key: "avatar-" + id, download_url: urlFor(id), expires_at: "2099-01-01T00:00:00Z",
});
const target = (userId: number) => ({ userId, objectKey: "avatar-" + userId });
const photo = () => new Response(new Blob(["png"], { type: "image/png" }));
const signed = (ids: number[]) => Response.json({ avatars: ids.map(grant) });
const revoke = vi.fn();
const create = vi.fn(() => "blob:avatar");
let cache: PeerAvatarCache;

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = create;
    static revokeObjectURL = revoke;
  });
  cache = new PeerAvatarCache("https://api.test/", () => "session-token");
});
afterEach(() => {
  cache.clear();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("peer avatar authorization and lifetime", () => {
  it("batches at fifty targets, deduplicates visible peers and frees the final reference", async () => {
    // 测试目标：验证同一账号下去重、每批最多五十项、仅业务接口携带登录凭据。
    // 构造方法：同步订阅 51 个头像及重复第一个，模拟批量授权和对象存储，按顺序释放第一个头像。
    // 输入数据：用户 ID 1 至 51，重复 ID 1，登录令牌 session-token。
    // 预期行为：两批授权、51 次无凭据下载、52 个监听者收到图片，最后一个订阅释放时才回收。
    fetchMock.mockImplementation(async (url, init) => {
      if (url === "https://api.test/v1/avatars/download-authorizations") {
        const items = JSON.parse(String(init?.body)).avatars as { user_id: number }[];
        return signed(items.map(item => item.user_id));
      }
      return photo();
    });
    const listeners = Array.from({ length: 52 }, () => vi.fn());
    const unsubscribe = listeners.map((callback, index) => cache.subscribe(target((index % 51) + 1), callback));
    await vi.waitFor(() => expect(listeners.every(callback => callback.mock.calls.length === 1)).toBe(true));
    const authorizations = fetchMock.mock.calls.filter(([, init]) => init?.method === "POST");
    expect(authorizations.map(([, init]) => JSON.parse(String(init?.body)).avatars.length)).toEqual([50, 1]);
    expect(authorizations[0]?.[1]?.headers).toMatchObject({ Authorization: "Bearer session-token" });
    expect(JSON.parse(String(authorizations[1]?.[1]?.body))).toEqual({ avatars: [{ user_id: 51, avatar_object_key: "avatar-51" }] });
    expect(fetchMock).toHaveBeenCalledWith(urlFor(1), { credentials: "omit" });
    expect(fetchMock).toHaveBeenCalledTimes(53);
    unsubscribe[0]();
    expect(revoke).not.toHaveBeenCalled();
    unsubscribe[51]();
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  it("discards a stale avatar after the object key changes", async () => {
    // 测试目标：验证用户换头像后旧下载不覆盖新头像。
    // 构造方法：挂起旧对象下载，改用新的 key 订阅后先完成新下载，再释放旧响应。
    // 输入数据：同一用户 2，原对象 avatar-2、新对象 replacement。
    // 预期行为：仅新订阅得到图片，迟到的旧下载不创建 Blob URL。
    let resolveOld!: (response: Response) => void;
    const oldDownload = new Promise<Response>(resolve => { resolveOld = resolve; });
    fetchMock.mockResolvedValueOnce(signed([2])).mockReturnValueOnce(oldDownload)
      .mockResolvedValueOnce(Response.json({ avatars: [{ ...grant(2), object_key: "replacement" }] }))
      .mockResolvedValueOnce(photo());
    const old = vi.fn(), current = vi.fn();
    const release = cache.subscribe(target(2), old);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    release();
    cache.subscribe({ userId: 2, objectKey: "replacement" }, current);
    await vi.waitFor(() => expect(current).toHaveBeenCalledWith("blob:avatar"));
    const response = photo();
    resolveOld(response);
    await vi.waitFor(() => expect(response.bodyUsed).toBe(true));
    expect(old).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("retries a failed download once and ignores missing or mismatched keys", async () => {
    // 测试目标：验证过期地址重签及部分授权缺失时的隔离行为。
    // 构造方法：三人同时订阅，首批只返回一个有效项和一个错配项，有效项首次下载失败再重签。
    // 输入数据：用户 3 有效、4 错误 key、5 无授权，首次下载 HTTP 403。
    // 预期行为：仅用户 3 重新授权并显示照片，4 和 5 保留首字，未下载错误对象。
    fetchMock.mockResolvedValueOnce(Response.json({ avatars: [grant(3), { ...grant(4), object_key: "other" }] }))
      .mockResolvedValueOnce(new Response(null, { status: 403 })).mockResolvedValueOnce(signed([3])).mockResolvedValueOnce(photo());
    const shown = vi.fn(), omitted = vi.fn();
    cache.subscribe(target(3), shown);
    cache.subscribe(target(4), omitted);
    cache.subscribe(target(5), omitted);
    await vi.waitFor(() => expect(shown).toHaveBeenCalledWith("blob:avatar"));
    expect(omitted).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(JSON.parse(String(fetchMock.mock.calls[2][1]?.body)).avatars).toEqual([{ user_id: 3, avatar_object_key: "avatar-3" }]);
  });

  it("renews an expired exact-search grant through the same account lookup", async () => {
    // 测试目标：验证陌生人搜索结果无好友关系也能在原授权到期后重新取得照片。
    // 构造方法：传入已过期搜索授权，模拟同一账号的精确查询和一次成功的下载。
    // 输入数据：用户 6、账号 00000006、原授权到期时间 2001-01-01。
    // 预期行为：仅精确查询该账号进行续签，使用新地址获取图片，不走好友列表的批量授权。
    fetchMock.mockResolvedValueOnce(Response.json({ user_id: 6, account: "00000006", nickname: "余", signature: "",
      avatar_object_key: "avatar-6", avatar_download_authorization: grant(6) })).mockResolvedValueOnce(photo());
    const shown = vi.fn();
    cache.subscribe(target(6), shown, { account: "00000006",
      authorization: { objectKey: "avatar-6", downloadUrl: "https://store.test/expired", expiresAt: "2001-01-01T00:00:00Z" } });
    await vi.waitFor(() => expect(shown).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls.map(call => call[0])).toEqual(["https://api.test/v1/users/by-account/00000006", urlFor(6)]);
  });

  it("accepts a direct search grant when the mounted request list had no batch grant", async () => {
    // 测试目标：验证列表缺少某人的批量授权时，打开精确搜索结果仍能显示对方头像。
    // 构造方法：先订阅一条申请并返回空授权，再用同一头像和精确查询返回的直签地址二次订阅。
    // 输入数据：账号 00000007、用户 7、头像 avatar-7，列表授权为空，搜索结果携带有效授权。
    // 预期行为：使用直签地址下载一次，列表和搜索结果共享头像，首次失败不影响后续搜索。
    const row = vi.fn(), search = vi.fn();
    fetchMock.mockResolvedValueOnce(signed([])).mockResolvedValueOnce(photo());
    cache.subscribe(target(7), row);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    cache.subscribe(target(7), search, { account: "00000007", authorization: {
      objectKey: "avatar-7", downloadUrl: urlFor(7), expiresAt: grant(7).expires_at,
    } });
    await vi.waitFor(() => expect(search).toHaveBeenCalledWith("blob:avatar"));
    expect(row).toHaveBeenCalledWith("blob:avatar");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith(urlFor(7), { credentials: "omit" });
  });
});
