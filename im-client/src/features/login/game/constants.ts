import type { ObstacleConfig } from "./types";

export const FPS = 60;
export const FRAME_MS = 1000 / FPS;
export const RUN_FRAME_DELAYS = [60, 70] as const;
export const DINO_WIDTH = 44;
export const DINO_HEIGHT = 47;
export const DINO_DUCK_WIDTH = 42;
export const DINO_DUCK_HEIGHT = 22;
export const INITIAL_SPEED = 6;
export const MAX_SPEED = 13;
export const ACCELERATION = 0.001;
export const GRAVITY = 0.6;
export const INITIAL_JUMP_VELOCITY = -11;
export const DROP_VELOCITY = -5.5;
export const SPEED_DROP_COEFFICIENT = 3;
export const JUMP_MIN_HEIGHT = 38;

export const OBSTACLE_TYPES: Record<"small" | "large", ObstacleConfig> = {
  small: { width: 17, height: 17, minGap: 230, multipleSpeed: 7 },
  large: { width: 25, height: 25, minGap: 230, multipleSpeed: 7 },
};

export const DINO_COLLISION_BOXES = {
  running: [
    { x: 21, y: 3, width: 15, height: 23 },
    { x: 33, y: 14, width: 10, height: 13 },
    { x: 14, y: 10, width: 10, height: 18 },
    { x: 9, y: 26, width: 21, height: 13 },
    { x: 3, y: 30, width: 12, height: 7 },
    { x: 14, y: 38, width: 10, height: 8 },
    { x: 25, y: 38, width: 10, height: 8 },
  ],
  ducking: [{ x: 1, y: 3, width: 39, height: 18 }],
} as const;

// Hit boxes follow the wide base and narrow tip of the harbor traffic cones.
export const CONE_COLLISION_BOXES = {
  small: [
    { x: 2, y: 11, width: 13, height: 5 },
    { x: 5, y: 6, width: 7, height: 5 },
    { x: 6, y: 2, width: 5, height: 4 },
  ],
  large: [
    { x: 3, y: 16, width: 19, height: 8 },
    { x: 7, y: 8, width: 11, height: 8 },
    { x: 9, y: 2, width: 7, height: 6 },
  ],
} as const;
