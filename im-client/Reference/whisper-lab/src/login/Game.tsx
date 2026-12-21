import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Play, RotateCcw, Pause } from "lucide-react";
import { act, duck, newRun, pause, step, type RunState, type Variant } from "./runner";
import { Courier, Obstacle } from "./Courier";
import { Coast } from "./Coast";
import { Forest } from "./Forest";
import { City } from "./City";
import { Promenade } from "./Promenade";
import "./game.css";
import "./palette.css";

const landscape = { tide: Coast, folio: Forest, relay: City };
const labels = { ready: "开始游戏", paused: "继续游戏", running: "跳跃", crashed: "再跑一次" };

export const Artwork = memo(function Artwork({ variant }: { variant: Variant }) {
  const Scene = landscape[variant];
  return (
    <>
      <div className="log-landscape"><Scene /></div>
      {variant === "tide" && <Promenade/>}
      <div className="log-road" />
      <div className="log-player"><Courier variant={variant} /></div>
      <div className="log-obstacle"><Obstacle variant={variant} /></div>
    </>
  );
});

export function Game({ variant }: { variant: Variant }) {
  const root = useRef<HTMLDivElement>(null);
  const run = useRef(newRun());
  const voyage = useRef(0);
  const [state, setState] = useState<RunState>("ready");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);

  const paint = useCallback(() => {
    const model = run.current;
    const node = root.current;
    if (!node) return;
    node.style.setProperty("--jump", String(-model.y));
    node.style.setProperty("--obstacle", String(model.obstacle));
    const travelled = variant === "tide" ? voyage.current : model.distance;
    node.style.setProperty("--road", String(-(travelled % 1)));
    node.dataset.duck = String(model.ducking);
    node.dataset.air = String(model.y > 0);
    setState(model.state);
    setScore(Math.floor(model.distance * 10));
    if (model.state === "crashed") setBest(last => Math.max(last, Math.floor(model.distance * 10)));
  }, [variant]);

  const suspend = useCallback(() => {
    pause(run.current);
    paint();
  }, [paint]);

  useEffect(() => {
    const hide = () => { if (document.hidden) suspend(); };
    window.addEventListener("blur", suspend);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("blur", suspend);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [suspend]);

  useEffect(() => {
    if (state !== "running") return;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const previous = run.current.distance;
      step(run.current, (now - last) / 1000);
      if (variant === "tide") {
        // Continue from the same view on restart, independently of the score.
        voyage.current += run.current.distance - previous;
        root.current?.style.setProperty("--harbor-voyage", String(voyage.current));
      }
      last = now;
      paint();
      if (run.current.state === "running") frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paint, state, variant]);

  const press = () => {
    act(run.current);
    paint();
  };

  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") duck(run.current, true);
    else if ([" ", "ArrowUp", "Enter"].includes(e.key)) {
      if (!e.repeat) act(run.current);
    } else if (e.key === "Escape" || e.key.toLowerCase() === "p") suspend();
    else return;
    e.preventDefault();
    e.stopPropagation();
    paint();
  };

  const Icon = state === "crashed" ? RotateCcw : state === "running" ? Pause : Play;
  const gameHint = state === "running" ? "空格跳跃 · ↓ 蹲伏 · Esc 暂停" : labels[state];

  return (
    <div
      className="log-game" ref={root} data-run={state} role="button" tabIndex={0}
      aria-label={`小恐龙游戏，${labels[state]}`}
      aria-description="单击或按空格、回车、上方向键开始或跳跃，下方向键蹲伏或加速落地，Esc 暂停。"
      onClick={event => {
        root.current?.focus({ preventScroll: true });
        if (run.current.state === "running" && (event.target as Element).closest(".log-game-hint")) suspend();
        else press();
      }}
      onBlur={suspend} onKeyDown={key}
      onKeyUp={e => { if (e.key === "ArrowDown") { duck(run.current, false); paint(); } }}
    >
      <Artwork variant={variant} />
      <div className="log-hud">
        <div className="log-game-hint">
          <Icon size={14} fill={state !== "crashed" ? "currentColor" : "none"} />
          <span aria-live="polite">{gameHint}</span>
          {state === "ready" && <kbd>Space</kbd>}
        </div>
        <span className="log-score">{best > 0 && <small>最高 {best}</small>} {String(score).padStart(5, "0")}</span>
      </div>
    </div>
  );
}
