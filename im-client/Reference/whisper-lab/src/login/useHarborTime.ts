import { useEffect, useRef, useState } from "react";

export type HarborTheme = "light" | "dark";
type Phase = "day" | "night";

function useMotionPreference() {
  const [reduced, setReduced] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  useEffect(() => {
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    preference?.addEventListener("change", update);
    return () => preference?.removeEventListener("change", update);
  }, []);
  return reduced;
}

const interval = 8000;
const other = (phase: Phase) => phase === "day" ? "night" : "day";

// Keep the coast's clock separate from the saved appearance and game physics.
// Only the phase boundary needs a React update. CSS interpolates the light.
export function useHarborTime(theme: HarborTheme) {
  const reduced = useMotionPreference();
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const [phase, setPhase] = useState<Phase>(theme === "light" ? "day" : "night");
  const [animated, setAnimated] = useState(false);
  const remaining = useRef(interval);
  const motion = reduced ? "reduced" : paused || hidden ? "paused" : "playing";

  useEffect(() => {
    const onChange = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  useEffect(() => {
    remaining.current = interval;
    setAnimated(false);
    setPhase(theme === "light" ? "day" : "night");
  }, [theme, reduced]);

  useEffect(() => {
    if (motion !== "playing") return;
    let started = performance.now();
    const tick = () => {
      setAnimated(true);
      setPhase(other);
      started = performance.now();
      remaining.current = interval;
      timer = window.setTimeout(tick, interval);
    };
    let timer = window.setTimeout(tick, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - started));
    };
  }, [motion, theme]);

  const toggle = () => reduced ? setPhase(other) : setPaused(value => !value);
  return { phase, animated, motion, toggle };
}
