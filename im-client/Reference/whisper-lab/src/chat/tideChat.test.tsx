import { act, cleanup, render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Thread } from "../workspace/Thread";
import { useDesk } from "../workspace/useDesk";
import { useChat, type Room } from "./model";

afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("潮汐会话模型", () => {
  beforeEach(() => { vi.useFakeTimers(); });

  it("私聊经历服务端接收、对端送达和累计已读，切到群聊不抢走焦点", () => {
    // 测试目标：已发送、已送达、已读各有独立阶段，私聊的回执只推进本会话。
    // 构造方法：在唐宁会话发一条新消息，分段推进时钟，切到散步社发消息，再完成所有回执。
    // 输入数据：原有一条已送达消息，新消息“谢谢”，群消息“周末见”，350、1150 和 3000 毫秒。
    // 预期行为：新私聊按序经过四态，旧私聊也变已读，群聊只到已发送且仍为当前会话。
    const { result } = renderHook(() => useChat("tide"));
    const lastTwo = () => result.current.rooms.find(room => room.id === "tang")!.messages.slice(-2).map(m => m.status);
    act(() => {
      result.current.select("tang");
      result.current.edit({ text: "谢谢" });
      result.current.send();
    });
    expect(lastTwo()).toEqual(["delivered", "sending"]);
    act(() => vi.advanceTimersByTime(350));
    expect(lastTwo()).toEqual(["delivered", "sent"]);
    act(() => vi.advanceTimersByTime(800));
    expect(lastTwo()).toEqual(["delivered", "delivered"]);
    act(() => {
      result.current.select("walk");
      result.current.edit({ text: "周末见" });
      result.current.send();
      vi.advanceTimersByTime(1850);
    });
    expect(lastTwo()).toEqual(["read", "read"]);
    expect(result.current.active.id).toBe("walk");
    expect(result.current.active.messages.filter(m => m.author === "me").every(m => m.status === "sent")).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("重试后撤回，迟到的已读不再改写撤回消息", () => {
    // 测试目标：保证重试不重复发送，撤回早于模拟已读时仍是不可逆状态。
    // 构造方法：打开何川失败项，重复重试，等到已送达后撤回，再让所有回执完成。
    // 输入数据：he-5，重试两次，1150 毫秒后执行撤回。
    // 预期行为：保留五条记录和原时间，最后一条不再包含原文或已读标记。
    const { result } = renderHook(() => useChat("tide"));
    act(() => {
      result.current.select("he");
      result.current.retry("he-5");
      result.current.retry("he-5");
      vi.advanceTimersByTime(1150);
    });
    const retried = result.current.active.messages.at(-1)!;
    expect(retried.status).toBe("delivered");
    act(() => { result.current.recall(retried.id); vi.runAllTimers(); });
    expect(result.current.active.messages).toHaveLength(5);
    expect(result.current.active.messages.at(-1)).toMatchObject({
      status: "recalled", time: retried.time, second: retried.second, text: "",
    });
  });

  it("好友通过后只新增一次会话和草稿，明确发消息时才切换", () => {
    // 测试目标：保证从好友资料添加聊天不会丢失当前输入，重复通知也不重置新好友的草稿。
    // 构造方法：先给林夏起草，再新增好友并检查当前会话，最后手动切换、填写、重复新增。
    // 输入数据：空 ID、好友“叶心”编号 new-leaf、林夏草稿“咖啡”和新好友草稿“你好”。
    // 预期行为：只多一个会话，添加后仍选中林夏，主动切换才看见空草稿，后续草稿各自保留。
    const { result } = renderHook(() => useChat("tide"));
    const count = result.current.rooms.length;
    const room: Room = { ...result.current.active, id: "new-leaf", name: "叶心", pinned: false, messages: [] };
    act(() => {
      result.current.edit({ text: "咖啡" });
      result.current.addRoom({ ...room, id: " " });
      result.current.addRoom(room);
    });
    expect(result.current.active.id).toBe("xia");
    expect(result.current.draft.text).toBe("咖啡");
    act(() => result.current.select(room.id));
    expect(result.current.draft).toEqual({ text: "" });
    act(() => { result.current.edit({ text: "你好" }); result.current.addRoom(room); });
    expect(result.current.draft.text).toBe("你好");
    expect(result.current.rooms).toHaveLength(count + 1);
  });
});

function TestThread() {
  const d = useDesk("tide", { mode: "light", theme: "light", setMode: () => {} }, "chat");
  return <><Thread d={d}/>{d.menu && "message" in d.menu && <output>{d.menu.message.text}</output>}</>;
}

it("焦点可读取秒级时间和中文状态，键盘能打开对应消息的菜单", async () => {
  // 测试目标：验证读屏和键盘用户能访问气泡外的发送状态，日期与文字不混排。
  // 构造方法：挂载实际潮汐线程，聚焦我方灯塔约拍消息，检查语义，再用 Shift+F10 触发菜单。
  // 输入数据：林夏会话中 14:22 的“好啊，是海湾那边的那座吗？”和 14:21 分隔。
  // 预期行为：组标签含秒级时间与已读，图标可识别，时间分隔可用，菜单目标为聚焦消息。
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const user = userEvent.setup();
  render(<TestThread/>);
  const group = screen.getByRole("group", { name: /陈屿，14:22:\d\d，已读/ });
  group.focus();
  expect(group).toHaveFocus();
  expect(within(group).getByRole("img", { name: "已读" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "14:21" })).toBeInTheDocument();
  await user.keyboard("{Shift>}{F10}{/Shift}");
  expect(screen.getByRole("status")).toHaveTextContent("好啊，是海湾那边的那座吗？");
});
