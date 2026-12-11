import {
  COLS,
  GOAL_START_COLS,
  GOAL_WIDTH,
  MIN_ROUND_TIME,
  ROUND_TIME,
  ROUND_TIME_STEP,
  ROW_RIVER_BOT,
  ROW_RIVER_TOP,
  ROW_ROAD_BOT,
  ROW_ROAD_TOP,
  ROW_START,
  START_COL,
} from "./constants";
import type { Entity, Frog, Lane } from "./entities";

export const isRiverRow = (row: number) =>
  row >= ROW_RIVER_TOP && row <= ROW_RIVER_BOT;
export const isRoadRow = (row: number) =>
  row >= ROW_ROAD_TOP && row <= ROW_ROAD_BOT;

// Segundos de ronda para un nivel (1-based).
export const roundTimeFor = (level: number) =>
  Math.max(MIN_ROUND_TIME, ROUND_TIME - (level - 1) * ROUND_TIME_STEP);

export function createFrog(): Frog {
  return {
    col: START_COL,
    row: ROW_START,
    animating: false,
    animT: 0,
    targetCol: START_COL,
    targetRow: ROW_START,
    facing: "up",
  };
}

// Centro horizontal de la rana en celdas.
export const frogCenter = (frog: Frog) => frog.col + 0.5;

// Colisión letal con vehículos: la rana ocupa [col + 0.15, col + 0.85].
export function checkRoadCollision(
  frog: Frog,
  lanes: readonly Lane[],
): boolean {
  if (!isRoadRow(frog.row)) return false;
  const left = frog.col + 0.15;
  const right = frog.col + 0.85;
  return lanes.some(
    (lane) =>
      lane.row === frog.row &&
      lane.entities.some((e) => left < e.col + e.width && right > e.col),
  );
}

// Entidad de río bajo el centro de la rana; null si cae al agua
// o si la tortuga está sumergida.
export function getSupport(frog: Frog, lanes: readonly Lane[]): Entity | null {
  if (!isRiverRow(frog.row)) return null;
  const c = frogCenter(frog);
  for (const lane of lanes) {
    if (lane.row !== frog.row) continue;
    for (const e of lane.entities) {
      if (c >= e.col && c < e.col + e.width) {
        return e.type === "turtle" && e.submerged ? null : e;
      }
    }
  }
  return null;
}

// Índice de la boca destino que cubre la columna dada (centro), o -1.
export function goalIndexAt(centerCol: number): number {
  return GOAL_START_COLS.findIndex(
    (start) => centerCol >= start && centerCol < start + GOAL_WIDTH,
  );
}

export const insideSides = (frog: Frog) => {
  const c = frogCenter(frog);
  return c >= 0 && c <= COLS;
};
