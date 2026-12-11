import type { SkinId } from "../skins";
import type { GameCallbacks, GameEngine } from "../types";
import { SKINS } from "./skins";
import {
  BASE_STEP_MS,
  CANVAS_H,
  CANVAS_W,
  COLS,
  FRUIT_POINTS,
  FRUITS_IMAGE_SRC,
  FRUITS_PER_LEVEL,
  GAME_OVER_DELAY,
  INITIAL_LIVES,
  MAX_DT,
  MAX_TURN_QUEUE,
  MIN_STEP_MS,
  ROWS,
  STEP_FACTOR,
} from "./constants";
import {
  createSnake,
  drawBoard,
  drawFruit,
  drawSnake,
  spawnFruit,
  START_DIR,
  stepSnake,
  type Dir,
  type Fruit,
} from "./entities";
import type { Cell } from "./utils";

type State = "ready" | "playing" | "gameover" | "win";

const DIRECTIONS: Record<string, Dir> = {
  ArrowUp: { dx: 0, dy: -1 },
  KeyW: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  KeyA: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
};

const isOpposite = (a: Dir, b: Dir) => a.dx === -b.dx && a.dy === -b.dy;
const isSame = (a: Dir, b: Dir) => a.dx === b.dx && a.dy === b.dy;

const levelFor = (eaten: number) => 1 + Math.floor(eaten / FRUITS_PER_LEVEL);
const stepMsFor = (level: number) =>
  Math.max(MIN_STEP_MS, BASE_STEP_MS * Math.pow(STEP_FACTOR, level - 1));

