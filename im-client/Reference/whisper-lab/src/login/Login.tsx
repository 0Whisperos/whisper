import { type ReactNode } from "react";
import { Brand } from "../ui";
import { Game } from "./Game";
import { Access } from "./Access";
import type { Variant } from "./runner";
import "./login.css";
import { Harbor } from "./Harbor";
import type { HarborTheme } from "./useHarborTime";

interface LoginProps {
  variant: Variant;
  onLogin: () => void;
  controls: ReactNode;
  theme?: HarborTheme;
}

export function Login({ variant, onLogin, controls, theme = "light" }: LoginProps) {
  if (variant === "tide") {
    return (
      <main className="log-page log-tide">
        <Harbor theme={theme} controls={controls}/>
        <Access variant={variant} onLogin={onLogin}/>
      </main>
    );
  }
  return (
    <main className={"log-page log-" + variant}>
      <header className="log-head">
        <Brand />
        {controls}
      </header>
      <Game variant={variant} />
      <Access variant={variant} onLogin={onLogin} />
    </main>
  );
}
