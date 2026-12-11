import {
  CANVAS_H,
  CANVAS_W,
  CELL,
  COLS,
  GOAL_START_COLS,
  GOAL_WIDTH,
  JUMP_MS,
  LEVEL_SPEED_FACTOR,
  ROW_GOALS,
  ROW_RIVER_BOT,
  ROW_RIVER_TOP,
  ROW_ROAD_BOT,
  ROW_ROAD_TOP,
  ROW_SAFE_MID,
  ROW_START,
  TURTLE_SUBMERGED_MS,
  TURTLE_VISIBLE_MS,
  TURTLE_WARN_MS,
} from "./constants";
import type { FroggerColors } from "./skins";

export type Direction = "up" | "down" | "left" | "right";

export type EntityType = "car" | "truck" | "log" | "turtle";

export type Entity = {
  col: number; // posición en celdas (puede ser fraccionaria)
  width: number; // ancho en celdas
  type: EntityType;
  submerged?: boolean; // solo tortugas
  cycleT?: number; // solo tortugas: ms dentro del ciclo visible/sumergida
};

export type Lane = {
  row: number;
  speed: number; // celdas por segundo
  dir: 1 | -1;
  period: number; // longitud del bucle en celdas (>= COLS + ancho máximo)
  entities: Entity[];
};

export type Frog = {
  col: number;
  row: number;
  animating: boolean;
  animT: number; // ms transcurridos del salto
  targetCol: number;
  targetRow: number;
  facing: Direction;
};

// [ancho, hueco posterior] en celdas; el patrón se repite hasta cubrir el bucle.
type Pattern = readonly (readonly [number, number])[];

type LaneSpec = {
  row: number;
  dir: 1 | -1;
  speed: number; // celdas/s en nivel 1
  type: EntityType;
  pattern: Pattern;
};

// Carretera (filas 8–12): huecos de 3+ celdas.
const ROAD_SPECS: readonly LaneSpec[] = [
  { row: 8, dir: 1, speed: 1.5, type: "truck", pattern: [[3, 5]] },
  {
    row: 9,
    dir: -1,
    speed: 2.5,
    type: "car",
    pattern: [
      [1, 3],
      [1, 5],
    ],
  },
  {
    row: 10,
    dir: 1,
    speed: 3.5,
    type: "car",
    pattern: [
      [1, 5],
      [2, 6],
    ],
  },
  { row: 11, dir: -1, speed: 2, type: "truck", pattern: [[2, 4]] },
  {
    row: 12,
    dir: 1,
    speed: 3,
    type: "car",
    pattern: [
      [1, 4],
      [1, 3],
      [1, 6],
    ],
  },
];

// Río (filas 1–6): troncos de 2–4 celdas, tortugas en grupos de 2–3.
const RIVER_SPECS: readonly LaneSpec[] = [
  {
    row: 1,
    dir: 1,
    speed: 1.5,
    type: "log",
    pattern: [
      [4, 3],
      [3, 3],
    ],
  },
  {
    row: 2,
    dir: -1,
    speed: 1,
    type: "turtle",
    pattern: [
      [2, 3],
      [2, 3],
      [3, 3],
    ],
  },
  {
    row: 3,
    dir: 1,
    speed: 2,
    type: "log",
    pattern: [
      [2, 3],
      [2, 4],
    ],
  },
  {
    row: 4,
    dir: -1,
    speed: 1.5,
    type: "log",
    pattern: [
      [4, 3],
      [2, 3],
    ],
  },
  {
    row: 5,
    dir: 1,
    speed: 1.2,
    type: "turtle",
    pattern: [
      [3, 3],
      [2, 2],
    ],
  },
  {
    row: 6,
    dir: -1,
    speed: 2.5,
    type: "log",
    pattern: [
      [3, 3],
      [2, 3],
    ],
  },
];

const TURTLE_CYCLE_MS = TURTLE_VISIBLE_MS + TURTLE_SUBMERGED_MS;

export function isSubmergedAt(cycleT: number): boolean {
  return cycleT >= TURTLE_VISIBLE_MS;
}

function buildLane(spec: LaneSpec, speedScale: number): Lane {
  const maxWidth = Math.max(...spec.pattern.map(([w]) => w));
  const entities: Entity[] = [];
  let pos = 0;
  let i = 0;
  while (pos < COLS + maxWidth || entities.length < 2) {
    const [width, gap] = spec.pattern[i % spec.pattern.length];
    const entity: Entity = { col: pos, width, type: spec.type };
    if (spec.type === "turtle") {
      // Grupos desfasados para que no se sumerjan todos a la vez.
      entity.cycleT = (i * 1700 + spec.row * 900) % TURTLE_CYCLE_MS;
      entity.submerged = isSubmergedAt(entity.cycleT);
    }
    entities.push(entity);
    pos += width + gap;
    i++;
  }
  return {
    row: spec.row,
    dir: spec.dir,
    speed: spec.speed * speedScale,
    period: pos,
    entities,
  };
}

