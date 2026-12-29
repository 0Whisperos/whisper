import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Avatar } from "../ui";
import { self } from "../friends/people";
import type { Variant } from "./runner";

type Page = "login" | "register" | "success";
const rememberedKey = "whisper.lab.remembered";
const issued = "12860319";

function readAccount() {
  try { return sessionStorage.getItem(rememberedKey) || ""; } catch { return ""; }
}

function validate(page: Page, identity: string, password: string, again: string) {
  if (page === "login" && !/^\d{8,12}$/.test(identity)) return "账号必须是 8–12 位数字";
  if (page === "register") {
    if (!identity.trim()) return "请输入昵称";
    if (Array.from(identity.trim()).length > 15) return "昵称不能超过 15 个字符";
  }
  if (!password) return "请输入密码";
  if (page === "register" && password !== again) return "两次输入的密码不一致";
  return "";
}

export function Access({ variant, onLogin }: { variant: Variant; onLogin: () => void }) {
  const [page, setPage] = useState<Page>("login");
  const [account, setAccount] = useState(readAccount);
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(Boolean(account));
  const [busy, setBusy] = useState<"demo" | "form" | null>(null);
  const [error, setError] = useState("");
  const timer = useRef(0);
  const register = page === "register";
  const isLogin = page === "login";
  const identity = register ? nickname : account;
  const setIdentity = register ? setNickname : setAccount;
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (next: Page) => {
    setPassword("");
    setConfirm("");
    setShow(false);
    setError("");
    setPage(next);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const invalid = validate(page, identity, password, confirm);
    if (invalid) { setError(invalid); return; }
    setBusy("form");
    setError("");
    timer.current = window.setTimeout(() => {
      setBusy(null);
      if (register) { change("success"); return; }
      try {
        if (remember) sessionStorage.setItem(rememberedKey, account);
        else sessionStorage.removeItem(rememberedKey);
      } catch { /* A sandboxed browser may disallow session storage. */ }
      onLogin();
    }, 350);
  };

  const demo = () => {
    setBusy("demo");
    setError("");
    timer.current = window.setTimeout(() => {
      setBusy(null);
      onLogin();
    }, 350);
  };

  return (
    <section className="log-access" aria-label={isLogin ? "登录区域" : "注册区域"}>
      <div className="log-sheet" data-page={page}>
        {page === "success" ? (
          <div className="log-success" role="status">
            <Check size={31} />
            <h1>注册成功</h1>
            <p>请记住你的 Whisper 账号</p>
            <strong>{issued}</strong>
            <button type="button" className="log-primary" onClick={() => { setAccount(issued); change("login"); }}>去登录 <ArrowRight size={18} /></button>
          </div>
        ) : (
          <>
            <div className="log-intro">
              <h1>{isLogin ? (variant === "relay" ? "登录 Whisper" : "欢迎回来") : "创建账号"}</h1>
              {register && <button type="button" className="log-link" disabled={!!busy} onClick={() => change("login")}><ArrowLeft size={14} /> 返回登录</button>}
            </div>
            <form className="log-form" onSubmit={submit} onInput={() => setError("")} autoComplete="off">
              <label className="log-field">
                <span>{register ? "昵称" : "账号"}</span>
                <span className="log-field-inner">
                  <input type="text" value={identity} disabled={!!busy} autoComplete="off" inputMode={register ? "text" : "numeric"}
                    onChange={event => setIdentity(event.target.value)} placeholder={register ? "最多 15 个字符" : "8–12 位数字账号"} />
                </span>
              </label>
              <div className="log-field">
                <label htmlFor="log-pass">密码</label>
                <div className="log-field-inner">
                  <input id="log-pass" type={show ? "text" : "password"} value={password} disabled={!!busy} autoComplete="new-password"
                    onChange={event => setPassword(event.target.value)} placeholder={register ? "设置密码" : "请输入密码"} />
                  <button type="button" className="log-eye" aria-label={show ? "隐藏密码" : "显示密码"} onClick={() => setShow(!show)}>
                    {show ? <EyeOff size={17}/> : <Eye size={17}/>}
                  </button>
                </div>
              </div>
              {register && <label className="log-field">
                <span>确认密码</span>
                <span className="log-field-inner">
                  <input type={show ? "text" : "password"} value={confirm} disabled={!!busy} autoComplete="new-password"
                    onChange={event => setConfirm(event.target.value)} placeholder="请再次输入密码" />
                </span>
              </label>}
              {isLogin && (
                <div className="log-options">
                  <label><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} disabled={!!busy} />记住账号</label>
                  <button type="button" className="log-link" disabled={!!busy} onClick={() => change("register")}>注册账号</button>
                </div>
              )}
              {error && <p className="log-error" role="alert">{error}</p>}
              <button type="submit" className="log-primary" disabled={!!busy}>
                {busy === "form" ? <><LoaderCircle size={17} className="log-spin" /> {register ? "注册中…" : "登录中…"}</>
                  : <>{register ? "注册" : "登录"}<ArrowRight size={18}/></>}
              </button>
            </form>
            {isLogin && (
              <div className="log-saved">
                <div className="log-saved-line"><span>已保存的账号</span></div>
                <button className="log-demo" type="button" onClick={demo} disabled={!!busy}>
                  <Avatar src={self.avatar} size={34} />
                  <span className="log-profile">{self.name} <small>{self.account}</small></span>
                  <span className="log-demo-text">{busy === "demo" ? "登录中…" : "使用演示账号"} <ChevronRight size={15} /></span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
