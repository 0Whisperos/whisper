import { describe, expect, it } from "vitest";
import { tideStatus, tideTimeline } from "./tideTimeline";
import type { Message } from "./types";

function line(time: string, second: number, extra?: Partial<Message>): Message {
  return { id: time, time, second, text: "你好", author: "me", ...extra };
}

describe("潮汐的时间分隔与状态文案", () => {
  it("按相邻消息精确到秒划分今天的十分钟间隔", () => {
    // 测试目标：验证今天的时间分隔与连续消息合并使用同一阈值。
    // 构造方法：依次插入三条自己的消息和一条刚收到的回复，计算各行的时间信息。
    // 输入数据：10:00:03、10:10:02、10:20:02、10:21:00，相邻间隔分别为 599、600、58 秒。
    // 预期行为：第一和第三条有分隔，第二条为紧凑行，更换发言者后头像恢复。
    const rows = tideTimeline([
      line("10:00", 3, { day: "今天" }), line("10:10", 2), line("10:20", 2), line("10:21", 0, { author: "林夏" }),
    ]);
    expect(rows.map(row => row.separator)).toEqual(["10:00", undefined, "10:20", undefined]);
    expect(rows.map(row => row.grouped)).toEqual([false, true, false, false]);
    expect(rows[0].preciseTime).toBe("10:00:03");
  });

  it("同一历史日不重复显示分隔，跨日和撤回打断连续发言", () => {
    // 测试目标：验证跨日分隔与历史消息的悬浮时间上下文。
    // 构造方法：构造昨天早晚两条同作者消息，紧接着切换到今天并模拟一条撤回。
    // 输入数据：昨天 08:10、23:59，今天 00:00、00:01，第二条与第三条间隔只有 1 秒。
    // 预期行为：昨天只出现一次，组首带日期，紧凑行只显示时分秒，今天的撤回后独立起行。
    const rows = tideTimeline([
      line("08:10", 11, { day: "昨天" }), line("23:59", 59),
      line("00:00", 0, { day: "今天", status: "recalled" }), line("00:01", 1),
    ]);
    expect(rows.map(row => row.separator)).toEqual(["昨天", undefined, "00:00", undefined]);
    expect(rows.map(row => row.grouped)).toEqual([false, true, false, false]);
    expect(rows.map(row => row.preciseTime)).toEqual(["昨天 08:10:11", "23:59:59", "00:00:00", "00:01:01"]);
  });

  it("无法解析的时间不显示，后继有效时间重新分组", () => {
    // 测试目标：防止损坏的模拟数据导致无效时间或跨行误合并。
    // 构造方法：分别传空历史、时钟越界、秒越界、有效时间及倒序时间。
    // 输入数据：空数组、25:00、10:20:60、10:21:00、09:30:25。
    // 预期行为：无历史返回空数组，非法行不显示时间，后两行均独立显示分隔。
    expect(tideTimeline([])).toEqual([]);
    const rows = tideTimeline([line("25:00", 0), line("10:20", 60), line("10:21", 0), line("09:30", 25)]);
    expect(rows.slice(0, 2)).toEqual([{ grouped: false }, { grouped: false }]);
    expect(rows.map(row => row.separator)).toEqual([undefined, undefined, "10:21", "09:30"]);
  });

  it("只对私聊的本人消息展示个人回执", () => {
    // 测试目标：验证群聊或收到的消息不误示全员已读，失败和撤回也有区别。
    // 构造方法：使用同一条带已读标记的消息，依次改变会话类型、作者和状态。
    // 输入数据：本人私聊、本人群聊、林夏发来的消息、发送失败与已撤回。
    // 预期行为：私聊提示已读，群聊仅显示已发送，来信和撤回无回执，失败明确可辨。
    const own = line("10:00", 0, { status: "read" });
    expect(tideStatus(own, false)).toBe("已读");
    expect(tideStatus(own, true)).toBe("已发送");
    expect(tideStatus({ ...own, author: "林夏" }, false)).toBeUndefined();
    expect(tideStatus({ ...own, status: "failed" }, false)).toBe("发送失败");
    expect(tideStatus({ ...own, status: "recalled" }, false)).toBeUndefined();
  });
});