// Carriles de río y carretera para un nivel (1-based). Cada nivel sube
// todas las velocidades un 15 %.
export function buildLanes(level: number): Lane[] {
  const speedScale = LEVEL_SPEED_FACTOR ** (Math.max(1, level) - 1);
  return [...RIVER_SPECS, ...ROAD_SPECS].map((s) => buildLane(s, speedScale));
}

// ── Dibujo (primitivas canvas, sin sprites) ──────────────────────────────────

const HUD_H = 16; // franja de texto sobre la fila 0
const BAR_Y = 16;
const BAR_H = 4;
const MOUTH_Y = 20;

// El tablero solo depende de la skin: se pinta una vez en un canvas auxiliar
// por `colors` (cada skin es un objeto estable) y después se compone con drawImage.
const boardCache = new WeakMap<FroggerColors, HTMLCanvasElement>();

export function drawBoard(
  ctx: CanvasRenderingContext2D,
  colors: FroggerColors,
) {
  let cached = boardCache.get(colors);
  if (!cached) {
    cached = document.createElement("canvas");
    cached.width = CANVAS_W;
    cached.height = CANVAS_H;
    const cctx = cached.getContext("2d");
    if (!cctx) {
      paintBoard(ctx, colors);
      return;
    }
    paintBoard(cctx, colors);
    boardCache.set(colors, cached);
  }
  ctx.drawImage(cached, 0, 0);
}

function paintBoard(ctx: CanvasRenderingContext2D, colors: FroggerColors) {
  const rows: [number, number, string][] = [
    [ROW_GOALS, ROW_GOALS, colors.goalZone],
    [ROW_RIVER_TOP, ROW_RIVER_BOT, colors.river],
    [ROW_SAFE_MID, ROW_SAFE_MID, colors.safe],
    [ROW_ROAD_TOP, ROW_ROAD_BOT, colors.road],
    [ROW_START, ROW_START, colors.safe],
  ];
  for (const [from, to, color] of rows) {
    ctx.fillStyle = color;
    ctx.fillRect(0, from * CELL, CANVAS_W, (to - from + 1) * CELL);
  }
  // Ondas del río
  ctx.fillStyle = colors.riverLine;
  for (let r = ROW_RIVER_TOP; r <= ROW_RIVER_BOT; r++) {
    for (let x = (r % 2) * 20; x < CANVAS_W; x += 80) {
      ctx.fillRect(x, r * CELL + CELL / 2 - 1, 24, 2);
    }
  }
  // Líneas discontinuas entre carriles
  ctx.fillStyle = colors.roadLine;
  for (let r = ROW_ROAD_TOP + 1; r <= ROW_ROAD_BOT; r++) {
    for (let x = 0; x < CANVAS_W; x += 40) {
      ctx.fillRect(x + 8, r * CELL - 1, 24, 2);
    }
  }
}

const FROG_ANGLE: Record<Direction, number> = {
  up: 0,
  right: Math.PI / 2,
  down: Math.PI,
  left: -Math.PI / 2,
};
const SIDES = [-1, 1] as const;

