import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useChat, type Chat } from "./model";

function findRoom(chat: Chat, id: string) {
  return chat.rooms.find(room => room.id === id)!;
}

describe("原型会话", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("提供一致且引用有效的比较场景", () => {
    // 测试目标：验证三套界面共用的聊天历史含完整的消息引用、作者和边界场景。
    // 构造方法：挂载一次聊天模型，逐个检查会话、群成员和末尾六条消息。
    // 输入数据：林夏的灯塔约拍、三个群聊、空会话和预置发送失败会话。
    // 预期行为：所有引用指向同会话原消息，作者可找到头像，图片、空会话和失败项可访问。
    const { result } = renderHook(useChat);
    const { active, rooms } = result.current;
    expect(active.id).toBe("xia");
    expect(active.messages.at(-4)?.image).toBe("media/sea.jpg");
    expect(active.messages.slice(-6).some(message => message.quoteId)).toBe(true);
    expect(rooms.some(room => !room.messages.length)).toBe(true);
    expect(rooms.some(room => room.messages.some(message => message.status === "failed"))).toBe(true);
    const authors = ["me", ...rooms.filter(room => !room.group).map(room => room.name)];
    for (const room of rooms) {
      for (const message of room.messages) {
        expect(authors).toContain(message.author);
        if (message.quoteId) expect(room.messages.some(item => item.id === message.quoteId)).toBe(true);
      }
    }
  });

  it("切换会话时保留各自的阅读位置、图片和引用草稿", () => {
    // 测试目标：验证多窗口切换及按会话存储的状态互不污染。
    // 构造方法：创建两个独立原型实例，在第一个实例的两个会话中分别编辑、保存位置并切回。
    // 输入数据：林夏的带图引用、周然的纯文字草稿和位置 238、46。
    // 预期行为：切回后各会话恢复原草稿和位置，另一实例仍为初始状态。
    const { result } = renderHook(useChat);
    const other = renderHook(useChat).result;
    const photo = { text: "周六见", image: "blob:海岸", quoteId: "xia-22" };
    act(() => {
      result.current.positions.current.xia = 238;
      result.current.edit(photo);
      result.current.select("ran");
      result.current.positions.current.ran = 46;
      result.current.edit({ text: "我也来" });
    });
    expect(result.current.draft).toEqual({ text: "我也来" });
    act(() => result.current.select("xia"));
    expect(result.current.draft).toEqual(photo);
    expect(result.current.positions.current).toEqual({ xia: 238, ran: 46 });
    expect(other.current.draft).toEqual({ text: "" });
    expect(other.current.positions.current).toEqual({});
  });

  it("拒绝空白，发送一次纯图片，延迟回执不影响后续输入", () => {
    // 测试目标：验证空草稿、连续提交和切走后送达回执的处理。
    // 构造方法：在空会话发空白，再附图连续发送两次，切走编辑下一条，推进虚拟时钟。
    // 输入数据：温禾、三个空格、blob:灯塔、350 毫秒和 1600 毫秒。
    // 预期行为：只生成一条纯图片消息，依次变为发送中、已发送和已读，新草稿不被清除。
    const { result } = renderHook(useChat);
    act(() => {
      result.current.select("wen");
      result.current.edit({ text: "   " });
      expect(result.current.send()).toBe(false);
      result.current.edit({ image: "blob:灯塔" });
      expect(result.current.send()).toBe(true);
      expect(result.current.send()).toBe(false);
    });
    expect(result.current.active.messages).toMatchObject([{ text: "", image: "blob:灯塔", status: "sending", day: "今天" }]);
    expect(result.current.draft).toEqual({ text: "" });
    act(() => {
      result.current.select("xia");
      result.current.edit({ text: "下一条" });
      vi.advanceTimersByTime(350);
    });
    expect(findRoom(result.current, "wen").messages[0].status).toBe("sent");
    act(() => vi.advanceTimersByTime(1250));
    expect(findRoom(result.current, "wen").messages[0].status).toBe("read");
    expect(result.current.draft.text).toBe("下一条");
  });

  it("转发只复制内容，保留两端草稿和当前会话", () => {
    // 测试目标：验证跨会话转发不会产生无效引用，也不会抢走用户编辑焦点所在的会话。
    // 构造方法：分别在源会话与目标会话起草文字，转发引用和照片，再检查来源与目标状态。
    // 输入数据：林夏会话中引用日出的回复与海岸图，目标为周然。
    // 预期行为：目标新增两条本人的独立消息，引用不跨会话，两份草稿都保留。
    const { result } = renderHook(useChat);
    const before = findRoom(result.current, "ran").messages.length;
    const quoted = result.current.active.messages.find(message => message.quoteId)!;
    const image = result.current.active.messages.find(message => message.image)!;
    act(() => {
      result.current.select("ran");
      result.current.edit({ text: "目标草稿" });
      result.current.select("xia");
      result.current.edit({ text: "源草稿" });
      result.current.forward(quoted.id, "ran");
      result.current.forward(image.id, "ran");
    });
    const added = findRoom(result.current, "ran").messages.slice(before);
    expect(added).toMatchObject([{ author: "me", text: quoted.text, forwarded: true }, { image: image.image, forwarded: true }]);
    expect(added[0].quoteId).toBeUndefined();
    expect(result.current.active.id).toBe("xia");
    expect(result.current.draft.text).toBe("源草稿");
    expect(result.current.drafts.ran.text).toBe("目标草稿");
  });

  it("撤回后不再显示原文，迟到的回执也无法恢复消息", () => {
    // 测试目标：验证只能撤回自己的已发送消息，且撤回不可被延迟状态覆盖。
    // 构造方法：发送图文引用，推进至已发送，尝试撤回本人和对方消息，再转发已撤回内容。
    // 输入数据：带图片及引用的“码头见”、林夏的消息、空目标会话温禾。
    // 预期行为：只撤回本人消息，其正文、图片、引用被清空，不能再转发，原会话不跳转。
    const { result } = renderHook(useChat);
    const source = result.current.active.messages.at(-1)!;
    act(() => {
      result.current.edit({ text: " 码头见 ", quoteId: source.id, image: "blob:码头" });
      result.current.send();
      vi.advanceTimersByTime(350);
    });
    const sent = result.current.active.messages.at(-1)!;
    expect(sent).toMatchObject({ text: "码头见", quoteId: source.id, image: "blob:码头" });
    act(() => {
      result.current.recall(source.id);
      result.current.recall(sent.id);
      result.current.forward(sent.id, "wen");
      vi.runAllTimers();
    });
    expect(result.current.active.messages.at(-2)).toEqual(source);
    const recalled = result.current.active.messages.at(-1)!;
    expect(recalled).toMatchObject({ id: sent.id, status: "recalled", text: "" });
    expect(recalled.image).toBeUndefined();
    expect(recalled.quoteId).toBeUndefined();
    expect(findRoom(result.current, "wen").messages).toHaveLength(0);
  });

  it("原地重试失败消息，重复点击不创建副本，卸载后清理回执", () => {
    // 测试目标：验证异常发送路径及实例销毁时未完成的回执清理。
    // 构造方法：进入有失败项的单聊，连续重试，等到已发送时卸载模型。
    // 输入数据：何川会话的充电宝消息、两个重试操作、350 毫秒。
    // 预期行为：消息 ID 和总数不变，已发送后卸载不再留有定时器。
    const { result, unmount } = renderHook(useChat);
    act(() => result.current.select("he"));
    const { messages } = result.current.active;
    const failed = messages.find(message => message.status === "failed")!;
    act(() => {
      result.current.retry(failed.id);
      result.current.retry(failed.id);
    });
    expect(result.current.active.messages.at(-1)).toMatchObject({ id: failed.id, status: "sending" });
    expect(result.current.active.messages).toHaveLength(messages.length);
    act(() => vi.advanceTimersByTime(350));
    expect(result.current.active.messages.at(-1)?.status).toBe("sent");
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("置顶、静音和标未读互相独立，不改变会话身份", () => {
    // 测试目标：验证列表顺序和会话状态，以及不存在的目标不会改变当前选择。
    // 构造方法：将周末散步社置顶并静音，先保留真实未读，再选中清零并手动标未读。
    // 输入数据：walk 初始三条未读、xia 取消置顶、unknown 无效会话。
    // 预期行为：群聊升至首位，已读后可再标一条，静音不重置，未知会话被忽略。
    const { result } = renderHook(useChat);
    act(() => {
      result.current.pin("walk");
      result.current.pin("xia");
      result.current.mute("walk");
      result.current.unread("walk");
      result.current.select("unknown");
    });
    expect(result.current.active.id).toBe("xia");
    expect(result.current.rooms[0]).toMatchObject({ id: "walk", muted: true, unread: 3, pinned: true });
    act(() => result.current.select("walk"));
    expect(result.current.active.unread).toBe(0);
    act(() => result.current.unread("walk"));
    expect(result.current.active).toMatchObject({ muted: true, unread: 1 });
  });
});
