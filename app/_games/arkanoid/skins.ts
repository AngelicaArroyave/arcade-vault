import type { GameSkin, SkinId } from "../skins";

export type ArkanoidColors = GameSkin<{
  pauseOverlay: string; // velo de la pausa
  button: string; // botón de nivel inactivo
  buttonBorder: string;
  buttonActiveText: string;
  spriteFilter: string; // ctx.filter aplicado a los sprites ("none" = sin cambio)
}>;

// accent = botón de nivel activo; overlay = velo de GAME OVER / victoria.
export const SKINS: Record<SkinId, ArkanoidColors> = {
  classic: {
    background: "#000",
    text: "#fff",
    textDim: "#fff",
    accent: "#f0c040",
    overlay: "rgba(0, 0, 0, 0.6)",
    pauseOverlay: "rgba(0, 0, 0, 0.65)",
    button: "#444",
    buttonBorder: "#fff",
    buttonActiveText: "#000",
    spriteFilter: "none",
  },
  neon: {
    background: "#0a0a0f",
    text: "#e8faff",
    textDim: "rgba(232,250,255,0.6)",
    accent: "#b6ff00",
    overlay: "rgba(10, 10, 15, 0.7)",
    pauseOverlay: "rgba(10, 10, 15, 0.75)",
    button: "#1a0a2a",
    buttonBorder: "#00f0ff",
    buttonActiveText: "#0a0a0f",
    spriteFilter: "saturate(2) brightness(1.2) contrast(1.1)",
  },
  retro: {
    background: "#1a1a0a",
    text: "#d4c896",
    textDim: "rgba(212,200,150,0.65)",
    accent: "#c8a832",
    overlay: "rgba(26, 26, 10, 0.7)",
    pauseOverlay: "rgba(26, 26, 10, 0.75)",
    button: "#3a3414",
    buttonBorder: "#d4c896",
    buttonActiveText: "#1a1a0a",
    spriteFilter: "sepia(1) saturate(1.6) hue-rotate(-8deg) brightness(0.95)",
  },
};
