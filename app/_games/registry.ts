import { createArkanoidGame } from "./arkanoid/engine";
import { createAsteroidsGame } from "./asteroids/engine";
import { createFroggerGame } from "./frogger/engine";
import { createSnakeGame } from "./snake/engine";
import { createTetrisGame } from "./tetris/engine";
import type { SkinId } from "./skins";
import type { GameCallbacks, GameEngine } from "./types";

export type TouchButton = "up" | "down" | "left" | "right" | "a" | "b";

export type RealGame = {
  create: (
    c: HTMLCanvasElement,
    cb: GameCallbacks,
    skinId?: SkinId,
  ) => GameEngine;
  width: number;
  height: number;
  lives: number; // vidas iniciales del HUD de React (evita parpadeo antes del primer callback)
  controls: string; // línea de ayuda bajo la pantalla CRT
  touch: Partial<Record<TouchButton, string>>; // botones táctiles activos → etiqueta accesible
};

export const REAL_GAMES: Record<string, RealGame> = {
  asteroides: {
    create: createAsteroidsGame,
    width: 800,
    height: 600,
    lives: 3,
    controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR",
    touch: {
      left: "ROTAR IZQUIERDA",
      right: "ROTAR DERECHA",
      up: "PROPULSAR",
      a: "DISPARAR",
    },
  },
  tetris: {
    create: createTetrisGame,
    width: 800,
    height: 600,
    lives: 1,
    controls: "← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO CAÍDA",
    touch: {
      left: "MOVER IZQUIERDA",
      right: "MOVER DERECHA",
      down: "BAJAR",
      up: "ROTAR",
      a: "CAÍDA",
      b: "ROTAR",
    },
  },
  arkanoid: {
    create: createArkanoidGame,
    width: 800,
    height: 600,
    lives: 3,
    controls: "RATÓN / ← → MOVER · P / ESC PAUSA",
    touch: { left: "PALETA IZQUIERDA", right: "PALETA DERECHA" },
  },
  snake: {
    create: createSnakeGame,
    width: 800,
    height: 600,
    lives: 1,
    controls: "← ↑ → ↓ / WASD MOVER",
    touch: {
      up: "ARRIBA",
      down: "ABAJO",
      left: "IZQUIERDA",
      right: "DERECHA",
    },
  },
  frogger: {
    create: createFroggerGame,
    width: 640,
    height: 560,
    lives: 3,
    controls: "← ↑ → ↓ / WASD SALTAR",
    touch: {
      up: "SALTAR ARRIBA",
      down: "SALTAR ABAJO",
      left: "SALTAR IZQUIERDA",
      right: "SALTAR DERECHA",
    },
  },
};
