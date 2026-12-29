import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import "../features/login/components/login.css";

import { DinoGamePanel } from "../features/login/components/DinoGamePanel";
import { LoginPanel } from "../features/login/components/LoginPanel";
import { RegisterPanel } from "../features/login/components/RegisterPanel";
import type { SavedUser } from "../features/login/types";

type LoginMode = "login" | "register";

interface LoginPageProps {
  savedUsers: SavedUser[];
  credentialWarning: string | null;
  isLoadingSavedUsers: boolean;
  onPasswordLogin: (account: string, password: string, autoLogin: boolean) => void | Promise<void>;
  onSavedUserLogin: (userId: number) => void | Promise<void>;
  onRegister: (nickname: string, password: string) => Promise<string>;
}

export function LoginPage({
  savedUsers,
  credentialWarning,
  isLoadingSavedUsers,
  onPasswordLogin,
  onSavedUserLogin,
  onRegister,
}: LoginPageProps) {
  const pauseGameRef = useRef<() => void>(() => undefined);
  const [mode, setMode] = useState<LoginMode>("login");
  const [initialAccount, setInitialAccount] = useState("");
  const [registrationSuccessAccount, setRegistrationSuccessAccount] = useState<string | null>(null);

  const handleRegister = async (nickname: string, password: string) => {
    const account = await onRegister(nickname, password);
    setRegistrationSuccessAccount(account);
  };

  const handleReturnToLogin = () => {
    setInitialAccount(registrationSuccessAccount ?? "");
    setRegistrationSuccessAccount(null);
    setMode("login");
  };

  return (
    <main className="log-page">
      <DinoGamePanel
        onControllerReady={(controller) => {
          pauseGameRef.current = controller.pause;
        }}
      />
      {registrationSuccessAccount ? (
        <div className="log-access">
          <section className="log-success" role="dialog" aria-labelledby="register-success-title">
            <h1 id="register-success-title">注册成功</h1>
            <p>请记住你的 Whisper 账号</p>
            <strong>{registrationSuccessAccount}</strong>
            <button className="log-primary" type="button" autoFocus onClick={handleReturnToLogin}>
              去登录 <ArrowRight size={18} />
            </button>
          </section>
        </div>
      ) : mode === "login" ? (
        <LoginPanel
          savedUsers={savedUsers}
          credentialWarning={credentialWarning}
          isLoadingSavedUsers={isLoadingSavedUsers}
          onPasswordLogin={onPasswordLogin}
          onSavedUserLogin={onSavedUserLogin}
          onOpenRegister={() => {
            setRegistrationSuccessAccount(null);
            setMode("register");
          }}
          initialAccount={initialAccount}
          onPauseGame={() => pauseGameRef.current()}
        />
      ) : (
        <RegisterPanel
          onRegister={handleRegister}
          onBackToLogin={() => {
            setRegistrationSuccessAccount(null);
            setMode("login");
          }}
          onPauseGame={() => pauseGameRef.current()}
        />
      )}
    </main>
  );
}
