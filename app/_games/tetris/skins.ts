import type { GameSkin, SkinId } from "../skins";

export type TetrisColors = GameSkin<{
  board: string; // fondo del tablero
  grid: string; // líneas de la cuadrícula
  label: string; // etiquetas SCORE/LINES/LEVEL/NEXT
  pieces: (string | null)[]; // índice de pieza → color; 0 = vacío, 8 = N (anillo 3×3)
  blockHighlight: string; // brillo interior del bloque
}>;

// textDim = etiquetas del panel; accent = títulos de overlay; overlay = velo de pausa/game over.
export const SKINS: Record<SkinId, TetrisColors> = {
  // Valores idénticos a los COLOR_* y COLORS originales del motor.
  classic: {
    background: "#0f0f17",
    text: "#e8e8f0",
    textDim: "#8a8aa0",
    accent: "#e8e8f0",
    overlay: "rgba(0,0,0,0.6)",
    board: "#1a1a25",
    grid: "#22222e",
    label: "#8a8aa0",
    pieces: [
      null,
      "#4dd0e1", // I
      "#ffd54f", // O
      "#ba68c8", // T
      "#81c784", // S
      "#e57373", // Z
      "#90caf9", // J
      "#ffb74d", // L
      "#9e9e9e", // N (tuerca)
    ],
    blockHighlight: "rgba(255,255,255,0.12)",
  },
  neon: {
    background: "#0a0a0f",
    text: "#e8faff",
    textDim: "rgba(232,250,255,0.6)",
    accent: "#b6ff00",
    overlay: "rgba(10, 10, 15, 0.75)",
    board: "#0f0f1a",
    grid: "#1c1c33",
    label: "rgba(232,250,255,0.6)",
    pieces: [
      null,
      "#00f0ff", // I cian
      "#ffe600", // O amarillo
      "#ff2bd6", // T magenta
      "#b6ff00", // S lima
      "#ff3b5c", // Z rojo coral
      "#5c7bff", // J azul eléctrico
      "#ff9100", // L naranja
      "#e8faff", // N blanco hielo
    ],
    blockHighlight: "rgba(255,255,255,0.3)",
  },
  retro: {
    background: "#1a1a0a",
    text: "#d4c896",
    textDim: "rgba(212,200,150,0.65)",
    accent: "#c8a832",
    overlay: "rgba(26, 26, 10, 0.7)",
    board: "#232310",
    grid: "#2e2e16",
    label: "rgba(212,200,150,0.65)",
    pieces: [
      null,
      "#d4c896", // I crema
      "#c8a832", // O ocre
      "#8a6070", // T ciruela apagado
      "#8a9a3c", // S oliva
      "#a0541e", // Z óxido
      "#5f7a78", // J verde azulado polvoriento
      "#d08a38", // L ámbar
      "#6b6238", // N caqui oscuro
    ],
    blockHighlight: "rgba(212,200,150,0.18)",
  },
};
