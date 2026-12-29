import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

interface PasswordFieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  confirmation?: string;
  onConfirm?: (value: string) => void;
}

export function PasswordField({ value, onChange, confirmation, onConfirm, disabled }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const type = visible ? "text" : "password";
  const id = onConfirm ? "register-password" : "password";
  const action = visible ? "隐藏密码" : "显示密码";
  return (
    <>
      <div className="log-field">
        <label htmlFor={id}>密码</label>
        <div className="log-field-inner">
          <input id={id} name="password" type={type} autoComplete={onConfirm ? "new-password" : "current-password"}
            placeholder={onConfirm ? "设置密码" : "请输入密码"} disabled={disabled}
            value={value} onChange={event => onChange(event.target.value)} />
          <button className="log-eye" type="button" aria-label={action} title={action} disabled={disabled}
            onClick={() => setVisible(current => !current)}>
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
      </div>
      {onConfirm && (
        <label className="log-field">
          确认密码
          <span className="log-field-inner">
            <input id="register-password-confirm" name="password-confirm" type={type}
              autoComplete="new-password" placeholder="请再次输入密码" disabled={disabled}
              value={confirmation} onChange={event => onConfirm(event.target.value)} />
          </span>
        </label>
      )}
    </>
  );
}
