// Valores idénticos al juego original en JavaScript plano (03-tetris/game.js)
export const COLS = 10;
export const ROWS = 20;
export const BLOCK = 30;

// índice de pieza → color (0 = vacío)
export const COLORS: (string | null)[] = [
  null,
  "#4dd0e1", // I
  "#ffd54f", // O
  "#ba68c8", // T
  "#81c784", // S
  "#e57373", // Z
  "#90caf9", // J
  "#ffb74d", // L
  "#9e9e9e", // N (tuerca)
];

export const PIECES: number[][][] = [
  [],
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
  [
    [8, 8, 8],
    [8, 0, 8],
    [8, 8, 8],
  ], // N (anillo 3×3)
];

export const PIECE_TYPES = 8;
export const LINE_SCORES = [0, 100, 300, 500, 800];
export const KICKS = [0, -1, 1, -2, 2];
export const INITIAL_DROP_INTERVAL = 1000; // ms

// Valores nuevos de la integración
export const W = 800;
export const H = 600;
export const BOARD_X = 250;
export const BOARD_Y = 0;
export const MAX_SCORE = 1_000_000;
export const GAME_OVER_DELAY = 2; // s
export const MAX_DT = 0.05; // s

// Paleta fija (tema oscuro del original)
export const COLOR_BG = "#0f0f17";
export const COLOR_BOARD = "#1a1a25";
export const COLOR_GRID = "#22222e";
export const COLOR_TEXT = "#e8e8f0";
export const COLOR_LABEL = "#8a8aa0";

// Panel izquierdo (SCORE, LINES, LEVEL) y derecho (NEXT)
export const FONT = "monospace";
export const LABEL_FONT_SIZE = 20;
export const VALUE_FONT_SIZE = 28;
export const PANEL_LEFT_X = 20;
export const PANEL_LEFT_Y = 60;
export const PANEL_ROW_GAP = 100;
export const PANEL_RIGHT_X = 570;
export const NEXT_LABEL_Y = 60;
export const NEXT_BOX_X = 570;
export const NEXT_BOX_Y = 80;
export const NEXT_BOX_SIZE = 120;
