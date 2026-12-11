import type { GameCallbacks, GameEngine } from "../types";
import {
  BLOCK,
  BOARD_X,
  BOARD_Y,
  COLS,
  FONT,
  GAME_OVER_DELAY,
  H,
  INITIAL_DROP_INTERVAL,
  LABEL_FONT_SIZE,
  LINE_SCORES,
  MAX_DT,
  MAX_SCORE,
  NEXT_BOX_SIZE,
  NEXT_BOX_X,
  NEXT_BOX_Y,
  NEXT_LABEL_Y,
  PANEL_LEFT_X,
  PANEL_LEFT_Y,
  PANEL_RIGHT_X,
  PANEL_ROW_GAP,
  ROWS,
  VALUE_FONT_SIZE,
  W,
} from "./constants";
import { clearLines, drawBlock, ghostY, merge, tryRotate } from "./entities";
import type { SkinId } from "../skins";
import { SKINS } from "./skins";
import { collide, createBoard, randomPiece, type Piece } from "./utils";

type State = "playing" | "gameover";

const GAME_KEYS = [
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
  "KeyX",
];

// Un único formateador: `toLocaleString("es-ES")` crea un Intl.NumberFormat en
// cada llamada y se invoca 3 veces por frame. Misma salida, sin el coste.
const numberFormat = new Intl.NumberFormat("es-ES");
const fmt = (n: number) => numberFormat.format(n);

