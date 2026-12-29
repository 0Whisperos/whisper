import { memo, useEffect, type CSSProperties, type KeyboardEvent } from "react";
import { Monitor, Moon, Pause, Play, RotateCcw, Sun } from "lucide-react";

import { useAppearance } from "../../../shared/ui/Appearance";
import { WhisperBrand } from "../../../shared/ui/WhisperBrand";
import { DINO_WIDTH } from "../game/constants";
import { Coast } from "../game/harbor/Coast";
import { HarborCourier, HarborObstacle } from "../game/harbor/HarborCourier";
import { Promenade } from "../game/harbor/Promenade";
import { useHarborTime } from "../game/harbor/useHarborTime";
import { useDinoGame } from "../game/useDinoGame";
import "../game/harbor/harbor.css";

const actions = { ready: "开始游戏", paused: "继续游戏", running: "跳跃", crashed: "再跑一次" };
const appearances = [["light", "浅色", Sun], ["dark", "深色", Moon], ["system", "跟随系统", Monitor]] as const;

interface DinoGamePanelProps {
  onControllerReady: (controller: { pause: () => void }) => void;
}

const Scenery = memo(function Scenery() {
  return (
    <>
      <div className="log-landscape"><Coast /></div>
      <Promenade />
      <div className="log-road" />
      <div className="log-player"><HarborCourier /></div>
    </>
  );
});

function HarborGame({ onControllerReady }: DinoGamePanelProps) {
  const { snapshot, advance, duck, pause, jump, voyage, best } = useDinoGame();
  const { state, score, dino, obstacles } = snapshot;
  useEffect(() => { onControllerReady({ pause }); }, [onControllerReady, pause]);

  const handleKey = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowDown") duck(true);
    else if (event.key === "Escape" || event.key.toLowerCase() === "p") pause();
    else if ([" ", "Enter", "ArrowUp"].includes(event.key)) {
      if (!event.repeat) advance();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const Icon = state === "running" ? Pause : state === "crashed" ? RotateCcw : Play;
  const track = {
    "--jump": jump,
    "--road": -(voyage % 1),
    "--harbor-far": -(voyage * 1.35 % 1130) + "px",
    "--harbor-near": -(voyage * 3.6 % 1130) + "px",
  } as CSSProperties;

  return (
    <div
      className="log-game" role="button" tabIndex={0} style={track} data-game-panel
      data-run={state} data-duck={dino.ducking} data-air={!dino.grounded}
      aria-label={`小恐龙游戏，${actions[state]}`}
      aria-description="单击或按空格、回车、上方向键开始或跳跃，下方向键蹲伏或加速落地，Esc 暂停。"
      onClick={event => {
        event.currentTarget.focus({ preventScroll: true });
        if (state === "running" && (event.target as Element).closest(".log-game-hint")) pause();
        else advance();
      }}
      onBlur={pause}
      onKeyDown={handleKey}
      onKeyUp={event => { if (event.key === "ArrowDown") duck(false); }}
    >
      <Scenery />
      {obstacles.map((obstacle, index) => (
        <div key={index} className="log-obstacle" style={{
          "--obstacle": (obstacle.x - dino.x) / DINO_WIDTH,
          "--span": obstacle.width / DINO_WIDTH,
        } as CSSProperties}>
          {Array.from({ length: obstacle.count }, (_, i) => <HarborObstacle key={i} />)}
        </div>
      ))}
      <div className="log-hud">
        <div className="log-game-hint">
          <Icon size={14} fill={state === "crashed" ? "none" : "currentColor"} />
          <span aria-live="polite">{state === "running" ? "空格跳跃 · ↓ 蹲伏 · Esc 暂停" : actions[state]}</span>
          {state === "ready" && <kbd>Space</kbd>}
        </div>
        <span className="log-score">
          {best > 0 && <small>最高 {best}</small>}
          <span data-score>{String(Math.floor(score)).padStart(5, "0")}</span>
        </span>
      </div>
    </div>
  );
}

export function DinoGamePanel({ onControllerReady }: DinoGamePanelProps) {
  const { appliedTheme, themeMode, setThemeMode } = useAppearance();
  const { phase, motion, animated, toggle } = useHarborTime(appliedTheme);
  const reduced = motion === "reduced";
  const paused = motion === "paused";
  const ToggleIcon = reduced ? (phase === "day" ? Moon : Sun) : paused ? Play : Pause;
  const label = reduced ? (phase === "day" ? "切换至夜晚" : "切换至白天") : paused ? "继续昼夜变化" : "暂停昼夜变化";

  return (
    <section className="harbor-scene" aria-label="小恐龙小游戏区域" data-phase={phase}
      data-motion={motion} data-tween={animated}>
      <HarborGame onControllerReady={onControllerReady} />
      <header className="harbor-head">
        <WhisperBrand />
        <div className="harbor-tools">
          <button type="button" className="harbor-toggle" aria-label={label} title={label} onClick={toggle}>
            <ToggleIcon size={16} />
          </button>
          <div className="harbor-themes" role="group" aria-label="外观">
            {appearances.map(([value, name, ThemeIcon]) => (
              <button key={value} type="button" aria-label={name} title={name} aria-pressed={themeMode === value}
                onClick={() => setThemeMode(value)}>
                <ThemeIcon size={16} />
              </button>
            ))}
          </div>
        </div>
      </header>
    </section>
  );
}
