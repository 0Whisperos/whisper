export type Variant = "tide" | "folio" | "relay";
export type RunState = "ready" | "running" | "paused" | "crashed";

export interface Run {
  state: RunState;
  y: number;
  velocity: number;
  ducking: boolean;
  distance: number;
  obstacle: number;
}

// Positions are expressed in courier widths so zooming never changes reaction time.
export function newRun(): Run {
  return { state: "ready", y: 0, velocity: 0, ducking: false, distance: 0, obstacle: 4.05 };
}

export function act(run: Run) {
  if (run.state === "crashed") Object.assign(run, newRun());
  if (run.state !== "running") {
    run.state = "running";
  } else if (run.y === 0 && !run.ducking) {
    run.velocity = 6.6;
  }
}

export function duck(run: Run, held: boolean) {
  if (run.state !== "running") return;
  if (held && run.y > 0) run.velocity = Math.min(run.velocity, -4);
  run.ducking = held && run.y === 0;
}

export function pause(run: Run) {
  if (run.state === "running") run.state = "paused";
  run.ducking = false;
}

export function step(run: Run, dt: number) {
  if (run.state !== "running") return;
  const speed = Math.min(5.5, 2.95 + run.distance * 0.037);
  const elapsed = Math.max(0, Math.min(dt, 0.05));
  const dx = elapsed * speed;
  run.distance += dx;
  run.obstacle -= dx;
  run.y = Math.max(0, run.y + run.velocity * elapsed - 8.5 * elapsed ** 2);
  run.velocity = run.y > 0 ? run.velocity - 17 * elapsed : 0;
  if (run.y < 0.33 && run.obstacle < 0.79 && run.obstacle > -0.09) {
    run.state = "crashed";
    run.ducking = false;
  } else if (run.obstacle < -3.5) {
    run.obstacle += 8.1 + Math.sin(run.distance * 4) * 0.85;
  }
}
