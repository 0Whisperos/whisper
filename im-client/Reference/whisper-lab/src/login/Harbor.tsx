import type { ReactNode } from "react";
import { LayoutGrid, Moon, Monitor, Pause, Play, Sun } from "lucide-react";
import { Brand, Tool } from "../ui";
import { Artwork, Game } from "./Game";
import { useHarborTime, type HarborTheme } from "./useHarborTime";
import "./harbor.css";

function PreviewGame() {
  return (
    <div className="log-game" data-run="ready">
      <Artwork variant="tide"/>
      <div className="log-hud">
        <div className="log-game-hint"><Play size={14} fill="currentColor"/>开始游戏 <kbd>Space</kbd></div>
        <span className="log-score">00000</span>
      </div>
    </div>
  );
}

export function Harbor({ theme, controls, preview = false }: {
  theme: HarborTheme;
  controls?: ReactNode;
  preview?: boolean;
}) {
  const { phase, motion, animated, toggle } = useHarborTime(theme);
  const reduced = motion === "reduced";
  const paused = motion === "paused";
  const icon = reduced ? (phase === "day" ? Moon : Sun) : paused ? Play : Pause;
  const label = reduced ? (phase === "day" ? "切换至夜晚" : "切换至白天") : paused ? "继续昼夜变化" : "暂停昼夜变化";
  return (
    <div className="harbor-scene" data-phase={phase} data-motion={motion} data-tween={animated}>
      {preview ? <PreviewGame/> : <Game variant="tide"/>}
      <div className="harbor-head">
        <Brand/>
        {preview ? (
          <span className="harbor-tools">
            <Pause size={16}/><Sun size={16}/><Moon size={16}/><Monitor size={16}/><LayoutGrid size={18}/>
          </span>
        ) : (
          <div className="harbor-tools">
            <Tool className="harbor-toggle" icon={icon} label={label} size={16} onClick={toggle}/>
            {controls}
          </div>
        )}
      </div>
    </div>
  );
}