export function drawFrogShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  facing: Direction,
  jumping: boolean,
  colors: FroggerColors,
) {
  const angle = FROG_ANGLE[facing];
  const cos = Math.cos(angle) * scale;
  const sin = Math.sin(angle) * scale;
  // translate(cx, cy) · rotate(angle) · scale(scale) en una sola matriz
  ctx.setTransform(cos, sin, -sin, cos, cx, cy);
  // Patas
  ctx.fillStyle = colors.frogDark;
  const spread = jumping ? 4 : 0;
  for (const sx of SIDES) {
    ctx.beginPath();
    ctx.ellipse(sx * (12 + spread), -7 - spread, 5, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(sx * (12 + spread), 8 + spread, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cuerpo 28×24
  ctx.fillStyle = colors.frog;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ojos
  for (const sx of SIDES) {
    ctx.fillStyle = colors.eyeWhite;
    ctx.beginPath();
    ctx.arc(sx * 6, -8, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.pupil;
    ctx.beginPath();
    ctx.arc(sx * 6, -9, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export function drawFrog(
  ctx: CanvasRenderingContext2D,
  frog: Frog,
  colors: FroggerColors,
) {
  const t = frog.animating ? Math.min(1, frog.animT / JUMP_MS) : 0;
  const col = frog.col + (frog.targetCol - frog.col) * t;
  const row = frog.row + (frog.targetRow - frog.row) * t;
  drawFrogShape(
    ctx,
    (col + 0.5) * CELL,
    (row + 0.5) * CELL,
    1,
    frog.facing,
    frog.animating,
    colors,
  );
}

export function drawGoals(
  ctx: CanvasRenderingContext2D,
  goals: readonly boolean[],
  colors: FroggerColors,
) {
  GOAL_START_COLS.forEach((start, i) => {
    const x = start * CELL;
    const w = GOAL_WIDTH * CELL;
    const h = CELL - MOUTH_Y;
    ctx.fillStyle = colors.mouth;
    ctx.fillRect(x + 2, MOUTH_Y, w - 4, h);
    ctx.strokeStyle = colors.mouthBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, MOUTH_Y, w - 4, h);
    if (goals[i]) {
      drawFrogShape(ctx, x + w / 2, MOUTH_Y + h / 2, 0.55, "up", false, colors);
    }
  });
}

// Cada rueda con su propio fill (idéntico al dibujo original: un solo path con todas
// las ruedas cambiaba el antialiasing de los bordes).
function fillWheel(
  ctx: CanvasRenderingContext2D,
  wx: number,
  y: number,
  h: number,
) {
  ctx.beginPath();
  ctx.arc(wx, y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(wx, y + h, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawVehicle(
  ctx: CanvasRenderingContext2D,
  e: Entity,
  lane: Lane,
  idx: number,
  colors: FroggerColors,
) {
  const x = e.col * CELL;
  const y = lane.row * CELL + 6;
  const w = e.width * CELL;
  const h = CELL - 12;
  const truck = e.type === "truck";
  ctx.fillStyle = truck
    ? colors.truck
    : colors.vehicles[(lane.row + idx) % colors.vehicles.length];
  ctx.fillRect(x + 2, y, w - 4, h);
  if (truck) {
    // Cabina en el lado hacia el que avanza
    const cabW = CELL - 8;
    ctx.fillStyle = colors.truckCab;
    ctx.fillRect(lane.dir === 1 ? x + w - cabW - 2 : x + 2, y, cabW, h);
  } else {
    // Parabrisas
    ctx.fillStyle = colors.windshield;
    ctx.fillRect(lane.dir === 1 ? x + w - 14 : x + 6, y + 3, 8, h - 6);
  }
  // Ruedas
  ctx.fillStyle = colors.wheel;
  if (truck) {
    fillWheel(ctx, x + 10, y, h);
    fillWheel(ctx, x + w / 2, y, h);
    fillWheel(ctx, x + w - 10, y, h);
  } else {
    fillWheel(ctx, x + 9, y, h);
    fillWheel(ctx, x + w - 9, y, h);
  }
}

function drawLog(
  ctx: CanvasRenderingContext2D,
  e: Entity,
  row: number,
  colors: FroggerColors,
) {
  const x = e.col * CELL;
  const y = row * CELL + 6;
  const w = e.width * CELL;
  const h = CELL - 12;
  ctx.fillStyle = colors.log;
  ctx.beginPath();
  ctx.roundRect(x + 1, y, w - 2, h, 8);
  ctx.fill();
  ctx.strokeStyle = colors.logLine;
  ctx.lineWidth = 2;
  for (let lx = x + 14; lx < x + w - 8; lx += 22) {
    ctx.beginPath();
    ctx.moveTo(lx, y + 4);
    ctx.lineTo(lx + 6, y + h - 4);
    ctx.stroke();
  }
}

// Tortuga vista desde arriba, mirando hacia donde avanza el carril.
const TURTLE_FLIPPERS = [
  [6, -11],
  [6, 11],
  [-8, -10],
  [-8, 10],
] as const;

function drawTurtleShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: 1 | -1,
  outlineOnly: boolean,
  colors: FroggerColors,
) {
  ctx.setTransform(dir, 0, 0, 1, cx, cy); // el dibujo mira a la derecha
  const parts = () => {
    // Aletas
    for (const [fx, fy] of TURTLE_FLIPPERS) {
      ctx.moveTo(fx + 6, fy);
      ctx.ellipse(fx, fy, 6, 3.5, fy < 0 ? -0.5 : 0.5, 0, Math.PI * 2);
    }
    // Cabeza y cola
    ctx.moveTo(23, 0);
    ctx.arc(18, 0, 5, 0, Math.PI * 2);
    ctx.moveTo(-14, 0);
    ctx.lineTo(-20, 2);
    ctx.lineTo(-20, -2);
    ctx.closePath();
    // Caparazón
    ctx.moveTo(15, 0);
    ctx.ellipse(0, 0, 15, 12, 0, 0, Math.PI * 2);
  };
  if (outlineOnly) {
    ctx.beginPath();
    parts();
    ctx.strokeStyle = colors.turtleSunk;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return;
  }
  ctx.beginPath();
  parts();
  ctx.fillStyle = colors.turtle;
  ctx.fill();
  // Dibujo del caparazón: placa central y divisiones
  ctx.strokeStyle = colors.turtleScale;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 12, 0, 0, Math.PI * 2);
  ctx.moveTo(-6, -9);
  ctx.lineTo(-3, -3);
  ctx.lineTo(-3, 3);
  ctx.lineTo(-6, 9);
  ctx.moveTo(6, -9);
  ctx.lineTo(3, -3);
  ctx.lineTo(3, 3);
  ctx.lineTo(6, 9);
  ctx.moveTo(-3, -3);
  ctx.lineTo(3, -3);
  ctx.moveTo(-3, 3);
  ctx.lineTo(3, 3);
  ctx.stroke();
  // Ojo
  ctx.fillStyle = colors.pupil;
  ctx.beginPath();
  ctx.arc(20, -2, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawTurtles(
  ctx: CanvasRenderingContext2D,
  e: Entity,
  lane: Lane,
  colors: FroggerColors,
) {
  const t = e.cycleT ?? 0;
  // Aviso: parpadea justo antes de sumergirse.
  const warning =
    !e.submerged &&
    t >= TURTLE_VISIBLE_MS - TURTLE_WARN_MS &&
    Math.floor(t / 150) % 2 === 0;
  for (let i = 0; i < e.width; i++) {
    const cx = (e.col + i + 0.5) * CELL;
    const cy = (lane.row + 0.5) * CELL;
    if (warning) ctx.globalAlpha = 0.35;
    drawTurtleShape(ctx, cx, cy, lane.dir, !!e.submerged, colors);
    ctx.globalAlpha = 1;
  }
}

export function drawLanes(
  ctx: CanvasRenderingContext2D,
  lanes: readonly Lane[],
  colors: FroggerColors,
) {
  for (const lane of lanes) {
    lane.entities.forEach((e, idx) => {
      if (e.type === "car" || e.type === "truck") {
        drawVehicle(ctx, e, lane, idx, colors);
      } else if (e.type === "log") {
        drawLog(ctx, e, lane.row, colors);
      } else {
        drawTurtles(ctx, e, lane, colors);
      }
    });
  }
}

export type HudState = {
  score: number;
  level: number;
  lives: number;
  timeRatio: number; // 0–1
};

const HUD_FONT = "bold 12px monospace";

// Estado de contexto que no cambia entre frames: se fija una vez al crear el motor.
export function initContext(ctx: CanvasRenderingContext2D) {
  ctx.font = HUD_FONT;
  ctx.textBaseline = "middle";
}

export function drawHud(
  ctx: CanvasRenderingContext2D,
  hud: HudState,
  colors: FroggerColors,
) {
  ctx.fillStyle = colors.hudBand;
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);
  ctx.lineWidth = 3;
  ctx.strokeStyle = colors.hudStroke;
  ctx.fillStyle = colors.text;
  const y = HUD_H / 2 + 1;
  ctx.textAlign = "left";
  ctx.strokeText(`Score: ${hud.score}`, 8, y);
  ctx.fillText(`Score: ${hud.score}`, 8, y);
  ctx.textAlign = "center";
  ctx.strokeText(`Nivel: ${hud.level}`, CANVAS_W / 2, y);
  ctx.fillText(`Nivel: ${hud.level}`, CANVAS_W / 2, y);
  // Vidas: un círculo verde por vida
  ctx.fillStyle = colors.frog;
  for (let i = 0; i < hud.lives; i++) {
    ctx.beginPath();
    ctx.arc(CANVAS_W - 14 - i * 18, HUD_H / 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Barra de tiempo
  const r = Math.max(0, Math.min(1, hud.timeRatio));
  ctx.fillStyle =
    r > 0.5 ? colors.timeHigh : r > 0.25 ? colors.timeMid : colors.timeLow;
  ctx.fillRect(0, BAR_Y, CANVAS_W * r, BAR_H);
}

export function drawGameOver(
  ctx: CanvasRenderingContext2D,
  score: number,
  colors: FroggerColors,
) {
  ctx.fillStyle = colors.overlay;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = colors.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 56px monospace";
  ctx.fillText("GAME OVER", CANVAS_W / 2, CANVAS_H / 2 - 20);
  ctx.font = "bold 24px monospace";
  ctx.fillText(`Score: ${score}`, CANVAS_W / 2, CANVAS_H / 2 + 36);
  ctx.font = HUD_FONT; // drawHud ya no fija la fuente en cada frame
}
