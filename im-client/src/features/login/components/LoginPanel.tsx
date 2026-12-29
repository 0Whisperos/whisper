import type { FormEvent } from "react";
import { useState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { PasswordField } from "./PasswordField";
import { SavedAccount } from "./SavedAccount";

import { AuthApiError } from "../api";
import { useLoginForm } from "../hooks/useLoginForm";
import type { SavedUser } from "../types";

interface LoginPanelProps {
  savedUsers: SavedUser[];
  credentialWarning: string | null;
  isLoadingSavedUsers: boolean;
  onPasswordLogin: (account: string, password: string, autoLogin: boolean) => void | Promise<void>;
  onSavedUserLogin: (userId: number) => void | Promise<void>;
  onOpenRegister: () => void;
  initialAccount?: string;
  onPauseGame: () => void;
}

export function LoginPanel({
  savedUsers,
  credentialWarning,
  isLoadingSavedUsers,
  onPasswordLogin,
  onSavedUserLogin,
  onOpenRegister,
  initialAccount,
  onPauseGame,
}: LoginPanelProps) {
  const {
    account,
    password,
    autoLogin,
    errorMessage,
    isSubmitting,
    setAccount,
    setPassword,
    setAutoLogin,
    submit,
    clearError,
  } = useLoginForm(onPasswordLogin, initialAccount);
  const [savedUserError, setSavedUserError] = useState<string | null>(null);
  const [activeSavedUserId, setActiveSavedUserId] = useState<number | null>(null);

  const busy = isSubmitting || activeSavedUserId !== null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setSavedUserError(null);
    onPauseGame();
    await submit();
  };

  const handleSavedUserLogin = async (user: SavedUser) => {
    onPauseGame();
    setSavedUserError(null);
    clearError();
    setActiveSavedUserId(user.userId);
    try {
      await onSavedUserLogin(user.userId);
    } catch (error) {
      setSavedUserError(toSavedUserErrorMessage(error));
    } finally {
      setActiveSavedUserId(null);
    }
  };

  return (
    <section className="log-access" aria-label="登录区域" data-login-panel
      onPointerDown={onPauseGame} onFocus={onPauseGame} onInput={onPauseGame}>
      <div className="log-sheet">
        <div className="log-intro"><h1>欢迎回来</h1></div>
        <SavedAccount users={savedUsers} loading={isLoadingSavedUsers} busy={busy}
          pending={activeSavedUserId !== null} onLogin={handleSavedUserLogin} />
        <form className="log-form" data-login-form onSubmit={handleSubmit}
          onInput={() => { setSavedUserError(null); clearError(); }}>
          <label className="log-field">
            账号
            <span className="log-field-inner">
              <input id="account" name="account" type="text" inputMode="numeric" autoComplete="username"
                placeholder="8–12 位数字账号" disabled={busy} value={account}
                onChange={event => setAccount(event.target.value)} />
            </span>
          </label>
          <PasswordField value={password} onChange={setPassword} disabled={busy} />
          <div className="log-options">
            <label>
              <input type="checkbox" checked={autoLogin} disabled={busy}
                onChange={event => setAutoLogin(event.target.checked)} />
              自动登录
            </label>
            <button className="log-link" type="button" aria-label="注册" disabled={busy}
              onClick={() => { onPauseGame(); onOpenRegister(); }}>注册账号</button>
          </div>
          <button className="log-primary" type="submit" disabled={busy}>
            {isSubmitting ? <><LoaderCircle className="log-spin" size={17} />登录中...</> : <>登录<ArrowRight size={18} /></>}
          </button>
          {(credentialWarning || errorMessage || savedUserError) && (
            <div className="log-feedback">
              {credentialWarning && <p role="status">{credentialWarning}</p>}
              {(errorMessage || savedUserError) && <p role="alert">{errorMessage || savedUserError}</p>}
            </div>
          )}
        </form>
      </div>
    </section>
  );
}

function toSavedUserErrorMessage(error: unknown): string {
  if (error instanceof AuthApiError) {
    switch (error.code) {
      case "invalid_refresh_token":
      case "refresh_token_expired":
        return "保存的登录已失效，请重新输入账号密码。";
      case "network_error":
        return "网络连接失败，请检查服务是否启动。";
      case "no_available_chat_node":
        return "当前没有可用的聊天服务，请稍后重试。";
      default:
        return "保存用户登录失败，请重新输入账号密码。";
    }
  }
  return "保存用户登录失败，请重新输入账号密码。";
}
