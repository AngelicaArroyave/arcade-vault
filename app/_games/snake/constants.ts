export const CANVAS_W = 800;
export const CANVAS_H = 600;

export const CELL = 40;
export const COLS = 20;
export const ROWS = 15;

export const START_HEAD = { col: 10, row: 7 };
export const START_LENGTH = 3;
export const MAX_TURN_QUEUE = 2;

export const FRUIT_POINTS = 10;
export const FRUITS_PER_LEVEL = 5;

export const BASE_STEP_MS = 150;
export const STEP_FACTOR = 0.92;
export const MIN_STEP_MS = 60;

export const MAX_DT = 0.05;
export const GAME_OVER_DELAY = 2;
export const INITIAL_LIVES = 1;

export const FRUIT_BOX = 36;
export const FRUITS_IMAGE_SRC = "/games/snake/fruits.png";

export const BOARD_COLORS = ["#a7d948", "#8ecc39"] as const;
export const SNAKE_BODY_COLOR = "#4a7cff";
export const SNAKE_HEAD_COLOR = "#2f5fe0";
export const SNAKE_RADIUS = 8;
export const SNAKE_MARGIN = 2;
export const EYE_RADIUS = 5;
export const PUPIL_RADIUS = 2.5;

export type FruitSprite = { x: number; y: number; w: number; h: number };

export const FRUIT_SPRITES = {
  banana: { x: 34, y: 136, w: 110, h: 160 },
  orange: { x: 186, y: 136, w: 150, h: 160 },
  grape: { x: 378, y: 136, w: 110, h: 160 },
  garlic: { x: 540, y: 136, w: 130, h: 160 },
  eggplant: { x: 712, y: 136, w: 130, h: 160 },
  strawberry: { x: 894, y: 136, w: 110, h: 160 },
  cherry: { x: 1066, y: 136, w: 110, h: 160 },
  carrot: { x: 1228, y: 136, w: 130, h: 160 },
  mushroom: { x: 1400, y: 136, w: 130, h: 160 },
  broccoli: { x: 1582, y: 136, w: 110, h: 160 },
  watermelon: { x: 1734, y: 136, w: 150, h: 160 },
  pepper: { x: 1906, y: 136, w: 150, h: 160 },
  kiwi: { x: 2068, y: 136, w: 170, h: 160 },
  lemon: { x: 2250, y: 136, w: 140, h: 160 },
  peach: { x: 2432, y: 136, w: 130, h: 160 },
  peanut: { x: 2604, y: 136, w: 130, h: 160 },
  apple: { x: 2786, y: 136, w: 110, h: 160 },
  tomato: { x: 2948, y: 136, w: 130, h: 160 },
  berries: { x: 3110, y: 136, w: 150, h: 160 },
  grapes2: { x: 3302, y: 136, w: 110, h: 160 },
  pineapple: { x: 3454, y: 136, w: 150, h: 160 },
  melon: { x: 3637, y: 136, w: 130, h: 160 },
} as const satisfies Record<string, FruitSprite>;

export type FruitKind = keyof typeof FRUIT_SPRITES;

export const FRUIT_KINDS = Object.keys(FRUIT_SPRITES) as FruitKind[];
