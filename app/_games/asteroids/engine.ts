import {
  H,
  POINTS,
  POWERUP_DROP_CHANCE,
  POWERUP_DURATION,
  W,
} from "./constants";
import {
  Asteroid,
  Bullet,
  Particle,
  PowerUp,
  Ship,
  resetTransform,
  setPose,
  type Keys,
} from "./entities";
import { dist, rand } from "./utils";
import type { GameCallbacks, GameEngine } from "../types";
import { DEFAULT_SKIN, type SkinId } from "../skins";
import { SKINS } from "./skins";

type State = "playing" | "dead" | "gameover";

const GAME_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "Space"];
const GAME_OVER_DELAY = 2;

export function createAsteroidsGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
  skinId: SkinId = DEFAULT_SKIN,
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

  // ── Input ───────────────────────────────────────────────────────────────────
  const keys: Keys = {};
  const justPressed: Keys = {};

  const clearKeys = () => {
    for (const k of Object.keys(keys)) delete keys[k];
    for (const k of Object.keys(justPressed)) delete justPressed[k];
  };

  const pressed = (code: string): boolean => {
    const val = !!justPressed[code];
    justPressed[code] = false;
    return val;
  };

  const isTyping = (e: KeyboardEvent): boolean => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!GAME_KEYS.includes(e.code) || isTyping(e)) return;
    e.preventDefault();
    if (frozen()) return;
    if (!keys[e.code]) justPressed[e.code] = true;
    keys[e.code] = true;
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (!GAME_KEYS.includes(e.code) || isTyping(e)) return;
    e.preventDefault();
    keys[e.code] = false;
  };

  // ── Estado ──────────────────────────────────────────────────────────────────
  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let state: State = "playing";
  let deadTimer = 0;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;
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

  const spawnAsteroids = (count: number) => {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number, y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  };

  const initGame = () => {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    score = 0;
    lives = 3;
    level = 1;
    state = "playing";
    deadTimer = 0;
    gameOverTimer = 0;
    gameOverNotified = false;
    spawnAsteroids(4);
  };

  const nextLevel = () => {
    level++;
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    ship.reset();
    spawnAsteroids(3 + level);
  };

  const explode = (x: number, y: number, count = 8) => {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  };

  const killShip = () => {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    lives--;
    if (lives <= 0) {
      state = "gameover";
      gameOverTimer = GAME_OVER_DELAY;
    } else {
      state = "dead";
      deadTimer = 2;
    }
  };

  // ── Update ──────────────────────────────────────────────────────────────────
  const update = (dt: number) => {
    if (state === "gameover") {
      particles.forEach((p) => p.update(dt));
      particles = particles.filter((p) => !p.dead);
      gameOverTimer -= dt;
      if (gameOverTimer <= 0 && !gameOverNotified) {
        gameOverNotified = true;
        callbacks.onGameOver(score);
      }
      return;
    }

    if (state === "dead") {
      deadTimer -= dt;
      particles.forEach((p) => p.update(dt));
      particles = particles.filter((p) => !p.dead);
      asteroids.forEach((a) => a.update(dt));
      if (deadTimer <= 0) {
        state = "playing";
        ship.reset();
      }
      return;
    }

    // Disparar
    if (pressed("Space")) {
      bullets.push(...ship.tryShoot());
    }

    ship.update(dt, keys);
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    particles.forEach((p) => p.update(dt));
    powerUps.forEach((p) => p.update(dt));

    bullets = bullets.filter((b) => !b.dead);
    particles = particles.filter((p) => !p.dead);
    powerUps = powerUps.filter((p) => !p.dead);

    for (const p of powerUps) {
      if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
      }
    }

    // Bala vs asteroide
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!powerUpSpawned) {
            killsSinceSpawn++;
            const guaranteed = killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              powerUps.push(new PowerUp(a.x, a.y));
              powerUpSpawned = true;
            }
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);

    // Nave vs asteroide
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }

    // Nivel completado
    if (asteroids.length === 0) nextLevel();
  };

  // ── Draw ────────────────────────────────────────────────────────────────────
  const drawLifeIcon = (x: number, y: number) => {
    setPose(ctx, x, y, -Math.PI / 2);
    ctx.strokeStyle = colors.ship;
    ctx.lineWidth = 1.2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.stroke();
    resetTransform(ctx);
  };

  const drawHUD = () => {
    ctx.fillStyle = colors.text;
    ctx.font = "15px monospace";

    ctx.textAlign = "left";
    ctx.fillText(`SCORE  ${score}`, 14, 26);

    ctx.textAlign = "center";
    ctx.fillText(`NIVEL ${level}`, W / 2, 26);

    for (let i = 0; i < lives; i++) drawLifeIcon(W - 16 - i * 22, 18);

    if (ship.tripleShot > 0) {
      ctx.textAlign = "left";
      ctx.fillStyle = colors.accent;
      ctx.fillText(`3x  ${ship.tripleShot.toFixed(1)}s`, 14, 46);
    }
  };

  const drawOverlay = (title: string, sub: string) => {
    ctx.textAlign = "center";
    ctx.fillStyle = colors.overlay;
    ctx.font = "bold 46px monospace";
    ctx.fillText(title, W / 2, H / 2 - 18);
    ctx.font = "18px monospace";
    ctx.fillStyle = colors.textDim;
    ctx.fillText(sub, W / 2, H / 2 + 22);
  };

  const draw = () => {
    ctx.fillStyle = colors.background;
    ctx.fillRect(0, 0, W, H);

    particles.forEach((p) => p.draw(ctx, colors));
    asteroids.forEach((a) => a.draw(ctx, colors));
    powerUps.forEach((p) => p.draw(ctx, colors));
    bullets.forEach((b) => b.draw(ctx, colors));
    ship.draw(ctx, colors);

    drawHUD();

    if (state === "gameover") drawOverlay("GAME OVER", `PUNTAJE: ${score}`);
  };

  // ── Bucle principal ─────────────────────────────────────────────────────────
  let lastTime: number | null = null;
  let rafId = 0;
  let destroyed = false;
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
      const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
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
    if (frozen()) clearKeys();
    lastTime = null;
  };

  const onBlur = () => clearKeys();

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  document.addEventListener("visibilitychange", onVisibility);

  initGame();
  syncCallbacks(true);
  rafId = requestAnimationFrame(loop);

  return {
    setSkin(id) {
      colors = SKINS[id];
      frozenDrawn = false;
    },
    setPaused(paused) {
      userPaused = paused;
      if (frozen()) clearKeys();
      lastTime = null;
    },
    restart() {
      initGame();
      clearKeys();
      frozenDrawn = false;
      lastTime = null;
      syncCallbacks(true);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
