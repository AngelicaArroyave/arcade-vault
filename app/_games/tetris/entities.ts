import { BLOCK, BOARD_X, BOARD_Y, COLS, H, KICKS, ROWS, W } from "./constants";
import type { TetrisColors } from "./skins";
import { collide, rotateCW, type Board, type Piece } from "./utils";

/** Rota la pieza en sentido horario probando los wall kicks; si ninguno cabe, no gira. */
export function tryRotate(board: Board, piece: Piece): boolean {
  const rotated = rotateCW(piece.shape);
  for (const kick of KICKS) {
    if (!collide(board, rotated, piece.x + kick, piece.y)) {
      piece.shape = rotated;
      piece.x += kick;
      return true;
    }
  }
  return false;
}

/** Fusiona la pieza en el tablero. */
export function merge(board: Board, piece: Piece): void {
  for (let r = 0; r < piece.shape.length; r++)
    for (let c = 0; c < piece.shape[r].length; c++)
      if (piece.shape[r][c])
        board[piece.y + r][piece.x + c] = piece.shape[r][c];
}

/** Elimina las líneas completas (muta el tablero) y devuelve cuántas fueron. */
export function clearLines(board: Board): number {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every((v) => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array<number>(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  return cleared;
}

/** Fila donde aterrizaría la pieza actual. */
export function ghostY(board: Board, piece: Piece): number {
  let gy = piece.y;
  while (!collide(board, piece.shape, piece.x, gy + 1)) gy++;
  return gy;
}

function paintBoard(ctx: CanvasRenderingContext2D, colors: TetrisColors): void {
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = colors.board;
  ctx.fillRect(BOARD_X, BOARD_Y, COLS * BLOCK, ROWS * BLOCK);
  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X + c * BLOCK, BOARD_Y);
    ctx.lineTo(BOARD_X + c * BLOCK, BOARD_Y + ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X, BOARD_Y + r * BLOCK);
    ctx.lineTo(BOARD_X + COLS * BLOCK, BOARD_Y + r * BLOCK);
    ctx.stroke();
  }
}

// Fondo + tablero + cuadrícula solo cambian con la skin: se pintan una vez en
// un canvas auxiliar por objeto de skin (patrón de frogger `drawBoard`).
const boardCache = new WeakMap<TetrisColors, HTMLCanvasElement>();

/** Fondo, tablero y cuadrícula (capa estática por skin). */
export function drawBoard(
  ctx: CanvasRenderingContext2D,
  colors: TetrisColors,
): void {
  let layer = boardCache.get(colors);
  if (!layer) {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const lctx = c.getContext("2d");
    if (!lctx) {
      paintBoard(ctx, colors); // sin contexto auxiliar: dibujo directo
      return;
    }
    paintBoard(lctx, colors);
    boardCache.set(colors, c);
    layer = c;
  }
  ctx.drawImage(layer, 0, 0);
}

/**
 * Dibuja un bloque en la celda (x, y) de una cuadrícula de `size` px
 * cuyo origen está en (originX, originY).
 */
export function drawBlock(
  ctx: CanvasRenderingContext2D,
  colors: TetrisColors,
  x: number,
  y: number,
  colorIndex: number,
  size: number,
  alpha = 1,
  originX = 0,
  originY = 0,
): void {
  if (!colorIndex) return;
  const px = originX + x * size + 1;
  const py = originY + y * size + 1;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colors.pieces[colorIndex] ?? "#fff";
  ctx.fillRect(px, py, size - 2, size - 2);
  // brillo
  ctx.fillStyle = colors.blockHighlight;
  ctx.fillRect(px, py, size - 2, 4);
  ctx.globalAlpha = 1;
}
