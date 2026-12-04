export type Rect = { x: number; y: number; w: number; h: number };

export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

export const collideAABB = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
