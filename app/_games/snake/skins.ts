import type { GameSkin, SkinId } from "../skins";

export type SnakeColors = GameSkin<{
  boardA: string;
  boardB: string;
  snakeBody: string;
  snakeHead: string;
  eyeWhite: string;
  pupil: string;
  hudStroke: string;
  fruitFilter: string; // ctx.filter aplicado a los sprites de fruta
}>;

// overlay = velo de GAME OVER; textDim no se usa en snake (se mantiene por contrato).
export const SKINS: Record<SkinId, SnakeColors> = {
  classic: {
    background: "#000",
    text: "#fff",
    textDim: "rgba(255,255,255,0.65)",
    accent: "#fff",
    overlay: "rgba(0, 0, 0, 0.6)",
    boardA: "#a7d948",
    boardB: "#8ecc39",
    snakeBody: "#4a7cff",
    snakeHead: "#2f5fe0",
    eyeWhite: "#fff",
    pupil: "#000",
    hudStroke: "#000",
    fruitFilter: "none",
  },
  neon: {
    background: "#0a0a0f",
    text: "#e8faff",
    textDim: "rgba(232,250,255,0.6)",
    accent: "#b6ff00",
    overlay: "rgba(10, 10, 15, 0.75)",
    boardA: "#0f0f1a",
    boardB: "#141425",
    snakeBody: "#00f0ff",
    snakeHead: "#ff2bd6",
    eyeWhite: "#e8faff",
    pupil: "#0a0a0f",
    hudStroke: "#0a0a0f",
    fruitFilter: "saturate(1.8) brightness(1.15)",
  },
  retro: {
    background: "#1a1a0a",
    text: "#d4c896",
    textDim: "rgba(212,200,150,0.65)",
    accent: "#c8a832",
    overlay: "rgba(26, 26, 10, 0.7)",
    boardA: "#232310",
    boardB: "#1d1d0c",
    snakeBody: "#c8a832",
    snakeHead: "#d4c896",
    eyeWhite: "#1a1a0a",
    pupil: "#d4c896",
    hudStroke: "#1a1a0a",
    fruitFilter: "sepia(1) saturate(0.9) brightness(0.95)",
  },
};
