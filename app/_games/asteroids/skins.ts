import type { GameSkin, SkinId } from "../skins";

export type AsteroidsColors = GameSkin<{
  ship: string;
  asteroid: string;
  bullet: string;
  flame: string;
  particleRgb: string; // "r,g,b" (el alpha se aplica al dibujar)
  powerUp: string;
}>;

// overlay = color del título de GAME OVER; textDim = subtítulo; accent = HUD 3x.
export const SKINS: Record<SkinId, AsteroidsColors> = {
  classic: {
    background: "#000",
    text: "#fff",
    textDim: "rgba(255,255,255,0.65)",
    accent: "#0ff",
    overlay: "#fff",
    ship: "#fff",
    asteroid: "#fff",
    bullet: "#fff",
    flame: "rgba(255, 130, 0, 0.85)",
    particleRgb: "255,255,255",
    powerUp: "#0ff",
  },
  neon: {
    background: "#0a0a0f",
    text: "#e8faff",
    textDim: "rgba(232,250,255,0.6)",
    accent: "#b6ff00",
    overlay: "#ff2bd6",
    ship: "#00f0ff",
    asteroid: "#ff2bd6",
    bullet: "#b6ff00",
    flame: "rgba(255, 43, 214, 0.9)",
    particleRgb: "0,240,255",
    powerUp: "#b6ff00",
  },
  retro: {
    background: "#1a1a0a",
    text: "#d4c896",
    textDim: "rgba(212,200,150,0.65)",
    accent: "#c8a832",
    overlay: "#c8a832",
    ship: "#d4c896",
    asteroid: "#c8a832",
    bullet: "#d4c896",
    flame: "rgba(200, 120, 30, 0.85)",
    particleRgb: "200,168,50",
    powerUp: "#c8a832",
  },
};
