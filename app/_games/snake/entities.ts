import type { SnakeColors } from "./skins";
import {
  CANVAS_H,
  CANVAS_W,
  CELL,
  COLS,
  EYE_RADIUS,
  FRUIT_KINDS,
  FRUIT_SPRITES,
  PUPIL_RADIUS,
  ROWS,
  SNAKE_MARGIN,
  SNAKE_RADIUS,
  START_HEAD,
  START_LENGTH,
  type FruitKind,
} from "./constants";
import {
  fruitScale,
  randomFreeCell,
  wrapCol,
  wrapRow,
  type Cell,
} from "./utils";

export type Dir = { dx: number; dy: number };
export type Fruit = Cell & { kind: FruitKind };

export type StepResult = {
  snake: Cell[];
  ate: boolean;
  collided: boolean;
};

export const START_DIR: Dir = { dx: 1, dy: 0 };

// Cabeza primero: (10,7), (9,7), (8,7).
export function createSnake(): Cell[] {
  return Array.from({ length: START_LENGTH }, (_, i) => ({
    col: START_HEAD.col - i,
    row: START_HEAD.row,
  }));
}

// Avanza una celda. Si no come, quita la cola antes de evaluar la colisión,
// así la cabeza puede entrar en la celda que la cola acaba de dejar.
export function stepSnake(
  snake: readonly Cell[],
  dir: Dir,
  fruit: Fruit,
): StepResult {
  const head = snake[0];
  const newHead: Cell = {
    col: wrapCol(head.col + dir.dx),
    row: wrapRow(head.row + dir.dy),
  };
  const ate = newHead.col === fruit.col && newHead.row === fruit.row;
  const body = ate ? snake : snake.slice(0, -1);
  const collided = body.some(
    (c) => c.col === newHead.col && c.row === newHead.row,
  );
  return { snake: [newHead, ...body], ate, collided };
}

// `null` si no queda celda libre (victoria).
export function spawnFruit(
  snake: readonly Cell[],
  random: () => number,
): Fruit | null {
  const cell = randomFreeCell(snake, random);
  if (!cell) return null;
  const kind = FRUIT_KINDS[Math.floor(random() * FRUIT_KINDS.length)];
  return { ...cell, kind };
}

export function drawBoard(
  ctx: CanvasRenderingContext2D,
  colors: SnakeColors,
): void {
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      ctx.fillStyle = (col + row) % 2 === 0 ? colors.boardA : colors.boardB;
      ctx.fillRect(col * CELL, row * CELL, CELL, CELL);
    }
  }
}

export function drawFruit(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  fruit: Fruit,
  colors: SnakeColors,
): void {
  const sprite = FRUIT_SPRITES[fruit.kind];
  const scale = fruitScale(sprite);
  const dw = sprite.w * scale;
  const dh = sprite.h * scale;
  const dx = fruit.col * CELL + (CELL - dw) / 2;
  const dy = fruit.row * CELL + (CELL - dh) / 2;
  ctx.save();
  ctx.filter = colors.fruitFilter;
  ctx.drawImage(image, sprite.x, sprite.y, sprite.w, sprite.h, dx, dy, dw, dh);
  ctx.restore();
}

function drawSegment(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  color: string,
): void {
  const size = CELL - SNAKE_MARGIN * 2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(
    cell.col * CELL + SNAKE_MARGIN,
    cell.row * CELL + SNAKE_MARGIN,
    size,
    size,
    SNAKE_RADIUS,
  );
  ctx.fill();
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  head: Cell,
  dir: Dir,
  colors: SnakeColors,
): void {
  const cx = head.col * CELL + CELL / 2;
  const cy = head.row * CELL + CELL / 2;
  // Adelante = dir; lateral = perpendicular a dir.
  const fx = dir.dx;
  const fy = dir.dy;
  const px = -dir.dy;
  const py = dir.dx;
  for (const side of [-1, 1]) {
    const ex = cx + fx * 6 + px * 8 * side;
    const ey = cy + fy * 6 + py * 8 * side;
    ctx.fillStyle = colors.eyeWhite;
    ctx.beginPath();
    ctx.arc(ex, ey, EYE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.pupil;
    ctx.beginPath();
    ctx.arc(ex + fx * 2, ey + fy * 2, PUPIL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSnake(
  ctx: CanvasRenderingContext2D,
  snake: readonly Cell[],
  dir: Dir,
  colors: SnakeColors,
): void {
  for (let i = snake.length - 1; i >= 1; i--) {
    drawSegment(ctx, snake[i], colors.snakeBody);
  }
  drawSegment(ctx, snake[0], colors.snakeHead);
  drawEyes(ctx, snake[0], dir, colors);
}