export function createTetrisGame(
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

  // Skin activa (paleta de piezas y de UI).
  let colors = SKINS[skinId];

  // ── Estado ──────────────────────────────────────────────────────────────────
  let board = createBoard();
  let current: Piece = randomPiece();
  let next: Piece = randomPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let lives = 1;
  let dropInterval = INITIAL_DROP_INTERVAL;
  let dropAccum = 0;
  let state: State = "playing";
  let gameOverTimer = 0;
  let gameOverNotified = false;

  let userPaused = false;
  let hidden = typeof document !== "undefined" && document.hidden;
  const frozen = () => userPaused || hidden;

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

  const addScore = (points: number) => {
    score = Math.min(score + points, MAX_SCORE);
  };

  const endGame = () => {
    state = "gameover";
    lives = 0;
    gameOverTimer = 0;
  };

  const spawn = () => {
    current = next;
    next = randomPiece();
    if (collide(board, current.shape, current.x, current.y)) endGame();
  };

  const lockPiece = () => {
    merge(board, current);
    const cleared = clearLines(board);
    if (cleared) {
      lines += cleared;
      addScore((LINE_SCORES[cleared] || 0) * level); // nivel antes de recalcular
      level = Math.floor(lines / 10) + 1;
      dropInterval = Math.max(100, INITIAL_DROP_INTERVAL - (level - 1) * 90);
    }
    spawn();
  };

  const softDrop = () => {
    if (!collide(board, current.shape, current.x, current.y + 1)) {
      current.y++;
      addScore(1);
    } else {
      lockPiece();
    }
  };

  const hardDrop = () => {
    const gy = ghostY(board, current);
    addScore((gy - current.y) * 2);
    current.y = gy;
    lockPiece();
  };

  const initGame = () => {
    board = createBoard();
    score = 0;
    lines = 0;
    level = 1;
    lives = 1;
    dropInterval = INITIAL_DROP_INTERVAL;
    dropAccum = 0;
    state = "playing";
    gameOverTimer = 0;
    gameOverNotified = false;
    current = randomPiece();
    next = randomPiece();
  };

  // ── Input ───────────────────────────────────────────────────────────────────
  const isTyping = (e: KeyboardEvent): boolean => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!GAME_KEYS.includes(e.code) || isTyping(e)) return;
    e.preventDefault();
    if (frozen() || state !== "playing") return;
    switch (e.code) {
      case "ArrowLeft":
        if (!collide(board, current.shape, current.x - 1, current.y))
          current.x--;
        break;
      case "ArrowRight":
        if (!collide(board, current.shape, current.x + 1, current.y))
          current.x++;
        break;
      case "ArrowDown":
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        tryRotate(board, current);
        break;
      case "Space":
        hardDrop();
        break;
    }
    syncCallbacks();
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (!GAME_KEYS.includes(e.code) || isTyping(e)) return;
    e.preventDefault();
  };

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  const drawGrid = () => {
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
  };

  const drawPiece = (piece: Piece, y: number, alpha = 1) => {
    for (let r = 0; r < piece.shape.length; r++)
      for (let c = 0; c < piece.shape[r].length; c++)
        drawBlock(
          ctx,
          colors,
          piece.x + c,
          y + r,
          piece.shape[r][c],
          BLOCK,
          alpha,
          BOARD_X,
          BOARD_Y,
        );
  };

  const drawStat = (label: string, value: string, index: number) => {
    const y = PANEL_LEFT_Y + index * PANEL_ROW_GAP;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = colors.label;
    ctx.font = `${LABEL_FONT_SIZE}px ${FONT}`;
    ctx.fillText(label, PANEL_LEFT_X, y);
    ctx.fillStyle = colors.text;
    ctx.font = `bold ${VALUE_FONT_SIZE}px ${FONT}`;
    ctx.fillText(value, PANEL_LEFT_X, y + 36);
  };

  const drawNext = () => {
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = colors.label;
    ctx.font = `${LABEL_FONT_SIZE}px ${FONT}`;
    ctx.fillText("NEXT", PANEL_RIGHT_X, NEXT_LABEL_Y);
    ctx.fillStyle = colors.board;
    ctx.fillRect(NEXT_BOX_X, NEXT_BOX_Y, NEXT_BOX_SIZE, NEXT_BOX_SIZE);
    const shape = next.shape;
    const offX = Math.floor((4 - shape[0].length) / 2);
    const offY = Math.floor((4 - shape.length) / 2);
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        drawBlock(
          ctx,
          colors,
          offX + c,
          offY + r,
          shape[r][c],
          30,
          1,
          NEXT_BOX_X,
          NEXT_BOX_Y,
        );
  };

  const drawOverlay = () => {
    ctx.fillStyle = colors.overlay;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = colors.accent;
    ctx.font = `bold 48px ${FONT}`;
    ctx.fillText("GAME OVER", W / 2, H / 2 - 20);
    ctx.fillStyle = colors.text;
    ctx.font = `24px ${FONT}`;
    ctx.fillText(`Puntuación: ${fmt(score)}`, W / 2, H / 2 + 30);
  };

  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = colors.background;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = colors.board;
    ctx.fillRect(BOARD_X, BOARD_Y, COLS * BLOCK, ROWS * BLOCK);
    drawGrid();

    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        drawBlock(ctx, colors, c, r, board[r][c], BLOCK, 1, BOARD_X, BOARD_Y);

    if (state === "playing") drawPiece(current, ghostY(board, current), 0.2);
    drawPiece(current, current.y);

    drawStat("SCORE", fmt(score), 0);
    drawStat("LINES", fmt(lines), 1);
    drawStat("LEVEL", fmt(level), 2);
    drawNext();

    if (state === "gameover") drawOverlay();
  };

  // ── Bucle principal ─────────────────────────────────────────────────────────
  let lastTime: number | null = null;
  let rafId = 0;
  let destroyed = false;

  const update = (dt: number) => {
    if (state === "gameover") {
      gameOverTimer += dt;
      if (gameOverTimer >= GAME_OVER_DELAY && !gameOverNotified) {
        gameOverNotified = true;
        callbacks.onGameOver(score);
      }
      return;
    }
    dropAccum += dt * 1000;
    if (dropAccum >= dropInterval) {
      dropAccum = 0;
      if (!collide(board, current.shape, current.x, current.y + 1)) {
        current.y++;
      } else {
        lockPiece();
      }
    }
  };

  let frozenDrawn = false; // ya se pintó el frame congelado actual

  const loop = (ts: number) => {
    if (destroyed) return;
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
    draw();
    rafId = requestAnimationFrame(loop);
  };

  // ── Pausa ───────────────────────────────────────────────────────────────────
  const onVisibility = () => {
    hidden = document.hidden;
    lastTime = null;
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  document.addEventListener("visibilitychange", onVisibility);

  initGame();
  syncCallbacks(true);
  rafId = requestAnimationFrame(loop);

  return {
    setSkin(id) {
      colors = SKINS[id];
      frozenDrawn = false; // fuerza un redibujo aunque esté en pausa o game over
    },
    setPaused(paused) {
      userPaused = paused;
      lastTime = null;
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
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
