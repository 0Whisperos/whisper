import { useCallback, useEffect, useRef, useState } from "react";

import { DINO_HEIGHT, DINO_WIDTH, FPS, FRAME_MS } from "./constants";
import { createGameController } from "./state";

// The simulation lives in track coordinates. Scaling the artwork with the
// window must not move an obstacle closer to the player or change the score.
function newTrack() {
  const controller = createGameController();
  controller.resize(640, 360);
  return controller;
}

const GAME_RATE = 0.65;

export function useDinoGame() {
  const [controller] = useState(newTrack);
  const [{ snapshot, voyage }, redraw] = useState(() => ({ snapshot: controller.snapshot(), voyage: 0 }));
  const [best, setBest] = useState(0);
  const distance = useRef(0);

  const paint = useCallback(() => {
    const next = controller.snapshot();
    redraw({ snapshot: next, voyage: distance.current });
    if (next.state === "crashed") setBest(previous => Math.max(previous, Math.floor(next.score)));
  }, [controller]);

  const pause = useCallback(() => {
    if (controller.model.state !== "running") return;
    controller.pause();
    paint();
  }, [controller, paint]);

  useEffect(() => {
    const onVisibility = () => { if (document.hidden) pause(); };
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pause]);

  useEffect(() => {
    if (snapshot.state !== "running") return;
    let frame = 0;
    let last = performance.now();
    let elapsed = 0;
    const tick = (now: number) => {
      if (controller.model.state !== "running") return;
      // Fixed simulation steps keep jumping and collision detection consistent
      // across high-refresh displays. Discard long stalls after a suspension.
      elapsed += Math.min(100, Math.max(0, now - last)) * GAME_RATE;
      last = now;
      if (elapsed >= FRAME_MS) {
        while (elapsed >= FRAME_MS && controller.model.state === "running") {
          controller.step(FRAME_MS);
          distance.current += controller.model.currentSpeed * FPS * FRAME_MS / 1000 / DINO_WIDTH;
          elapsed -= FRAME_MS;
        }
        paint();
      }
      if (controller.model.state === "running") frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [controller, paint, snapshot.state]);

  function advance() {
    if (controller.model.state === "running") controller.jump();
    else controller.start();
    paint();
  }

  function duck(held: boolean) {
    controller.duck(held);
    paint();
  }

  return {
    snapshot, advance, duck, pause, best,
    jump: (snapshot.dino.y - snapshot.dino.groundY) / DINO_HEIGHT,
    voyage,
  };
}
