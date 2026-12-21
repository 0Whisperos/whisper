import { expect, it } from "vitest";
import { act, duck, newRun, pause, step, type Run } from "./runner";

function advance(run: Run, frames: number) {
  for (let i = 0; i < frames; i++) step(run, 1 / 60);
}

it("无操作碰撞后停止计分，重玩清零", () => {
  // 测试目标：确保碰撞、分数和重开状态一致。
  // 构造方法：启动游戏并运行到第一处障碍，记录分数，继续推进一秒后重开。
  // 输入数据：固定 60 fps，前进 2 秒、1 秒，再次执行开始。
  // 预期行为：触碰路障停止计分，再次开始时清除分数并恢复跑动。
  const run = newRun();
  act(run);
  advance(run, 120);
  const distance = run.distance;
  expect(run.state).toBe("crashed");
  expect(distance).toBeGreaterThan(0);
  advance(run, 60);
  expect(run.distance).toBe(distance);
  act(run);
  expect(run.state).toBe("running");
  expect(run.distance).toBe(0);
});

it("及时跳跃可以越过第一处障碍，暂停时进度和高度冻结", () => {
  // 测试目标：验证操作时机与碰撞判断匹配，暂停期间物理状态保持不变。
  // 构造方法：在障碍靠近后跳跃，空中暂停再恢复，最后检查落地。
  // 输入数据：起跑 51 帧后跳，飞行 12 帧后暂停 90 帧，恢复后继续 48 帧。
  // 预期行为：空中高度为正，暂停期间保持不变，落地后继续奔跑。
  const run = newRun();
  act(run);
  advance(run, 51);
  act(run);
  advance(run, 12);
  pause(run);
  expect(run.y).toBeGreaterThan(0.3);
  const snapshot = { ...run };
  advance(run, 90);
  expect(run).toEqual(snapshot);
  act(run);
  advance(run, 48);
  expect(run.state).toBe("running");
  expect(run.y).toBe(0);
  expect(run.obstacle).toBeLessThan(0);
});

it("按下方向键时在地面蹲伏，在空中加速下落", () => {
  // 测试目标：验证蹲伏、快速下降与起跳间的优先关系。
  // 构造方法：起跑并按下方向键，尝试跳跃；松开后再跳，空中再次按下方向键。
  // 输入数据：地面蹲伏 1 帧，跳跃 7 帧，快速下降 12 帧。
  // 预期行为：蹲伏时不能起跳，释放后能起跳，快速下降后回到地面。
  const run = newRun();
  act(run);
  duck(run, true);
  act(run);
  advance(run, 1);
  expect(run.ducking).toBe(true);
  expect(run.y).toBe(0);
  duck(run, false);
  act(run);
  advance(run, 7);
  expect(run.y).toBeGreaterThan(0);
  duck(run, true);
  advance(run, 12);
  expect(run.y).toBe(0);
  expect(run.ducking).toBe(false);
});
