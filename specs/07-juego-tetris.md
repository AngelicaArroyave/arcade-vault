# SPEC 07 — Juego Tetris jugable con leaderboard

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 04, SPEC 05, SPEC 06
> **Date:** 2026-12-03
> **Objective:** Portar a TypeScript el juego de canvas `references/started-games/03-tetris` como el juego real `tetris`, integrarlo en el reproductor y guardar su puntuación en Supabase.

---

## Por qué existe esta spec

SPEC 05 dejó `asteroides` como primer juego real y SPEC 06 conectó su puntuación a Supabase. `references/started-games/03-tetris` es un Tetris completo en JavaScript plano (`game.js`, 332 líneas, `index.html` 62, `style.css` 236; sin bundler). No se puede copiar tal cual:

- Usa variables globales (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `animId`, …) y un `ctx` global.
- El HUD (SCORE, LINES, LEVEL), la vista NEXT (un segundo `<canvas>` de 120×120) y la lista de controles son DOM fuera del canvas.
- Tiene teclas y UI propias: `P` pausa, botón Reiniciar, overlay PAUSA/GAME OVER en el DOM y botón de tema claro/oscuro con `localStorage['tetris-theme']`.
- El tablero es 300×600 (1:2) y `crt-screen` es 4:3.
- No tiene vidas.

Hoy `app/_games/registry.ts` **no existe**: la integración de SPEC 05 está cableada a `asteroides` (`isAsteroids` en `game-player.tsx`, `REAL_GAME_ID` en `juegos/[id]/page.tsx`, `asteroids-canvas.tsx`). Por eso el Paso 1 del plan generaliza esa integración (ver `.claude/skills/add-game/contrato.md`) antes de añadir Tetris. Los juegos siguientes solo tocarán su carpeta, el registro, `games.ts`, `globals.css` y una migración.

El catálogo ya tiene `caida` (PUZZLE, simulado, `cover-tetro`), un juego distinto. `tetris` es una entrada nueva; `caida` no se toca.

Discrepancia del original: el README habla de 7 piezas, pero `game.js` define 8 (añade la pieza N, una "tuerca" 3×3 gris) y `randomPiece` sortea 1..8. Se porta el código.

## Alcance

**Dentro:**

- Generalización de la integración de juegos reales: `app/_games/types.ts`, `app/_games/registry.ts` y `app/_components/game-canvas.tsx`; `asteroides` pasa al registro y `asteroids-canvas.tsx` se elimina.
- Entrada `tetris` en `GAMES` (`app/_data/games.ts`), en la posición 10.ª, y portada `cover-tetris` en `app/globals.css`.
- Motor portado a TypeScript en `app/_games/tetris/` con la lógica y los valores del original: tablero 10×20, 8 piezas (I, O, T, S, Z, J, L, N), rotación horaria con wall kicks `[0, -1, 1, -2, 2]`, soft drop, hard drop, pieza fantasma, pieza siguiente, limpieza de líneas, puntuación, niveles y velocidad de caída.
- API `createTetrisGame(canvas, callbacks)` que devuelve `GameEngine` (`{ setPaused, restart, destroy }`).
- Canvas 800×600 (4:3) con el tablero 300×600 centrado y el panel del original dibujado en el canvas: SCORE, LINES y LEVEL a la izquierda, NEXT a la derecha. El motor además notifica puntuación, vidas y nivel a React: ambos HUD conviven.
- Una sola vida: `onLives(1)` al empezar y `onLives(0)` al terminar. Terminar la partida es "perder esa vida" (la pieza nueva no cabe al aparecer).
- Overlay GAME OVER en el canvas ~2 s con la puntuación y luego el modal FIN DEL JUEGO existente.
- Teclas: `←` `→` mover, `↑` o `X` rotar, `↓` bajar, `Espacio` caída. Línea de ayuda bajo la pantalla CRT.
- Pausa automática cuando la pestaña pierde visibilidad.
- Tope de puntuación: `MAX_SCORE = 1_000_000` (clamp en el motor).
- Migración que siembra `tetris` en `games`; GUARDAR PUNTUACIÓN inserta en `scores`.

**Fuera de alcance (specs futuras):**

