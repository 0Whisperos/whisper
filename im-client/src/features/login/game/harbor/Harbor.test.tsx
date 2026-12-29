import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LoginPage } from "../../../../routes/LoginPage";
import { AppearanceProvider } from "../../../../shared/ui/Appearance";

function setup(reduced = false) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query === "(prefers-reduced-motion: reduce)",
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  render(
    <AppearanceProvider>
      <LoginPage savedUsers={[]} credentialWarning={null} isLoadingSavedUsers={false}
        onPasswordLogin={vi.fn()} onSavedUserLogin={vi.fn()} onRegister={vi.fn()} />
    </AppearanceProvider>,
  );
  return screen.getByRole("region", { name: "小恐龙小游戏区域" });
}

function elapse(ms: number) {
  act(() => { vi.advanceTimersByTime(ms); });
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("keeps form input and app theme independent from the harbor clock", () => {
  // 测试目标：游戏待机时昼夜照常转换，手动调整外观时不丢失输入。
  // 构造方法：填写账号，前进两个昼夜间隔，再点按深色按钮。
  // 输入数据：账号 00123456，两段 8000 毫秒、深色。
  // 预期行为：白天、夜晚、白天按时出现，手动切换立即进入夜晚，游戏仍待机。
  const scene = setup();
  const account = screen.getByLabelText("账号");
  fireEvent.change(account, { target: { value: "00123456" } });
  elapse(7999);
  expect(scene).toHaveAttribute("data-phase", "day");
  elapse(1);
  expect(scene).toHaveAttribute("data-phase", "night");
  expect(scene).toHaveAttribute("data-tween", "true");
  expect(screen.getByRole("button", { name: "跟随系统" })).toHaveAttribute("aria-pressed", "true");
  elapse(8000);
  expect(scene).toHaveAttribute("data-phase", "day");
  fireEvent.click(screen.getByRole("button", { name: "深色" }));
  expect(scene).toHaveAttribute("data-phase", "night");
  expect(scene).toHaveAttribute("data-tween", "false");
  expect(account).toHaveValue("00123456");
  expect(screen.getByRole("button", { name: /小恐龙游戏，开始游戏/ })).toBeVisible();
});

it("remembers the time remaining when paused or hidden", () => {
  // 测试目标：后台和手动暂停都不消耗游戏场景的昼夜计时。
  // 构造方法：手动暂停，等待后继续，再隐藏及恢复页面。
  // 输入数据：运行 3 秒，暂停 10 秒，运行 2 秒，隐藏 20 秒，最后运行 3 秒。
  // 预期行为：只累计前台播放的 8 秒，恢复时从原阶段继续。
  const scene = setup();
  const hidden = vi.spyOn(document, "hidden", "get");
  elapse(3000);
  fireEvent.click(screen.getByRole("button", { name: "暂停昼夜变化" }));
  elapse(10000);
  expect(scene).toHaveAttribute("data-motion", "paused");
  fireEvent.click(screen.getByRole("button", { name: "继续昼夜变化" }));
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

it("allows manual day or night with reduced motion", () => {
  // 测试目标：减少动态效果时可查看昼夜两个静态场景。
  // 构造方法：开启减少动态，等待两个间隔，点击切换按钮。
  // 输入数据：16000 毫秒、切换至夜晚、切换至白天。
  // 预期行为：不自动循环，不使用渐变，手动切换有效。
  const scene = setup(true);
  elapse(16000);
  expect(scene).toHaveAttribute("data-motion", "reduced");
  expect(scene).toHaveAttribute("data-phase", "day");
  fireEvent.click(screen.getByRole("button", { name: "切换至夜晚" }));
  expect(scene).toHaveAttribute("data-phase", "night");
  expect(scene).toHaveAttribute("data-tween", "false");
  fireEvent.click(screen.getByRole("button", { name: "切换至白天" }));
  expect(scene).toHaveAttribute("data-phase", "day");
});

it("pauses for the form and restarts the runner without resetting the coast", () => {
  // 测试目标：验证键盘操控、失焦暂停、碰撞以及保留视差位置重开。
  // 构造方法：启动游戏、蹲伏，触发窗口失焦并恢复，点击账号区域后再次开始，等待碰撞再重开。
  // 输入数据：空格、ArrowDown、blur、账号、前进 2000 毫秒。
  // 预期行为：暂停解除蹲伏，前台继续碰撞，重开分数归零且岸线未跳动。
  setup();
  const game = screen.getByRole("button", { name: /小恐龙游戏/ });
  const press = (key: string) => fireEvent.keyDown(game, { key });
  press(" ");
  elapse(200);
  press("ArrowDown");
  expect(game).toHaveAttribute("data-duck", "true");
  fireEvent(window, new Event("blur"));
  expect(game).toHaveAccessibleName(/继续游戏/);
  expect(game).toHaveAttribute("data-duck", "false");
  press(" ");
  fireEvent.focus(screen.getByLabelText("账号"));
  expect(game).toHaveAccessibleName(/继续游戏/);
  press(" ");
  elapse(2000);
  expect(game).toHaveAccessibleName(/再跑一次/);
  const coast = game.style.getPropertyValue("--harbor-far");
  expect(coast).not.toBe("0px");
  press(" ");
  expect(game).toHaveTextContent("00000");
  expect(game.style.getPropertyValue("--harbor-far")).toBe(coast);
});
