import {
  BALL_SIZE,
  BASE_BALL_VX,
  BASE_BALL_VY,
  BLOCK_H,
  BLOCK_W,
  BLOCKS_ORIGIN_X,
  BLOCKS_ORIGIN_Y,
  CANVAS_W,
  EXPLOSION_DURATION,
  EXPLOSION_FRAMES,
  PADDLE_H,
  PADDLE_W,
  PADDLE_Y,
  SPRITES,
  type BlockColor,
  type Frame,
} from "./constants";
import type { Level } from "./levels";
import type { Rect } from "./utils";

export type Paddle = Rect;
export type Ball = Rect & { vx: number; vy: number };
export type Block = Rect & { color: BlockColor; alive: boolean };
export type Explosion = Rect & { color: BlockColor; elapsed: number };

export const createPaddle = (): Paddle => ({
  x: (CANVAS_W - PADDLE_W) / 2,
  y: PADDLE_Y,
  w: PADDLE_W,
  h: PADDLE_H,
});

export const createBall = (): Ball => ({
  x: 0,
  y: 0,
  w: BALL_SIZE,
  h: BALL_SIZE,
  vx: BASE_BALL_VX,
  vy: BASE_BALL_VY,
});

export function placeBall(ball: Ball, paddle: Paddle, speed: number): void {
  ball.x = paddle.x + (paddle.w - ball.w) / 2;
  ball.y = paddle.y - ball.h;
  ball.vx = BASE_BALL_VX * speed;
  ball.vy = BASE_BALL_VY * speed;
}

export const createBlocks = (level: Level): Block[] =>
  level.blocks.map((b) => ({
    x: BLOCKS_ORIGIN_X + b.col * BLOCK_W,
    y: BLOCKS_ORIGIN_Y + b.row * BLOCK_H,
    w: BLOCK_W,
    h: BLOCK_H,
    color: b.color,
    alive: true,
  }));

export const createExplosion = (block: Block): Explosion => ({
  x: block.x,
  y: block.y,
  w: block.w,
  h: block.h,
  color: block.color,
  elapsed: 0,
});

function drawFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  f: Frame,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.drawImage(img, f.sx, f.sy, f.sw, f.sh, x, y, w, h);
}

export const drawBlock = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  b: Block,
): void => drawFrame(ctx, img, SPRITES.blocks[b.color], b.x, b.y, b.w, b.h);

export function drawExplosion(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  e: Explosion,
): void {
  const index = Math.min(Math.floor((e.elapsed / EXPLOSION_DURATION) * 4), 3);
  drawFrame(ctx, img, EXPLOSION_FRAMES[e.color][index], e.x, e.y, e.w, e.h);
}

export const drawPaddle = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  p: Paddle,
): void => drawFrame(ctx, img, SPRITES.paddle, p.x, p.y, p.w, p.h);

export const drawBall = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  size: number = BALL_SIZE,
): void => drawFrame(ctx, img, SPRITES.ball, x, y, size, size);
