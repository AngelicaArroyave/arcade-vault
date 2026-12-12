import type { SkinId } from "../skins";
import type { GameCallbacks, GameEngine } from "../types";
import {
  BALL_SIZE,
  BOUNCE_SOUND_SRC,
  BREAK_SOUND_SRC,
  CANVAS_H,
  CANVAS_W,
  EXPLOSION_DURATION,
  GAME_OVER_DELAY,
  INITIAL_LIVES,
  MAX_DT,
  PADDLE_SPEED,
  PAUSE_BTN_GAP,
  PAUSE_BTN_H,
  PAUSE_BTN_ROW_X,
  PAUSE_BTN_W,
  PAUSE_BTN_Y,
  POINTS_PER_BLOCK,
  SPRITESHEET_SRC,
  TOTAL_LEVELS,
} from "./constants";
import {
  createBall,
  createBlocks,
  createExplosion,
  createPaddle,
  drawBall,
  drawBlock,
  drawExplosion,
  drawPaddle,
  placeBall,
  type Block,
  type Explosion,
} from "./entities";
import { LEVELS } from "./levels";
import { SKINS } from "./skins";
import { clamp, collideAABB } from "./utils";

type State = "playing" | "gameover" | "win";

export function createArkanoidGame(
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
  const paddle = createPaddle();
  const ball = createBall();
  let blocks: Block[] = [];
  // Capa cacheada (fondo + bloques vivos): solo cambia al romper un bloque, cargar nivel o cambiar skin.
  let blocksLayer: HTMLCanvasElement | null = null;
  let blocksDirty = true;
  let explosions: Explosion[] = [];
  let lives = INITIAL_LIVES;
  let score = 0;
  let currentLevel = 1;
  let state: State = "playing";
  let gameOverTimer = 0;
  let gameOverNotified = false;
  const keys = { ArrowLeft: false, ArrowRight: false };

  // Tres pausas independientes; su OR congela el bucle.
  let ownPaused = false; // P / Escape (la del juego original)
  let userPaused = false; // botón PAUSA de la plataforma
  let hidden = typeof document !== "undefined" && document.hidden;
  const platformPaused = () => userPaused || hidden;
  const frozen = () => ownPaused || userPaused || hidden;

  let spritesheet: HTMLImageElement | null = null;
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
    if (force || currentLevel !== lastLevel) {
      lastLevel = currentLevel;
      callbacks.onLevel(currentLevel);
    }
  };

  const clearKeys = () => {
    keys.ArrowLeft = false;
    keys.ArrowRight = false;
  };

  // ── Audio ───────────────────────────────────────────────────────────────────
  const bounceSound = new Audio(BOUNCE_SOUND_SRC);
  const breakSound = new Audio(BREAK_SOUND_SRC);
  const playing = new Set<HTMLAudioElement>();

  const play = (sound: HTMLAudioElement) => {
    const node = sound.cloneNode() as HTMLAudioElement;
    playing.add(node);
    node.addEventListener("ended", () => playing.delete(node));
    node.play().catch(() => playing.delete(node)); // política de autoplay
  };

  // ── Niveles ─────────────────────────────────────────────────────────────────
  const loadLevel = (n: number) => {
    currentLevel = n;
    const level = LEVELS[n - 1];
    blocks = createBlocks(level);
    blocksDirty = true;
    explosions = [];
    placeBall(ball, paddle, level.speed);
  };

  const initGame = () => {
    paddle.x = (CANVAS_W - paddle.w) / 2;
    lives = INITIAL_LIVES;
    score = 0;
    state = "playing";
    gameOverTimer = 0;
    gameOverNotified = false;
    ownPaused = false;
    loadLevel(1);
  };

  // ── Input ───────────────────────────────────────────────────────────────────
  const isTyping = (e: KeyboardEvent): boolean => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");
  };

  const pointerToCanvas = (e: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (isTyping(e)) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      keys[e.key] = true;
      return;
    }
    if (
      (e.key === "p" || e.key === "P" || e.key === "Escape") &&
      state === "playing" &&
      !platformPaused()
    ) {
      ownPaused = !ownPaused;
      lastTime = null;
      if (ownPaused) clearKeys();
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (isTyping(e)) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      keys[e.key] = false;
    }
  };

  // PointerEvent extiende MouseEvent: sirve para ratón y dedo.
  const onPointerMove = (e: MouseEvent) => {
    const { x } = pointerToCanvas(e);
    paddle.x = clamp(x - paddle.w / 2, 0, CANVAS_W - paddle.w);
  };

  const onClick = (e: MouseEvent) => {
    if (!ownPaused) return;
    const { x, y } = pointerToCanvas(e);
    for (let i = 0; i < TOTAL_LEVELS; i++) {
      const bx = PAUSE_BTN_ROW_X + i * (PAUSE_BTN_W + PAUSE_BTN_GAP);
      if (
        x >= bx &&
        x <= bx + PAUSE_BTN_W &&
        y >= PAUSE_BTN_Y &&
        y <= PAUSE_BTN_Y + PAUSE_BTN_H
      ) {
        loadLevel(i + 1);
        ownPaused = false;
        lastTime = null;
        syncCallbacks();
        return;
      }
    }
  };

  const onBlur = () => clearKeys();

  const onVisibility = () => {
    hidden = document.hidden;
    lastTime = null;
    if (hidden) clearKeys();
  };

  // ── Lógica ──────────────────────────────────────────────────────────────────
  const update = (dt: number) => {
    if (state !== "playing") {
      gameOverTimer += dt;
      if (gameOverTimer >= GAME_OVER_DELAY && !gameOverNotified) {
        gameOverNotified = true;
        callbacks.onGameOver(score);
      }
      return;
    }

    if (keys.ArrowLeft) paddle.x = Math.max(0, paddle.x - PADDLE_SPEED * dt);
    if (keys.ArrowRight)
      paddle.x = Math.min(CANVAS_W - paddle.w, paddle.x + PADDLE_SPEED * dt);

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Paredes izquierda, derecha y techo
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
      play(bounceSound);
    }
    if (ball.x + ball.w >= CANVAS_W) {
      ball.x = CANVAS_W - ball.w;
      ball.vx = -Math.abs(ball.vx);
      play(bounceSound);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
      play(bounceSound);
    }

    // Paleta
    if (
      ball.vy > 0 &&
      ball.x + ball.w > paddle.x &&
      ball.x < paddle.x + paddle.w &&
      ball.y + ball.h >= paddle.y &&
      ball.y + ball.h <= paddle.y + paddle.h + 8
    ) {
      ball.y = paddle.y - ball.h;
      ball.vy = -Math.abs(ball.vy);
      play(bounceSound);
    }

    // Bloques: uno por frame
    for (const block of blocks) {
      if (!block.alive) continue;
      if (collideAABB(ball, block)) {
        block.alive = false;
        blocksDirty = true;
        explosions.push(createExplosion(block));
        score += POINTS_PER_BLOCK;
        ball.vy = -ball.vy;
        play(breakSound);
        if (blocks.every((b) => !b.alive)) {
          if (currentLevel < TOTAL_LEVELS) {
            loadLevel(currentLevel + 1);
          } else {
            state = "win";
            gameOverTimer = 0;
          }
        }
        break;
      }
    }

    for (const exp of explosions) exp.elapsed += dt * 1000;
    explosions = explosions.filter((exp) => exp.elapsed < EXPLOSION_DURATION);

    // Pelota perdida
    if (state === "playing" && ball.y > CANVAS_H) {
      lives--;
      if (lives <= 0) {
        lives = 0;
        state = "gameover";
        gameOverTimer = 0;
      } else {
        placeBall(ball, paddle, LEVELS[currentLevel - 1].speed);
      }
    }
  };

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  const drawEndOverlay = (message: string) => {
    ctx.fillStyle = colors.overlay;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = colors.text;
    ctx.font = "bold 64px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(message, CANVAS_W / 2, CANVAS_H / 2);
  };

  const drawPauseOverlay = () => {
    ctx.fillStyle = colors.pauseOverlay;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.fillStyle = colors.text;
    ctx.font = "bold 56px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PAUSA", CANVAS_W / 2, 260);

    ctx.font = "bold 16px monospace";
    ctx.fillText("Saltar al nivel:", CANVAS_W / 2, 310);

    for (let i = 0; i < TOTAL_LEVELS; i++) {
      const bx = PAUSE_BTN_ROW_X + i * (PAUSE_BTN_W + PAUSE_BTN_GAP);
      const isActive = i + 1 === currentLevel;
      ctx.fillStyle = isActive ? colors.accent : colors.button;
      ctx.strokeStyle = colors.buttonBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, PAUSE_BTN_Y, PAUSE_BTN_W, PAUSE_BTN_H, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isActive ? colors.buttonActiveText : colors.text;
      ctx.font = "bold 20px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        String(i + 1),
        bx + PAUSE_BTN_W / 2,
        PAUSE_BTN_Y + PAUSE_BTN_H / 2,
      );
    }
  };

  const draw = (img: HTMLImageElement) => {
    if (blocksDirty) {
      blocksLayer ??= document.createElement("canvas");
      blocksLayer.width = CANVAS_W;
      blocksLayer.height = CANVAS_H;
      const lctx = blocksLayer.getContext("2d");
      if (lctx) {
        lctx.fillStyle = colors.background;
        lctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        lctx.filter = colors.spriteFilter;
        for (const block of blocks)
          if (block.alive) drawBlock(lctx, img, block);
        blocksDirty = false;
      }
    }
    ctx.filter = "none";
    ctx.drawImage(blocksLayer!, 0, 0);

    ctx.filter = colors.spriteFilter;
    for (const exp of explosions) drawExplosion(ctx, img, exp);
    drawPaddle(ctx, img, paddle);
    drawBall(ctx, img, ball.x, ball.y, ball.w);
    ctx.filter = "none";

    if (state === "playing") {
      ctx.fillStyle = colors.text;
      ctx.font = "bold 18px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`Score: ${score}`, 10, 10);
      ctx.textAlign = "center";
      ctx.fillText(`Nivel: ${currentLevel}`, CANVAS_W / 2, 10);
      ctx.filter = colors.spriteFilter;
      const spacing = 4;
      for (let i = 0; i < lives; i++) {
        const bx = CANVAS_W - 10 - (lives - i) * (BALL_SIZE + spacing);
        drawBall(ctx, img, bx, 10, BALL_SIZE);
      }
      ctx.filter = "none";
    }

    if (state === "gameover") drawEndOverlay("GAME OVER");
    if (state === "win") drawEndOverlay("¡COMPLETASTE EL JUEGO!");
    if (ownPaused) drawPauseOverlay();
  };

  // ── Bucle principal ─────────────────────────────────────────────────────────
  let frozenDrawn = false; // ya se pintó el frame congelado actual

  const loop = (ts: number) => {
    if (destroyed || !spritesheet) return;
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
    draw(spritesheet);
    rafId = requestAnimationFrame(loop);
  };

  // ── Arranque ────────────────────────────────────────────────────────────────
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("keyup", onKeyUp);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", onBlur);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerdown", onPointerMove);
  canvas.addEventListener("click", onClick);

  initGame();
  syncCallbacks(true);

  const img = new Image();
  img.onload = () => {
    if (destroyed) return;
    spritesheet = img;
    rafId = requestAnimationFrame(loop);
  };
  img.onerror = () => console.error("Failed to load spritesheet");
  img.src = SPRITESHEET_SRC;

  return {
    setSkin(id) {
      colors = SKINS[id];
      blocksDirty = true;
      frozenDrawn = false;
    },
    setPaused(paused) {
      userPaused = paused;
      lastTime = null;
      if (paused) clearKeys();
    },
    restart() {
      initGame();
      frozenDrawn = false;
      lastTime = null;
      clearKeys();
      syncCallbacks(true);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerMove);
      canvas.removeEventListener("click", onClick);
      img.onload = null;
      for (const node of playing) node.pause();
      playing.clear();
    },
  };
}
