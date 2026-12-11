import { COLS, KICKS, ROWS } from "./constants";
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
