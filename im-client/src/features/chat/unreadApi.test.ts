import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ChatApiError } from "./api";
import { loadUnreadCounts } from "./unreadApi";

const endpoint = "https://api.test/v1/conversations/unread-counts";
const fetchMock = vi.fn<typeof fetch>();
const request = (ids: number[] = [], signal = new AbortController().signal) =>
  loadUnreadCounts("https://api.test///", "access", ids, signal);
const row = (id: number, count: number) => ({ conversation_id: id, unread_count: count });

beforeEach(() => { vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { vi.unstubAllGlobals(); fetchMock.mockReset(); });

describe("conversation unread count API", () => {
  it("loads only ID/count pairs and forwards cancellation and authorization", async () => {
    // 测试目标：未读接口仅取会话编号和数量，不导入预览、正文或回执游标。
    // 构造方法：替换 fetch 返回多余字段，传入可取消的全量请求并检查实际 URL 和返回对象。
    // 输入数据：令牌 access、会话 42 数量 3、43 数量 0，以及模拟的历史预览。
    // 预期行为：只发一次鉴权 GET，携带同一个 signal，结果仅含两个计数，保留零值。
    const signal = new AbortController().signal;
    fetchMock.mockResolvedValueOnce(Response.json({ conversations: [
      { ...row(42, 3), preview: "不能覆盖本地消息", read_seq: 99 }, row(43, 0),
    ] }));
    await expect(request([], signal)).resolves.toEqual(new Map([[42, 3], [43, 0]]));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(endpoint);
    expect(init?.method ?? "GET").toBe("GET");
    expect(init?.body).toBeUndefined();
    expect(init?.signal).toBe(signal);
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer access");
  });

  it("deduplicates repeated filter IDs and ignores out-of-scope results", async () => {
    // 测试目标：定向刷新不应覆盖其他会话的未读数，即使旧服务忽略过滤参数。
    // 构造方法：重复提交两个会话号，模拟服务返回一个不在请求中的会话。
    // 输入数据：请求 42、43、42，返回 42=0、43=1、99=10。
    // 预期行为：请求只带两项 conversation_id，返回值仅包含会话 42 和 43。
    fetchMock.mockResolvedValueOnce(Response.json({ conversations: [row(42, 0), row(43, 1), row(99, 10)] }));
    const result = await request([42, 43, 42]);
    expect(fetchMock.mock.calls[0][0]).toBe(endpoint + "?conversation_id=42&conversation_id=43");
    expect(result).toEqual(new Map([[42, 0], [43, 1]]));
  });

  it("accepts an empty account and rejects malformed or ambiguous counters", async () => {
    // 测试目标：区分有效空结果和不可信响应，拒绝歧义或无法无损表示的未读数。
    // 构造方法：先返回空数组，再逐一注入错误格式、危险整数和重复编号。
    // 输入数据：空数组、错误壳、空行、非正或非整数 ID、负数/小数/超大计数、字符串和重复 ID。
    // 预期行为：空数组映射为空 Map，其余任一无效行都会让整批以 internal_error 失败。
    fetchMock.mockResolvedValueOnce(Response.json({ conversations: [] }));
    await expect(request()).resolves.toEqual(new Map());
    const invalid = [
      null, {}, { conversations: {} }, { conversations: [null] },
      { conversations: [row(0, 1)] }, { conversations: [row(1.1, 2)] },
      { conversations: [row(Number.MAX_SAFE_INTEGER + 1, 0)] }, { conversations: [row(42, -1)] },
      { conversations: [row(42, 1.5)] }, { conversations: [row(42, Number.MAX_SAFE_INTEGER + 1)] },
      { conversations: [{ conversation_id: 42, unread_count: "3" }] },
      { conversations: [row(42, 1), row(42, 2)] },
    ];
    for (const payload of invalid) {
      fetchMock.mockResolvedValueOnce(Response.json(payload));
      await expect(request()).rejects.toMatchObject({ code: "internal_error" });
    }
  });

  it("maps unavailable endpoints and network failures to safe errors", async () => {
    // 测试目标：兼容未部署新接口的服务，避免将底层网络异常直接传给 UI。
    // 构造方法：先响应 404，再模拟断网，最后返回 HTTP 200 的非 JSON 文档。
    // 输入数据：旧路由、网络错误及截断的 JSON。
    // 预期行为：前两次返回稳定的网络错误，第三次返回内部响应错误，不暴露故障原文。
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockRejectedValueOnce(new TypeError("private transport diagnostics"))
      .mockResolvedValueOnce(new Response("{"));
    await expect(request()).rejects.toBeInstanceOf(ChatApiError);
    await expect(request()).rejects.toMatchObject({ code: "network_error" });
    await expect(request()).rejects.toMatchObject({ code: "internal_error" });
  });
});
