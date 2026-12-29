import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HarborPreview } from "./HarborPreview";
import { Login } from "./Login";

function setup(reduced = false) {
  vi.stubGlobal("matchMedia", () => ({
    matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  const login = (theme: "light" | "dark") =>
    <Login theme={theme} variant="tide" onLogin={vi.fn()} controls={null}/>;
  const view = render(login("light"));
  const scene = view.container.querySelector(".harbor-scene")!;
  return { scene, dark: () => view.rerender(login("dark")) };
}

function elapse(milliseconds: number) {
  act(() => vi.advanceTimersByTime(milliseconds));
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("未启动小游戏时也经历完整昼夜，外观变化保留账号输入", () => {
  // 测试目标：验证环境时钟和表单、游戏相互独立。
  // 构造方法：渲染浅色登录页，输入账号，跨过两次换相后切换深色外观。
  // 输入数据：10242026、两段 8000 毫秒、深色。
  // 预期行为：白天、夜晚、白天按时出现，手动切换立即进入夜晚，表单与待机状态保留。
  const { scene, dark } = setup();
  const account = screen.getByLabelText("账号");
  fireEvent.change(account, { target: { value: "10242026" } });
  elapse(7999);
  expect(scene).toHaveAttribute("data-phase", "day");
  elapse(1);
  expect(scene).toHaveAttribute("data-phase", "night");
  expect(scene).toHaveAttribute("data-tween", "true");
  elapse(8000);
  expect(scene).toHaveAttribute("data-phase", "day");
  dark();
  expect(scene).toHaveAttribute("data-phase", "night");
  expect(scene).toHaveAttribute("data-tween", "false");
  expect(screen.getByLabelText("账号")).toHaveValue("10242026");
  expect(screen.getByRole("button", { name: /小恐龙游戏，开始游戏/ })).toBeVisible();
});

it("暂停和切出窗口保留换相前的剩余时间", () => {
  // 测试目标：暂停后不跳过预定昼夜阶段，后台停留不消耗场景时间。
  // 构造方法：手动暂停，等待后继续，再隐藏并恢复页面。
  // 输入数据：运行 3 秒，暂停 10 秒，运行 2 秒，隐藏 20 秒，最后运行 3 秒。
  // 预期行为：仅累计前台运行的 8 秒，再恢复时从停下的阶段继续。
  const { scene } = setup();
  const hidden = vi.spyOn(document, "hidden", "get");
  elapse(3000);
  fireEvent.click(screen.getByRole("button", { name:"暂停昼夜变化" }));
  elapse(10000);
  expect(scene).toHaveAttribute("data-motion", "paused");
  fireEvent.click(screen.getByRole("button", { name:"继续昼夜变化" }));
  elapse(2000);
  hidden.mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  elapse(20000);
  expect(scene).toHaveAttribute("data-motion", "paused");
  hidden.mockReturnValue(false);
  fireEvent(document, new Event("visibilitychange"));
  elapse(2999);
  expect(scene).toHaveAttribute("data-phase", "day");
  elapse(1);
  expect(scene).toHaveAttribute("data-phase", "night");
});

it("减少动态效果时只允许手动切换静态昼夜", () => {
  // 测试目标：尊重系统减少动态偏好，同时保留两种插画的查看途径。
  // 构造方法：预设减少动态，等待两个换相时长，点按切换按钮。
  // 输入数据：16000 毫秒、切换至夜晚、切换至白天。
  // 预期行为：禁用循环和过渡，手动切换不修改应用外观。
  const { scene } = setup(true);
  elapse(16000);
  expect(scene).toHaveAttribute("data-motion", "reduced");
  expect(scene).toHaveAttribute("data-phase", "day");
  fireEvent.click(screen.getByRole("button", { name:"切换至夜晚" }));
  expect(scene).toHaveAttribute("data-phase", "night");
  expect(scene).toHaveAttribute("data-tween", "false");
  fireEvent.click(screen.getByRole("button", { name:"切换至白天" }));
  expect(scene).toHaveAttribute("data-phase", "day");
});

it("总览内复用动态海港，不引入第二套交互或残留定时器", () => {
  // 测试目标：验证总览缩略图是链接内的无交互预览。
  // 构造方法：从深色缩略图开始，推进到白天并卸载。
  // 输入数据：深色预览、8000 毫秒。
  // 预期行为：场景由夜转昼，未嵌入按钮、输入框或键盘焦点，离开后取消计时。
  const count = vi.getTimerCount();
  const { container, unmount } = render(<HarborPreview theme="dark"/>);
  const scene = container.querySelector(".harbor-scene")!;
  expect(scene).toHaveAttribute("data-phase", "night");
  elapse(8000);
  expect(scene).toHaveAttribute("data-phase", "day");
  expect(container.querySelector("button, input, [tabindex], [role=button]")).toBeNull();
  unmount();
  expect(vi.getTimerCount()).toBe(count);
});

it("跑动带动海岸视差，暂停和重新起跑不会重置取景", () => {
  // 测试目标：独立记录视差距离，避免碰撞重开时远景与栈道跳回原点。
  // 构造方法：启动游戏，看一次运动，暂停后继续直到碰撞，重新开局。
  // 输入数据：运行 400 毫秒，暂停 500 毫秒，继续 1500 毫秒，按空格。
  // 预期行为：跑动增加场景位移，暂停固定，重开时清零分数并保留场景位置。
  setup();
  const stage = screen.getByRole("button", { name: /小恐龙游戏/ });
  const distance = () => Number(stage.style.getPropertyValue("--harbor-voyage"));
  const press = (key: string) => fireEvent.keyDown(stage, { key });
  press(" ");
  elapse(400);
  const running = distance();
  expect(running).toBeGreaterThan(0);
  press("Escape");
  elapse(500);
  expect(distance()).toEqual(running);
  press(" ");
  elapse(1500);
  expect(stage).toHaveAccessibleName(/再跑一次/);
  const crashed = distance();
  expect(crashed).toBeGreaterThan(running);
  press(" ");
  expect(stage).toHaveTextContent("00000");
  expect(distance()).toBe(crashed);
});
