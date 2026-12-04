import { COLS, FRUIT_BOX, ROWS, type FruitSprite } from "./constants";

export type Cell = { col: number; row: number };

export const wrapCol = (col: number): number => (col + COLS) % COLS;
export const wrapRow = (row: number): number => (row + ROWS) % ROWS;

// Elige al azar entre las celdas libres. `null` si el tablero está lleno.
export function randomFreeCell(
  snake: readonly Cell[],
  random: () => number,
): Cell | null {
  const occupied = new Set(snake.map((c) => c.row * COLS + c.col));
  const free: Cell[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      if (!occupied.has(row * COLS + col)) free.push({ col, row });
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(random() * free.length)];
}

// Escala para que el sprite quepa en FRUIT_BOX conservando la proporción.
export const fruitScale = (sprite: FruitSprite): number =>
  FRUIT_BOX / Math.max(sprite.w, sprite.h);
