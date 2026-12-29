import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Access } from "./Access";
import { Login } from "./Login";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe.each(["tide", "folio", "relay"] as const)("%s 登录", variant => {
  it("允许一次点击演示账号并避免重复提交", async () => {
    // 测试目标：每个方案都能从演示身份进入对应的聊天工作区。
    // 构造方法：渲染指定方案，点击已保存的账号，检查加载反馈和最终回调。
    // 输入数据：陈屿的模拟账号 10242026，不输入真实密码。
    // 预期行为：等待时禁用重复登录，只触发一次登录回调。
    const user = userEvent.setup();
    const enter = vi.fn();
    render(<Login variant={variant} onLogin={enter} controls={null} />);
    const demo = screen.getByRole("button", {name: /使用演示账号/});
    await user.click(demo);
    expect(demo).toBeDisabled();
    expect(demo).toHaveTextContent("登录中");
    await waitFor(() => expect(enter).toHaveBeenCalledTimes(1));
  });
});

it("注册时校验昵称和密码，返回时仅回填分配到的账号", async () => {
  // 测试目标：保留注册后记住数字账号的流程，避免携带旧密码。
  // 构造方法：切换注册，提交不一致密码，纠正后点击去登录。
  // 输入数据：昵称山雀，初始密码 x 和 y，修正为 x 和 x。
  // 预期行为：错误可纠正，成功后显示 12860319，返回时密码为空。
  const user = userEvent.setup();
  render(<Access variant="folio" onLogin={vi.fn()} />);
  await user.click(screen.getByRole("button", {name:"注册账号"}));
  await user.type(screen.getByLabelText("昵称"), "山雀");
  await user.type(screen.getByLabelText("密码"), "x");
  await user.type(screen.getByLabelText("确认密码"), "y");
  await user.click(screen.getByRole("button", {name:"注册"}));
  expect(screen.getByRole("alert")).toHaveTextContent("两次输入的密码不一致");
  await user.clear(screen.getByLabelText("确认密码"));
  await user.type(screen.getByLabelText("确认密码"), "x");
  await user.click(screen.getByRole("button", {name:"注册"}));
  expect(await screen.findByText("12860319")).toBeVisible();
  await user.click(screen.getByRole("button", {name:"去登录"}));
  expect(screen.getByLabelText("账号")).toHaveValue("12860319");
  expect(screen.getByLabelText("密码")).toHaveValue("");
});

it("登录输入报错后可重试，选择记住账号时仅留存数字账号", async () => {
  // 测试目标：检查登录表单边界并避免留存演示密码。
  // 构造方法：先提交短账号，再输入完整账号、空密码和有效密码，勾选记住账号后重新进入。
  // 输入数据：7 位账号 1234567、8 位账号 12345678、密码 testABC。
  // 预期行为：无效账号和空密码分别报错，成功仅恢复数字账号。
  const user = userEvent.setup();
  const enter = vi.fn();
  const page = <Access variant="relay" onLogin={enter} />;
  const view = render(page);
  const submit = screen.getByRole("button", {name:"登录"});
  await user.type(screen.getByLabelText("账号"), "1234567");
  await user.click(submit);
  expect(screen.getByRole("alert")).toHaveTextContent("8–12 位数字");
  await user.type(screen.getByLabelText("账号"), "8");
  await user.click(submit);
  expect(screen.getByRole("alert")).toHaveTextContent("请输入密码");
  expect(enter).not.toHaveBeenCalled();
  await user.type(screen.getByLabelText("密码"), "testABC");
  await user.click(screen.getByLabelText("记住账号"));
  await user.click(submit);
  await waitFor(() => expect(enter).toHaveBeenCalledOnce());
  view.unmount();
  render(page);
  expect(screen.getByLabelText("账号")).toHaveValue("12345678");
  expect(screen.getByLabelText("密码")).toHaveValue("");
  expect(JSON.stringify(sessionStorage)).not.toContain("testABC");
});

it("游戏键盘控制仅在插画区聚焦时生效", async () => {
  // 测试目标：验证游戏和表单的键盘输入互不影响。
  // 构造方法：以键盘聚焦插画、暂停、继续，随后切换到密码输入框。
  // 输入数据：空格、Escape、上方向键，以及密码中的空格字符。
  // 预期行为：游戏区可以起跑和继续，进入表单自动暂停并保留输入的空格。
  const user = userEvent.setup();
  render(<Login variant="tide" onLogin={vi.fn()} controls={null} />);
  const stage = screen.getByRole("button", { name:/小恐龙游戏/ });
  await user.tab();
  expect(stage).toHaveFocus();
  await user.keyboard(" ");
  expect(stage).toHaveAccessibleName(/跳跃/);
  await user.keyboard("{Escape}");
  expect(stage).toHaveAccessibleName(/继续游戏/);
  await user.keyboard("{ArrowUp}");
  expect(stage).toHaveAccessibleName(/跳跃/);
  await user.type(screen.getByLabelText("密码"), "a b");
  expect(stage).toHaveAccessibleName(/继续游戏/);
  expect(screen.getByLabelText("密码")).toHaveValue("a b");
});
