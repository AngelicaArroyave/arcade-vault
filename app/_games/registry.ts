import { createArkanoidGame } from "./arkanoid/engine";
import { createAsteroidsGame } from "./asteroids/engine";
import { createSnakeGame } from "./snake/engine";
import { createTetrisGame } from "./tetris/engine";
import type { SkinId } from "./skins";
import type { GameCallbacks, GameEngine } from "./types";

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
};

export const REAL_GAMES: Record<string, RealGame> = {
  asteroides: {
    create: createAsteroidsGame,
    width: 800,
    height: 600,
    lives: 3,
    controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR",
  },
  tetris: {
    create: createTetrisGame,
    width: 800,
    height: 600,
    lives: 1,
    controls: "← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO CAÍDA",
  },
  arkanoid: {
    create: createArkanoidGame,
    width: 800,
    height: 600,
    lives: 3,
    controls: "RATÓN / ← → MOVER · P / ESC PAUSA",
  },
  snake: {
    create: createSnakeGame,
    width: 800,
    height: 600,
    lives: 1,
    controls: "← ↑ → ↓ / WASD MOVER",
  },
};
