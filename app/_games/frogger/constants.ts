export const COLS = 16;
export const ROWS = 14;
export const CELL = 40;
export const CANVAS_W = COLS * CELL; // 640
export const CANVAS_H = ROWS * CELL; // 560

// Zonas (índice de fila, 0 = arriba)
export const ROW_GOALS = 0;
export const ROW_RIVER_TOP = 1;
export const ROW_RIVER_BOT = 6;
export const ROW_SAFE_MID = 7;
export const ROW_ROAD_TOP = 8;
export const ROW_ROAD_BOT = 12;
export const ROW_START = 13;

export const START_COL = COLS / 2; // columna central de la fila de inicio

// Bocas destino: 5 bocas de 2 columnas cada una.
export const GOAL_COUNT = 5;
export const GOAL_WIDTH = 2;
export const GOAL_START_COLS = [1, 4, 7, 10, 13] as const;

export const JUMP_MS = 120;

export const INITIAL_LIVES = 3;
export const GAME_OVER_DELAY = 2;
export const MAX_DT = 50; // ms, tope por frame

// Puntuación
export const POINTS_PER_ROW = 10;
export const POINTS_GOAL = 50;
export const POINTS_ROUND = 200;
export const TIME_BONUS_FACTOR = 10;

// Temporizador de ronda (segundos)
export const ROUND_TIME = 15;
export const ROUND_TIME_STEP = 1; // se resta por nivel por encima de 1
export const MIN_ROUND_TIME = 8;

// Dificultad
export const LEVEL_SPEED_FACTOR = 1.15;

// Tortugas: ciclo de inmersión (ms)
export const TURTLE_VISIBLE_MS = 5000;
export const TURTLE_SUBMERGED_MS = 1500;
export const TURTLE_WARN_MS = 1200; // parpadeo previo a sumergirse
