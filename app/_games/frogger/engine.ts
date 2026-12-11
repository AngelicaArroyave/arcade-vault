import type { GameCallbacks, GameEngine } from "../types";
import type { SkinId } from "../skins";
import { SKINS } from "./skins";
import {
  COLS,
  GAME_OVER_DELAY,
  GOAL_COUNT,
  INITIAL_LIVES,
  JUMP_MS,
  MAX_DT,
  POINTS_GOAL,
  POINTS_PER_ROW,
  POINTS_ROUND,
  ROW_GOALS,
  ROW_START,
  TIME_BONUS_FACTOR,
  TURTLE_SUBMERGED_MS,
  TURTLE_VISIBLE_MS,
} from "./constants";
import {
  buildLanes,
  drawBoard,
  drawFrog,
  drawGameOver,
  drawGoals,
  drawHud,
  drawLanes,
  initContext,
  isSubmergedAt,
  type Direction,
  type Frog,
  type Lane,
} from "./entities";
import {
  checkRoadCollision,
  createFrog,
  frogCenter,
  getSupport,
  goalIndexAt,
  insideSides,
  isRiverRow,
  isRoadRow,
  roundTimeFor,
} from "./utils";

type State = "playing" | "gameover";

const TURTLE_CYCLE_MS = TURTLE_VISIBLE_MS + TURTLE_SUBMERGED_MS;

const DIRECTIONS: Record<string, Direction> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