- Controles táctiles y gamepad.
- Sonido y música (el original no tiene).
- Tema claro/oscuro del original: se porta solo la paleta oscura, fija.
- Mecánicas que el original no tenga (hold, bolsa de 7, rotación antihoraria, T-spin, SRS completo, combos).
- Tecla `P` y botón Reiniciar del original.
- Sustituir o tocar `caida` u otros juegos simulados.
- Autenticación, anti-trampa, tipos `Database` generados, tests.

## Rutas

Sin rutas nuevas: `generateStaticParams` sobre `GAMES` crea `/juegos/tetris` y `/juegos/tetris/jugar`.

## Modelo de datos

**1. Entrada nueva de `GAMES`** (tipo `Game` sin cambios, al final de la lista):

```ts
// app/_data/games.ts
{
  id: "tetris",
  title: "TETRIS",
  short: "Encaja ocho piezas y limpia líneas.",
  long: "Ocho piezas caen sobre un tablero de 10 por 20: las siete clásicas y una tuerca hueca. Muévelas, rótalas y déjalas caer para completar líneas. Cada 10 líneas sube el nivel y la caída se acelera. Flechas para mover, rotar y bajar, Espacio para caída instantánea.",
  cat: "PUZZLE",
  cover: "cover-tetris",
  color: "green",
  best: 61400,        // mock, como el resto del catálogo
  plays: "2.4K",      // mock
}
```

**2. Migración** `supabase/migrations/<timestamp>_seed_tetris.sql`, aplicada con `apply_migration`. No cambia esquema, RLS ni grants:

```sql
insert into public.games (id, title) values ('tetris', 'TETRIS');
```

**3. Tipos genéricos y registro** (los crea el Paso 1):

```ts
// app/_games/types.ts
export type GameCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void;
};
export type GameEngine = {
  setPaused: (paused: boolean) => void;
  restart: () => void;
  destroy: () => void;
};

// app/_games/registry.ts
export const REAL_GAMES: Record<
  string,
  {
    create: (c: HTMLCanvasElement, cb: GameCallbacks) => GameEngine;
    width: number;
    height: number;
    lives: number; // vidas iniciales del HUD de React (evita un parpadeo antes del primer callback)
    controls: string; // línea de ayuda bajo la pantalla CRT
  }
>;
// asteroides: { create: createAsteroidsGame, width: 800, height: 600, lives: 3,
//   controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR" }
// tetris:     { create: createTetrisGame,     width: 800, height: 600, lives: 1,
//   controls: "← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO CAÍDA" }
```

`AsteroidsCallbacks` y `AsteroidsGame` se sustituyen por `GameCallbacks` y `GameEngine` (mismas firmas).

**4. Motor.** Firma:

```ts
// app/_games/tetris/engine.ts
export function createTetrisGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

Estado interno (equivalente al de `game.js`, dentro de la closure, no global): `board` (matriz 20×10; `0` vacío, `1..8` índice de color), `current`, `next` (`{ type, shape, x, y }`), `score`, `lines`, `level`, `dropInterval`, `dropAccum`, `lastTime`, `state` (`"playing" | "gameover"`), `gameOverTimer` (nuevo, 2 s) y dos banderas de pausa (`userPaused`, `hidden`) cuyo OR congela el bucle. Desaparecen `paused`, `gameOver`, `animId` global y todas las referencias al DOM.

Constantes que no cambian respecto a `game.js`:

- `COLS = 10`, `ROWS = 20`, `BLOCK = 30` (tablero 300×600).
- `COLORS` (índice → color): 1 `#4dd0e1` I, 2 `#ffd54f` O, 3 `#ba68c8` T, 4 `#81c784` S, 5 `#e57373` Z, 6 `#90caf9` J, 7 `#ffb74d` L, 8 `#9e9e9e` N.
- `PIECES`: las 8 matrices del original (I 4×4; O 2×2; T, S, Z, J, L, N 3×3; N = anillo `[[8,8,8],[8,0,8],[8,8,8]]`).
- `LINE_SCORES = [0, 100, 300, 500, 800]`.
- Pieza nueva: tipo `floor(random * 8) + 1`, `x = floor(COLS / 2) - floor(ancho / 2)`, `y = 0`.
- Nivel = `floor(lines / 10) + 1`; `dropInterval = max(100, 1000 - (level - 1) * 90)` ms; inicial 1000.
- Puntos: línea(s) = `LINE_SCORES[n] × level` (con el nivel **antes** de recalcularlo); soft drop con `↓` +1 por fila si la pieza baja (si no puede bajar, se fija sin puntos); hard drop +2 por celda recorrida. La caída automática no da puntos.
- Pieza fantasma con `globalAlpha = 0.2`; brillo de bloque `rgba(255,255,255,0.12)` de 4 px de alto; bloque dibujado con 1 px de margen (`size - 2`).

