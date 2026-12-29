import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthApiError } from "../api";
import { LoginPanel } from "./LoginPanel";

describe("LoginPanel", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the login form fields, auto-login toggle, and saved-user area", () => {
    // Test goal: verify the login panel exposes password login controls and the saved-user entry area.
    // Construction: render LoginPanel with no saved users and query by user-visible labels and roles.
    // Input data: empty savedUsers and isLoadingSavedUsers=false.
    // Expected behavior: account/password fields, auto-login checkbox, login button, and saved-user area are present.
    renderLoginPanel();

    expect(screen.getByLabelText("账号")).toBeInTheDocument();
    expect(screen.getByLabelText("密码")).toBeInTheDocument();
    expect(screen.getByLabelText("自动登录")).toBeInTheDocument();
    expect(screen.queryByText("忘记密码")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "登录" })).toBeInTheDocument();
    expect(screen.getByLabelText("已保存用户")).toBeInTheDocument();
  });

  it("validates credentials before requesting password login", async () => {
    // Test goal: verify account must be 8-12 digits and password must be non-empty before submission.
    // Construction: render LoginPanel, type an invalid account, and submit the form.
    // Input data: account alice and password secret.
    // Expected behavior: a validation message is shown and onPasswordLogin is not called.
    const user = userEvent.setup();
    const onPasswordLogin = vi.fn();
    const onPauseGame = vi.fn();

    renderLoginPanel({ onPasswordLogin, onPauseGame });

    await user.type(screen.getByLabelText("账号"), "alice");
    await user.type(screen.getByLabelText("密码"), "secret");
    onPauseGame.mockClear();
    await user.click(screen.getByRole("button", { name: "登录" }));

    expect(onPauseGame).toHaveBeenCalled();
    expect(screen.getByText("账号必须是 8-12 位数字")).toBeInTheDocument();
    expect(onPasswordLogin).not.toHaveBeenCalled();
  });

  it("passes the auto-login choice with password login", async () => {
    // Test goal: verify the auto-login checkbox controls the flag sent with password login.
    // Construction: render LoginPanel, fill valid credentials, enable auto-login, and submit.
    // Input data: account 12345678, password secret, auto-login checked.
    // Expected behavior: onPasswordLogin receives account, password, and true.
    const user = userEvent.setup();
    const onPasswordLogin = vi.fn().mockResolvedValue(undefined);

    renderLoginPanel({ onPasswordLogin });

    await user.type(screen.getByLabelText("账号"), "12345678");
    await user.type(screen.getByLabelText("密码"), "secret");
    await user.click(screen.getByLabelText("自动登录"));
    await user.click(screen.getByRole("button", { name: "登录" }));

    await waitFor(() => {
      expect(onPasswordLogin).toHaveBeenCalledWith("12345678", "secret", true);
    });
  });

  it("disables submission while password login is pending", async () => {
    // Test goal: verify duplicate password-login submissions are blocked while the request is pending.
    // Construction: render LoginPanel with onPasswordLogin returning a never-resolving promise and submit valid credentials.
    // Input data: account 12345678 and password secret.
    // Expected behavior: the submit button shows 登录中... and is disabled.
    const user = userEvent.setup();
    const onPasswordLogin = vi.fn().mockReturnValue(new Promise(() => undefined));

    renderLoginPanel({ onPasswordLogin });

    await user.type(screen.getByLabelText("账号"), "12345678");
    await user.type(screen.getByLabelText("密码"), "secret");
    await user.click(screen.getByRole("button", { name: "登录" }));

    expect(screen.getByRole("button", { name: "登录中..." })).toBeDisabled();
  });

  it("logs in through a saved user button", async () => {
    // Test goal: verify clicking a saved user starts the saved refresh-token login flow.
    // Construction: render LoginPanel with one saved user and click its account button.
    // Input data: saved user { userId: 20001, account: "00123456" }.
    // Expected behavior: onSavedUserLogin receives userId 20001.
    const user = userEvent.setup();
    const onSavedUserLogin = vi.fn().mockResolvedValue(undefined);

    renderLoginPanel({
      savedUsers: [{ userId: 20001, account: "00123456" }],
      onSavedUserLogin,
    });

    await user.click(screen.getByRole("button", { name: "00123456" }));

    await waitFor(() => {
      expect(onSavedUserLogin).toHaveBeenCalledWith(20001);
    });
  });

  it("shows a saved-user expiration message when saved login is invalid", async () => {
    // Test goal: verify an invalid saved refresh token produces a user-facing recovery message.
    // Construction: render LoginPanel with one saved user and make onSavedUserLogin reject with invalid_refresh_token.
    // Input data: saved user 20001 and AuthApiError("invalid_refresh_token").
    // Expected behavior: the panel asks the user to enter account and password again.
    const user = userEvent.setup();
    const onSavedUserLogin = vi.fn().mockRejectedValue(new AuthApiError("invalid_refresh_token"));

    renderLoginPanel({
      savedUsers: [{ userId: 20001, account: "00123456" }],
      onSavedUserLogin,
    });

    await user.click(screen.getByRole("button", { name: "00123456" }));

    expect(await screen.findByText("保存的登录已失效，请重新输入账号密码。")).toBeInTheDocument();
  });

  it("supports choosing a saved account and prevents concurrent password login", async () => {
    // 测试目标：多账号切换时按用户 ID 登录，避免与密码登录并发。
    // 构造方法：提供两个已保存账号，选中第二项并点击快捷登录，让回调保持等待。
    // 输入数据：账号 00123456、00888888，对应 ID 1、2。
    // 预期行为：只提交第二个用户 ID，同时禁用账号选择、表单登录和注册。
    const user = userEvent.setup();
    const onSavedUserLogin = vi.fn().mockReturnValue(new Promise(() => undefined));
    renderLoginPanel({
      savedUsers: [{ userId: 1, account: "00123456" }, { userId: 2, account: "00888888" }],
      onSavedUserLogin,
    });
    const picker = screen.getByRole("combobox", { name: "选择已保存账号" });
    await user.selectOptions(picker, "2");
    await user.click(screen.getByRole("button", { name: "00888888" }));
    expect(onSavedUserLogin).toHaveBeenCalledExactlyOnceWith(2);
    expect(picker).toBeDisabled();
    expect(screen.getByRole("button", { name: "登录" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "注册" })).toBeDisabled();
  });

  it("keeps the password while toggling its visibility", async () => {
    // 测试目标：密码显隐不改变输入内容或触发登录。
    // 构造方法：填入密码，依次点按显示与隐藏。
    // 输入数据：秘密字符串 abc123。
    // 预期行为：切换为明文再回到密码类型，值保留且登录回调未调用。
    const user = userEvent.setup();
    const onPasswordLogin = vi.fn();
    renderLoginPanel({ onPasswordLogin });
    const password = screen.getByLabelText("密码");
    await user.type(password, "abc123");
    await user.click(screen.getByRole("button", { name: "显示密码" }));
    expect(password).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "隐藏密码" }));
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveValue("abc123");
    expect(onPasswordLogin).not.toHaveBeenCalled();
  });
});

function renderLoginPanel(overrides: Partial<Parameters<typeof LoginPanel>[0]> = {}) {
  return render(
    <LoginPanel
      savedUsers={[]}
      credentialWarning={null}
      isLoadingSavedUsers={false}
      onPasswordLogin={() => undefined}
      onSavedUserLogin={() => undefined}
      onOpenRegister={() => undefined}
      onPauseGame={() => undefined}
      {...overrides}
    />,
  );
}