export function createSnakeGame(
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

  // ── Estado ──────────────────────────────────────────────────────────────────
  let snake: Cell[] = [];
  let dir: Dir = START_DIR;
  let dirQueue: Dir[] = [];
  let fruit: Fruit | null = null;
  let score = 0;
  let level = 1;
  let eaten = 0;
  let lives = INITIAL_LIVES;
  let state: State = "ready";
  let accumulator = 0;
  let gameOverTimer = 0;
  let gameOverNotified = false;

  // Dos pausas independientes; su OR congela el bucle.
  let userPaused = false; // botón PAUSA de la plataforma
  let hidden = typeof document !== "undefined" && document.hidden;
  const frozen = () => userPaused || hidden;

  let fruitsImage: HTMLImageElement | null = null;
  let destroyed = false;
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

  const initGame = () => {
    snake = createSnake();
    dir = START_DIR;
    dirQueue = [];
    fruit = spawnFruit(snake, Math.random);
    score = 0;
    level = 1;
    eaten = 0;
    lives = INITIAL_LIVES;
    state = "ready";
    accumulator = 0;
    gameOverTimer = 0;
    gameOverNotified = false;
  };

  // ── Input ───────────────────────────────────────────────────────────────────
  const isTyping = (e: KeyboardEvent): boolean => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");
  };

  const handleDirection = (next: Dir) => {
    if (frozen()) return;
    if (state === "ready") {
      if (isOpposite(next, dir)) return; // ← / A no arrancan la partida
      dir = next;
      state = "playing";
      accumulator = 0;
      lastTime = null;
      return;
    }
    if (state !== "playing") return;
    if (dirQueue.length >= MAX_TURN_QUEUE) return;
    const last = dirQueue.length > 0 ? dirQueue[dirQueue.length - 1] : dir;
    if (isOpposite(next, last) || isSame(next, last)) return;
    dirQueue.push(next);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const next = DIRECTIONS[e.code];
    if (!next || isTyping(e)) return;
    e.preventDefault();
    handleDirection(next);
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (!DIRECTIONS[e.code] || isTyping(e)) return;
    e.preventDefault();
  };

  const onBlur = () => {
    dirQueue = [];
  };

  const onVisibility = () => {
    hidden = document.hidden;
    lastTime = null;
    accumulator = 0;
    if (hidden) dirQueue = [];
  };

  // ── Lógica ──────────────────────────────────────────────────────────────────
  const step = () => {
    if (!fruit) return;
    const turn = dirQueue.shift();
    if (turn) dir = turn;

    const result = stepSnake(snake, dir, fruit);
    snake = result.snake;

    if (result.collided) {
      state = "gameover";
      lives = 0;
      gameOverTimer = 0;
      return;
    }
    if (!result.ate) return;

    score += FRUIT_POINTS;
    eaten += 1;
    level = levelFor(eaten);

    if (snake.length === COLS * ROWS) {
      state = "win";
      gameOverTimer = 0;
      return;
    }
    fruit = spawnFruit(snake, Math.random);
    if (!fruit) {
      state = "win";
      gameOverTimer = 0;
    }
  };

  const update = (dt: number) => {
    if (state === "gameover" || state === "win") {
      gameOverTimer += dt;
      if (gameOverTimer >= GAME_OVER_DELAY && !gameOverNotified) {
        gameOverNotified = true;
        callbacks.onGameOver(score);
      }
      return;
    }
    if (state !== "playing") return;

    accumulator += dt * 1000;
    const stepMs = stepMsFor(level);
    while (accumulator >= stepMs && state === "playing") {
      accumulator -= stepMs;
      step();
    }
  };

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  const drawHud = () => {
    ctx.font = "bold 18px monospace";
    ctx.textBaseline = "top";
    ctx.lineWidth = 3;
    ctx.strokeStyle = colors.hudStroke;
    ctx.fillStyle = colors.text;
    ctx.textAlign = "left";
    ctx.strokeText(`Score: ${score}`, 10, 10);
    ctx.fillText(`Score: ${score}`, 10, 10);
    ctx.textAlign = "center";
    ctx.strokeText(`Nivel: ${level}`, CANVAS_W / 2, 10);
    ctx.fillText(`Nivel: ${level}`, CANVAS_W / 2, 10);
  };

  const drawReadyOverlay = () => {
    ctx.fillStyle = colors.text;
    ctx.font = "bold 20px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PULSA UNA FLECHA PARA EMPEZAR", CANVAS_W / 2, 400);
  };

  const drawEndOverlay = (message: string) => {
    ctx.fillStyle = colors.overlay;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = colors.text;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 64px monospace";
    ctx.fillText(message, CANVAS_W / 2, CANVAS_H / 2 - 20);
    ctx.font = "bold 24px monospace";
    ctx.fillText(`Score: ${score}`, CANVAS_W / 2, CANVAS_H / 2 + 40);
  };

  const draw = (img: HTMLImageElement) => {
    drawBoard(ctx, colors);
    if (fruit) drawFruit(ctx, img, fruit, colors);
    drawSnake(ctx, snake, dir, colors);

    if (state === "ready" || state === "playing") drawHud();
    if (state === "ready") drawReadyOverlay();
    if (state === "gameover") drawEndOverlay("GAME OVER");
    if (state === "win") drawEndOverlay("¡TABLERO COMPLETO!");
  };

  // ── Bucle principal ─────────────────────────────────────────────────────────
  let frozenDrawn = false; // ya se pintó el frame congelado actual

  const loop = (ts: number) => {
    if (destroyed || !fruitsImage) return;
    if (frozen()) {
      lastTime = null; // el primer dt tras reanudar no salta
      // Congelado el frame no cambia: se pinta una sola vez al entrar (o tras skin/reinicio).
      if (frozenDrawn) {
        rafId = requestAnimationFrame(loop);
        return;
      }
      frozenDrawn = true;
    } else {
      frozenDrawn = false;
      const dt =
        lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
      lastTime = ts;
      update(dt);
      syncCallbacks();
    }
    draw(fruitsImage);
    rafId = requestAnimationFrame(loop);
  };

  // ── Arranque ────────────────────────────────────────────────────────────────
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("keyup", onKeyUp);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", onBlur);

  initGame();
  syncCallbacks(true);

  const img = new Image();
  img.onload = () => {
    if (destroyed) return;
    fruitsImage = img;
    rafId = requestAnimationFrame(loop);
  };
  img.onerror = () => console.error("Failed to load snake fruits image");
  img.src = FRUITS_IMAGE_SRC;

  return {
    setSkin(id) {
      colors = SKINS[id];
      frozenDrawn = false;
    },
    setPaused(paused) {
      userPaused = paused;
      lastTime = null;
      accumulator = 0;
      if (paused) dirQueue = [];
    },
    restart() {
      initGame();
      frozenDrawn = false;
      lastTime = null;
      syncCallbacks(true);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      img.onload = null;
    },
  };
}
