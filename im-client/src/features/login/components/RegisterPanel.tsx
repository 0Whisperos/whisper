import type { FormEvent } from "react";

import { ArrowLeft, ArrowRight, LoaderCircle } from "lucide-react";
import { PasswordField } from "./PasswordField";
import { useRegisterForm } from "../hooks/useRegisterForm";

interface RegisterPanelProps {
  onRegister: (nickname: string, password: string) => void | Promise<void>;
  onBackToLogin: () => void;
  onPauseGame: () => void;
}

export function RegisterPanel({ onRegister, onBackToLogin, onPauseGame }: RegisterPanelProps) {
  const {
    nickname,
    password,
    confirmPassword,
    errorMessage,
    isSubmitting,
    setNickname,
    setPassword,
    setConfirmPassword,
    submit,
  } = useRegisterForm(onRegister);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    onPauseGame();
    await submit();
  };

  const handleBackToLogin = () => {
    onPauseGame();
    onBackToLogin();
  };

  return (
    <section className="log-access" aria-label="注册区域" data-register-panel
      onPointerDown={onPauseGame} onFocus={onPauseGame} onInput={onPauseGame}>
      <div className="log-sheet" data-page="register">
        <div className="log-intro">
          <h1>创建账号</h1>
          <button className="log-link" type="button" disabled={isSubmitting} onClick={handleBackToLogin}>
            <ArrowLeft size={14} />返回登录
          </button>
        </div>
        <form className="log-form" data-register-form onSubmit={handleSubmit}>
          <label className="log-field">
            昵称
            <span className="log-field-inner">
              <input id="nickname" name="nickname" type="text" autoComplete="nickname" disabled={isSubmitting}
                placeholder="最多 15 个字符" value={nickname} onChange={event => setNickname(event.target.value)} />
            </span>
          </label>
          <PasswordField value={password} onChange={setPassword} confirmation={confirmPassword}
            onConfirm={setConfirmPassword} disabled={isSubmitting} />
          <button className="log-primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? <><LoaderCircle size={17} className="log-spin" />注册中...</> : <>注册<ArrowRight size={18} /></>}
          </button>
          {errorMessage && <p className="log-feedback" role="alert">{errorMessage}</p>}
        </form>
      </div>
    </section>
  );
}