Valores nuevos de la integración (no existen en el original):

- Canvas interno 800×600. Origen del tablero `BOARD_X = 250`, `BOARD_Y = 0`.
- Paleta fija del tema oscuro del original: fondo del canvas `#0f0f17`, fondo del tablero y de la caja NEXT `#1a1a25`, rejilla `#22222e` (`lineWidth = 0.5`).
- Panel izquierdo (x ≈ 20–230): etiquetas SCORE, LINES, LEVEL con su valor debajo. Panel derecho (x ≈ 570–780): etiqueta NEXT y caja 120×120 con la pieza siguiente centrada en una cuadrícula 4×4 de bloques de 30 px (misma lógica `offX`, `offY` del original). Tipografía monoespaciada. Las posiciones exactas son constantes en `constants.ts`.
- `MAX_SCORE = 1_000_000`: `score = min(score + puntos, MAX_SCORE)`.
- `GAME_OVER_DELAY = 2` s.
- Formato de números del HUD del canvas: `toLocaleString("es-ES")`.

Convenciones:

- Las clases o funciones puras (`Piece`, `Board`, helpers de rotación y colisión) reciben el tablero y el `ctx` por parámetro o constructor; no hay `ctx` ni estado global.
- El motor solo se instancia dentro de `useEffect`. Ningún `Math.random` ni acceso a `window` o `document` ocurre durante el render, y el motor no toca `document.body` (la rejilla es constante).
- Entrada: eventos discretos en `keydown` (como el original, con auto-repetición del teclado para `←`, `→`, `↓`). `preventDefault` en `keydown` y `keyup` para `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Space` y `KeyX`, salvo que el evento venga de `INPUT` o `TEXTAREA`. No hay tecla `P`.
- Con la pausa activa o la partida terminada, el motor ignora las teclas de juego.
- Los callbacks se emiten solo cuando el valor cambia, nunca por frame. `restart()` emite `onScore(0)`, `onLives(1)` y `onLevel(1)`. Al terminar, `onLives(0)` y, ~2 s después, `onGameOver(score)`.
- `LINES` solo existe en el canvas; el HUD de React no tiene campo para él y no se añade.
- `dt` con tope de 50 ms (el original no lo tenía); al reanudar se reinicia `lastTime`. Al pausar y en `blur` no hay estado de teclas que vaciar (la entrada es por eventos), pero se ignoran los eventos mientras dure la pausa.
- En el original `loop` no dibuja el último frame cuando la partida termina; en el port se dibuja el tablero final y encima el overlay GAME OVER (dimming `rgba(0,0,0,0.6)`, "GAME OVER" y `Puntuación: N`).
- El overlay GAME OVER no reinicia con ninguna tecla.
- Claves de `localStorage`: ninguna nueva. No se porta `tetris-theme`.

## Archivos que aparecen o cambian

```
app/_games/types.ts                           (nuevo: GameCallbacks, GameEngine)
app/_games/registry.ts                        (nuevo: REAL_GAMES con asteroides y tetris)
app/_components/game-canvas.tsx               (nuevo, client: generaliza asteroids-canvas)
app/_components/asteroids-canvas.tsx          (se elimina)
app/_components/game-player.tsx               (cambia: REAL_GAMES[game.id] en lugar de isAsteroids; lives inicial del registro)
app/juegos/[id]/page.tsx                      (cambia: game.id in REAL_GAMES en lugar de REAL_GAME_ID)
app/_games/asteroids/engine.ts                (cambia: tipos genéricos)
app/_data/games.ts                            (cambia: + entrada "tetris")
app/globals.css                               (cambia: + .cover-tetris)
app/_games/tetris/constants.ts                (nuevo: COLS, ROWS, BLOCK, COLORS, PIECES, LINE_SCORES, layout, paleta, MAX_SCORE)
app/_games/tetris/utils.ts                    (nuevo: createBoard, rotateCW, collide, randomPiece)
app/_games/tetris/entities.ts                 (nuevo: pieza activa, fusión, limpieza, fantasma, dibujo de bloques)
app/_games/tetris/engine.ts                   (nuevo: createTetrisGame, entrada, bucle, HUD del canvas, overlay)
supabase/migrations/<timestamp>_seed_tetris.sql  (nuevo)
```