export function createFroggerGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
  skinId: SkinId = "classic",
): GameEngine {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return {
      setPaused: () => {},
      restart: () => {},
      destroy: () => {},
      setSkin: () => {},
    };
  }

  let colors = SKINS[skinId];
  initContext(ctx);

  // El canvas es 640×560 dentro de una pantalla CRT 4:3: se encaja sin deformar.
  canvas.style.objectFit = "contain";

  // ── Estado ──────────────────────────────────────────────────────────────────
  let lanes: Lane[] = [];
  let frog: Frog = createFrog();
  let goals: boolean[] = [];
  let pendingDir: Direction | null = null;
  let score = 0;
  let level = 1;
  let lives = INITIAL_LIVES;
  let timeLeft = 0; // ms
  let bestRow = ROW_START; // fila más alta alcanzada en la ronda (para +10/fila)
  let state: State = "playing";
  let gameOverTimer = 0; // ms
  let gameOverNotified = false;

  // Dos pausas independientes; su OR congela el bucle.
  let userPaused = false; // botón PAUSA de la plataforma
  let hidden = typeof document !== "undefined" && document.hidden;
  const frozen = () => userPaused || hidden;

  let destroyed = false;
  let needsDraw = true; // hay un cambio visible pendiente de pintar
  let rafId = 0;
  let lastTime: number | null = null;

  let lastScore: number | null = null;
  let lastLives: number | null = null;
  let lastLevel: number | null = null;

  // Emite solo si el valor cambió (o si se fuerza tras un reinicio).
  const syncCallbacks = (force = false) => {
    if (force || score !== lastScore) {
      lastScore = score;
      callbacks.onScore(score);
    }
    if (force || lives !== lastLives) {
      lastLives = lives;
      callbacks.onLives(lives);
    }
    if (force || level !== lastLevel) {
      lastLevel = level;
      callbacks.onLevel(level);
    }
  };

  const respawnFrog = () => {
    frog = createFrog();
    pendingDir = null;
    timeLeft = roundTimeFor(level) * 1000;
  };

  const initGame = () => {
    level = 1;
    score = 0;
    lives = INITIAL_LIVES;
    lanes = buildLanes(level);
    goals = Array.from({ length: GOAL_COUNT }, () => false);
    bestRow = ROW_START;
    state = "playing";
    gameOverTimer = 0;
    gameOverNotified = false;
    respawnFrog();
  };

  // ── Input ───────────────────────────────────────────────────────────────────
  const isTyping = (e: KeyboardEvent): boolean => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const dir = DIRECTIONS[e.code];
    if (!dir || isTyping(e)) return;
    e.preventDefault();
    if (frozen() || state !== "playing") return;
    pendingDir = dir;
  };

  const onBlur = () => {
    pendingDir = null;
  };

  const onVisibility = () => {
    hidden = document.hidden;
    lastTime = null;
    needsDraw = true; // el navegador puede haber descartado el bitmap en segundo plano
    if (hidden) pendingDir = null;
  };

  // ── Lógica ──────────────────────────────────────────────────────────────────
  const kill = () => {
    lives = Math.max(0, lives - 1);
    if (lives === 0) {
      state = "gameover";
      gameOverTimer = 0;
      pendingDir = null;
      return;
    }
    respawnFrog();
  };

  const completeRound = () => {
    score += POINTS_ROUND;
    level += 1;
    lanes = buildLanes(level);
    goals = goals.map(() => false);
    bestRow = ROW_START;
    respawnFrog();
  };

  const resolveGoal = () => {
    const idx = goalIndexAt(frogCenter(frog));
    if (idx < 0 || goals[idx]) {
      kill();
      return;
    }
    goals[idx] = true;
    score += POINTS_GOAL + Math.floor(timeLeft / 1000) * TIME_BONUS_FACTOR;
    if (goals.every(Boolean)) {
      completeRound();
    } else {
      bestRow = ROW_START; // la siguiente rana vuelve a puntuar al avanzar
      respawnFrog();
    }
  };

  const startHop = (dir: Direction) => {
    let tc = frog.col;
    let tr = frog.row;
    if (dir === "left") tc -= 1;
    else if (dir === "right") tc += 1;
    else if (dir === "up") tr -= 1;
    else tr += 1;
    // Sin salir por los bordes laterales ni por arriba/abajo del mapa.
    if (tc < 0 || tc > COLS - 1 || tr < ROW_GOALS || tr > ROW_START) return;
    frog.facing = dir;
    frog.targetCol = tc;
    frog.targetRow = tr;
    frog.animating = true;
    frog.animT = 0;
  };

  const land = () => {
    frog.col = frog.targetCol;
    frog.row = frog.targetRow;
    frog.animating = false;
    frog.animT = 0;

    if (frog.row < bestRow) {
      score += (bestRow - frog.row) * POINTS_PER_ROW;
      bestRow = frog.row;
    }

    if (frog.row === ROW_GOALS) {
      resolveGoal();
      return;
    }
    if (isRiverRow(frog.row)) {
      if (!getSupport(frog, lanes)) kill();
      return;
    }
    // Fuera del río la rana se alinea a la cuadrícula.
    frog.col = Math.min(COLS - 1, Math.max(0, Math.round(frog.col)));
    if (checkRoadCollision(frog, lanes)) kill();
  };

  const updateLanes = (dt: number) => {
    for (const lane of lanes) {
      const move = (lane.speed * lane.dir * dt) / 1000;
      for (const e of lane.entities) {
        e.col += move;
        if (lane.dir === 1 && e.col >= COLS) e.col -= lane.period;
        else if (lane.dir === -1 && e.col + e.width <= 0) e.col += lane.period;
        if (e.type === "turtle") {
          e.cycleT = ((e.cycleT ?? 0) + dt) % TURTLE_CYCLE_MS;
          e.submerged = isSubmergedAt(e.cycleT);
        }
      }
    }
  };

  const update = (dt: number) => {
    if (state === "gameover") {
      gameOverTimer += dt;
      if (gameOverTimer >= GAME_OVER_DELAY * 1000 && !gameOverNotified) {
        gameOverNotified = true;
        callbacks.onGameOver(score);
      }
      return;
    }

    updateLanes(dt);

    // Salto
    if (frog.animating) {
      frog.animT += dt;
      if (frog.animT >= JUMP_MS) land();
    } else if (pendingDir) {
      const dir = pendingDir;
      pendingDir = null;
      startHop(dir);
    }
    if (state !== "playing") return;

    // Tráfico (también durante el salto, sobre la fila de origen)
    if (isRoadRow(frog.row) && checkRoadCollision(frog, lanes)) {
      kill();
      return;
    }

    // Río: la rana viaja con su apoyo; sin apoyo o fuera de los bordes, muere.
    if (!frog.animating && isRiverRow(frog.row)) {
      const support = getSupport(frog, lanes);
      const lane = lanes.find((l) => l.row === frog.row);
      if (!support || !lane) {
        kill();
        return;
      }
      frog.col += (lane.speed * lane.dir * dt) / 1000;
      if (!insideSides(frog)) {
        kill();
        return;
      }
    }

    timeLeft -= dt;
    if (timeLeft <= 0) kill();
  };

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  const draw = () => {
    drawBoard(ctx, colors);
    drawGoals(ctx, goals, colors);
    drawLanes(ctx, lanes, colors);
    drawFrog(ctx, frog, colors);
    drawHud(
      ctx,
      {
        score,
        level,
        lives,
        timeRatio: timeLeft / (roundTimeFor(level) * 1000),
      },
      colors,
    );
    if (state === "gameover") drawGameOver(ctx, score, colors);
  };

  // ── Bucle principal ─────────────────────────────────────────────────────────
  const loop = (ts: number) => {
    if (destroyed) return;
    if (frozen()) {
      lastTime = null; // el primer dt tras reanudar no salta
    } else {
      const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
      lastTime = ts;
      const wasOver = state === "gameover";
      update(dt);
      syncCallbacks();
      // En game over el mundo está quieto: solo se redibuja el frame que entra en él.
      if (!wasOver) needsDraw = true;
    }
    // Pausado o en game over no hay nada nuevo que pintar (draw() es función pura del estado).
    if (needsDraw) {
      needsDraw = false;
      draw();
    }
    rafId = requestAnimationFrame(loop);
  };

  // ── Arranque ────────────────────────────────────────────────────────────────
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", onBlur);

  initGame();
  syncCallbacks(true);
  rafId = requestAnimationFrame(loop);

  return {
    setSkin(id) {
      colors = SKINS[id];
      needsDraw = true;
    },
    setPaused(paused) {
      userPaused = paused;
      lastTime = null;
      needsDraw = true;
      if (paused) pendingDir = null;
    },
    restart() {
      initGame();
      lastTime = null;
      needsDraw = true;
      syncCallbacks(true);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
    },
  };
}