`references/started-games/03-tetris/` no se modifica ni se importa. `app/_lib/scores.ts`, `app/salon/*` y `app/_lib/supabase/*` no cambian: el salón ya crea una tab por fila de `games`.

## Plan de implementación

Antes del paso 1, leer en `node_modules/next/dist/docs/01-app/` la guía de Client Components y la de `cacheComponents` (el reproductor es una página server + componente client; no se espera impacto, pero la versión difiere de la memorizada).

1. **Generalizar la integración.** Crear `types.ts`, `registry.ts` (solo con `asteroides`, incluido `lives: 3` y su línea de controles actual) y `game-canvas.tsx` (recibe `create`, `width`, `height`, `paused`, `restartToken` y los callbacks; mantiene refs de callbacks; crea el motor en `useEffect` con cleanup). Hacer que `asteroids/engine.ts` use `GameCallbacks`/`GameEngine`. Cambiar `game-player.tsx` y `juegos/[id]/page.tsx` al registro y borrar `asteroids-canvas.tsx`. Verificar: asteroides se juega, se pausa, termina y guarda igual que antes; `grep -r "isAsteroids\|REAL_GAME_ID\|AsteroidsCanvas" app` no devuelve nada; los juegos simulados no cambian; `npm run lint` y `npm run build` pasan.
2. **Catálogo y semilla.** Añadir la entrada `tetris` a `GAMES`, `.cover-tetris` a `globals.css` (portada: 3–4 piezas apiladas en la línea de `cover-tetro`) y la migración `seed_tetris`, aplicada con `apply_migration`. Verificar: `/biblioteca` muestra 10 tarjetas, `/juegos/tetris` renderiza con portada, `select id from games` devuelve `asteroides` y `tetris`.
3. **Constantes y utilidades.** Crear `constants.ts` y `utils.ts` portando constantes, `createBoard`, `randomPiece`, `collide` y `rotateCW`, con el tablero por parámetro. Verificar: `npm run build` sin errores de tipos.
4. **Entidades.** Crear `entities.ts` sin globals: `tryRotate` con kicks, `merge`, `clearLines`, `ghostY`, `drawBlock`. Verificar: `npm run lint` y `npm run build` pasan.
5. **Motor.** Crear `engine.ts`: estado en closure, entrada por `keydown` con `preventDefault`, caída automática con `dropAccum`, puntuación con clamp, `draw` (fondo, rejilla, tablero, fantasma, pieza actual, panel con SCORE/LINES/LEVEL y NEXT), overlay GAME OVER, `gameOverTimer` de 2 s, `setPaused`, `restart`, pausa por `visibilitychange`, `destroy` y callbacks. Verificar: `npm run build` pasa.
6. **Registro y reproductor.** Añadir `tetris` a `REAL_GAMES` (`lives: 1`, línea de controles) y revisar en `game-player.tsx`: vidas inicial desde el registro, HUD de React con `♥` y luego `—` al terminar, GUARDAR PUNTUACIÓN, línea de controles, responsive a 375 px. Corregir en `globals.css` solo si hay fallos visibles. Verificar: `npm run lint` y `npm run build` pasan.

El último paso no es "probar todo": eso son los criterios.

## Criterios de aceptación

Base:

- [x] `npm run lint` y `npm run build` terminan sin errores.
- [x] `/biblioteca` muestra una tarjeta más (10); buscar "tetris" deja 1; filtrar por PUZZLE incluye CAÍDA y TETRIS.
- [x] `/juegos/tetris` y `/juegos/tetris/jugar` responden 200; los juegos simulados (incluido `caida`) siguen mostrando el puntaje simulado y sin GUARDAR.
- [x] El home (`/`) muestra los mismos 6 juegos de antes.
- [x] Al entrar a `/juegos/tetris/jugar` el canvas muestra el tablero vacío con una pieza en la fila 0, la siguiente pieza en NEXT, SCORE 0, LINES 0, LEVEL 1; el HUD de React muestra 0, 1 vida (`♥`) y nivel 01, sin parpadeo de 3 vidas.
- [x] `←` `→` `↑` `X` `↓` y `Espacio` funcionan y la página no hace scroll al pulsarlos.
- [x] PAUSA congela el juego y muestra "EN PAUSA"; REANUDAR continúa sin salto ni caída brusca de la pieza.
- [x] Cambiar de pestaña pausa el motor y volver no provoca un salto.
- [x] Al terminar la partida el canvas muestra el overlay GAME OVER ~2 s y luego se abre el modal FIN DEL JUEGO con la puntuación final.
- [x] Ninguna tecla reinicia desde el overlay de fin.
- [x] FIN abre el modal con el puntaje actual y detiene el juego; escribir espacios en el campo de nombre funciona.
- [x] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'tetris'`, el nombre y la puntuación, y muestra "PUNTUACIÓN GUARDADA".
- [x] Si la inserción falla, el modal muestra error y permite reintentar sin perder nombre ni puntuación; el botón no se pulsa dos veces mientras guarda.
- [x] JUGAR DE NUEVO reinicia al estado inicial (tablero vacío, 0, 1 vida, nivel 01); VOLVER AL VAULT navega a `/biblioteca`.
- [x] El salón muestra una tab más, TETRIS (vacía o con podio y filas), y `/juegos/tetris` muestra el leaderboard y "Partidas" y "Mejor global" reales.
- [x] Salir con SALIR y volver no duplica el bucle ni las acciones por pulsación (una pulsación de `←` mueve una columna).
- [x] La consola no muestra errores ni warnings de hidratación en `/juegos/tetris/jugar`.
- [x] A 375 px el canvas ocupa el ancho de la pantalla CRT sin scroll horizontal.
- [x] `grep -r "references/started-games" app`, `grep -r "av_scores" app` y `grep -r "service_role" app` no devuelven resultados.
- [x] `get_advisors` (security) no reporta tablas sin RLS.

Generalización (Paso 1):

- [x] `/juegos/asteroides/jugar` se juega, pausa, termina y guarda igual que antes, con 3 vidas iniciales y su línea de controles.
- [x] `grep -r "isAsteroids\|REAL_GAME_ID\|AsteroidsCanvas" app` no devuelve resultados y `app/_components/asteroids-canvas.tsx` no existe.

Propios de Tetris:

- [x] El tablero es 10×20 y cada celda del canvas mide 30 px internos; el tablero queda centrado en el canvas 800×600.
- [x] Se generan las 8 piezas, incluida la tuerca N gris (anillo 3×3 con hueco central); no existe ninguna otra.
- [x] La pieza nueva aparece en `y = 0` con `x = 3` si es I, `x = 4` si es O y `x = 4` si es de 3 columnas.
- [x] `←` y `→` mueven una columna y no atraviesan paredes ni bloques fijos.
- [x] `↑` y `X` rotan en sentido horario; pegada a una pared, la pieza se desplaza según los kicks `[0, -1, 1, -2, 2]` o no gira si ninguno cabe.
- [x] `↓` baja una fila y suma 1 punto; con la pieza apoyada la fija sin sumar.
- [x] `Espacio` baja la pieza hasta la pieza fantasma, la fija y suma 2 puntos por celda recorrida.
- [x] La pieza fantasma (alpha 0.2) siempre marca la posición donde aterrizará la pieza actual.
- [x] La caída automática es de 1 fila por segundo en el nivel 1 y no suma puntos.
- [x] Limpiar 1, 2, 3 y 4 líneas a la vez suma 100, 300, 500 y 800 por el nivel vigente antes de recalcularlo (p. ej. 4 líneas en nivel 1 = 800; en nivel 2 = 1600).
- [x] El nivel sube a 2 al llegar a 10 líneas, el HUD de React muestra 02 y la caída pasa a 910 ms; en el nivel 11 el intervalo es 100 ms y no baja de ahí.
- [x] La vista NEXT muestra la pieza que aparecerá a continuación y se actualiza al fijar cada pieza.
- [x] Si la pieza nueva colisiona al aparecer, la partida termina: el canvas dibuja el tablero final y el overlay GAME OVER con `Puntuación: N`, el HUD de React pasa a `—` en vidas y 2 s después se abre el modal.
- [x] La puntuación mostrada y enviada nunca supera 1.000.000 (`MAX_SCORE`); con la puntuación en el tope, el siguiente cambio de score no la aumenta.
- [x] La línea de controles `← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO CAÍDA` aparece en `/juegos/tetris/jugar` y no en los juegos simulados.
- [x] `P` no pausa ni hace nada en el juego; no existe botón Reiniciar ni toggle de tema; `localStorage['tetris-theme']` no se crea.

## Decisiones tomadas y descartadas

- **Sí:** `tetris` como entrada nueva del catálogo (posición 10, `cover-tetris`, PUZZLE, color green); `caida` se queda simulado. Decisión del usuario. **No:** reemplazar `caida`; cambia home y portada. **No:** insertarla antes de la 7.ª posición; cambia los 6 juegos del home (`slice(0, 6)`).
- **Sí:** el Paso 1 generaliza la integración (registro, `GameCanvas`, tipos genéricos) y migra `asteroides`. Es la forma que prevé `contrato.md` y evita copiar `isAsteroids` para cada juego. **No:** añadir `isTetris` junto a `isAsteroids`; no escala.
- **Sí:** `lives` en el registro (vidas iniciales del HUD de React). `game-player.tsx` hoy inicia en `useState(3)`; sin esto Tetris mostraría 3 corazones hasta el primer callback. **No:** ocultar el campo VIDAS; la plataforma mantiene el mismo HUD en todos los juegos.
- **Sí:** Tetris tiene una sola vida: `onLives(1)` al empezar y `onLives(0)` al terminar. Decisión del usuario: todos los juegos tienen vidas, y aquí perder esa única vida termina la partida. **No:** `onLives` nunca emitido; **No:** columna o callback nuevo de LÍNEAS en React; amplía el contrato de todos los juegos.
- **Sí:** `onLevel` con el nivel del original, `floor(lines / 10) + 1`. El reproductor no calcula nada por su cuenta para este juego.
- **Sí:** se conserva el HUD del original, ahora dibujado en el canvas (SCORE, LINES, LEVEL, NEXT), y además el motor notifica a React. Ambos conviven aunque dupliquen información. **No:** quitar el panel del canvas; **No:** estado de React por frame.
- **Sí:** canvas 800×600 (4:3) con el tablero 300×600 centrado y el panel a los lados, escalado por CSS al ancho de `crt-screen`. Decisión del usuario. Aprovecha toda la pantalla CRT y conserva el panel. **No:** letterbox de 300×600 con bandas negras; **No:** aspecto 1:2 solo para este juego; obliga a scroll a 375 px.
- **Sí:** overlay GAME OVER en el canvas ~2 s con la puntuación y luego el modal automático (igual que SPEC 05). No hay victoria en Tetris. **No:** modal inmediato; el overlay apenas se vería.
- **Sí:** se eliminan `P` y el botón Reiniciar. Decisión del usuario. La pausa es el botón PAUSA de la plataforma y el reinicio es JUGAR DE NUEVO: un único camino evita estados contradictorios con el modal abierto. **No:** mapear `P` a la pausa de la plataforma; exige que el reproductor escuche teclas por juego.
- **Sí:** se mantiene `X` además de `↑` para rotar, como el original.
- **Sí:** las 8 piezas, incluida la tuerca N, como en `game.js`. Decisión del usuario; el código manda sobre el README. **No:** quitar la N; cambia el gameplay.
- **Sí:** paleta oscura fija, sin toggle ni `localStorage['tetris-theme']`. Decisión del usuario. La plataforma ya es oscura y el motor no debe leer `document.body`. **No:** portar el tema claro; amplía el alcance.
- **Sí:** clamp de la puntuación a `MAX_SCORE = 1_000_000` en el motor, para respetar el `CHECK` de `scores`. Decisión del usuario. El juego sigue; solo deja de sumar. **No:** terminar la partida en el tope; añade una condición que el original no tiene. **No:** sin tope; un insert por encima del `CHECK` fallaría.
- **Sí:** sin sonido ni assets (el original no tiene). No se crea `public/games/tetris/`.
- **Sí:** estética del original (bloques de colores sobre fondo oscuro); el CRT aporta el carácter retro. **No:** repintar con la paleta neón.
- **Sí:** `dt` con tope de 50 ms, reinicio de `lastTime` al reanudar y pausa por `visibilitychange`. Con `dropInterval >= 100 ms` el tope no altera el ritmo de juego normal y evita un salto de varias filas al volver de otra pestaña.
- **Sí:** el port dibuja el último frame antes del overlay GAME OVER (el original lo omite). Cambio de presentación, no de lógica.
- **Sí:** el auto-repeat del teclado se conserva como en el original, también en `Espacio`: mantenerlo pulsado encadena caídas. **No:** filtrar `e.repeat`; cambia el gameplay del original.
- **Sí:** valores mock `best: 61400` y `plays: "2.4K"`, como el resto del catálogo.
- **Sí:** riesgo aceptado: cualquiera puede insertar una puntuación falsa con la llave publicable (decisión de SPEC 06). `CHECK` limita rango y largo; el anti-trampa va en una spec con auth o validación en servidor.

## Riesgos identificados

| Riesgo                                                                        | Mitigación                                                                                                                                |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| StrictMode ejecuta el efecto dos veces y deja dos bucles o listeners          | `destroy` cancela `requestAnimationFrame` y quita todos los listeners; criterio de no duplicación.                                        |
| Hydration mismatch por `Math.random` o `window` en render                     | El motor solo corre en `useEffect`; el render devuelve solo el `<canvas>`.                                                                |
| `Espacio` activa el botón enfocado (p. ej. PAUSA tras un clic) además de caer | `preventDefault` en `keydown` y `keyup`; si persiste, desenfocar el botón tras el clic.                                                   |
| Salto de `dt` al reanudar tras pausa o pestaña oculta                         | Reiniciar `lastTime`; `dt` con tope de 50 ms.                                                                                             |
| El Paso 1 rompe `asteroides` al generalizar                                   | Criterios de generalización explícitos y verificación de `asteroides` antes de añadir nada de Tetris; `grep` de los nombres antiguos.     |
| Parpadeo de 3 corazones en Tetris antes del primer callback                   | `lives` inicial en el registro y `useState(real?.lives ?? 3)`.                                                                            |
| Texto del panel borroso o ilegible por el escalado CRT                        | Aceptado: es el estilo CRT. Fuente monoespaciada de tamaño grande (≥ 20 px internos); si resulta ilegible, subirlo en una spec posterior. |
| `Espacio` mantenido encadena caídas y termina la partida sin querer           | Aceptado: igual que el original. Decisión registrada; `e.repeat` se filtraría en una spec futura si molesta.                              |
| Un clic rápido en `Espacio` tras el overlay GAME OVER reinicia o cae en vacío | El estado `gameover` ignora todas las teclas de juego; criterio de aceptación "ninguna tecla reinicia".                                   |
| Puntuación falsa con la llave publicable                                      | Aceptado; `CHECK` limita rango y largo; anti-trampa en spec con auth.                                                                     |
| Canvas 4:3 deja bandas laterales vacías si el panel queda pobre               | El panel (SCORE, LINES, LEVEL, NEXT) ocupa ambos laterales; verificar visualmente a 1280 px y a 375 px.                                   |

## Lo que **no** está en esta spec

- Controles táctiles, gamepad, sonido y música.
- Tema claro/oscuro, `P` y botón Reiniciar del original.
- Mecánicas nuevas (hold, bolsa de 7, T-spin, combos, rotación antihoraria).
- Sustituir `caida` u otros juegos simulados.
- Autenticación, anti-trampa, rate limit y moderación.
- Tipos `Database` generados y tests automatizados.
- Campo LÍNEAS en el HUD de React.

Cada uno, si llega, va en su propia spec.
