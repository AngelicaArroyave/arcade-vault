# SPEC 08 — Juego Arkanoid jugable con leaderboard

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 04, SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-03
> **Objective:** Portar a TypeScript el juego de canvas `references/started-games/04-arkanoid` como el juego real `arkanoid`, integrarlo en el reproductor y guardar su puntuación en Supabase.

---

## Por qué existe esta spec

SPEC 05 dejó `asteroides` como primer juego real, SPEC 06 conectó su puntuación a Supabase y SPEC 07 añadió `tetris` y creó el registro genérico (`app/_games/registry.ts`, `types.ts`, `game-canvas.tsx`). `references/started-games/04-arkanoid` es un Arkanoid completo en JavaScript plano (`game.js` 268 líneas, `levels.js` 50, `assets/spritesheet.js` 66; sin bundler). No se puede copiar tal cual:

- Usa globals (`canvas`, `ctx`, `paddle`, `ball`, `blocks`, `explosions`, `lives`, `score`, `gameState`, `currentLevel`, `isPaused`, `keys`, `lastTime`) y `document.getElementById`.
- Carga un spritesheet PNG con scripts globales (`loadSpritesheet`, `drawSprite`, `drawFrame`, `SPRITES`, `EXPLOSION_FRAMES`, `LEVELS`) y arranca el bucle en el callback de carga.
- Tiene teclas y UI propias: `P`/`Escape` pausan y el overlay de pausa dibuja un selector para saltar a cualquier nivel con clics en el canvas.
- La victoria (`gameState = 'win'`) deja la pantalla congelada sin salida; la plataforma necesita llegar al modal de fin.
- Reproduce dos MP3 con `new Audio(...)` y `cloneNode().play()` sin tratar el rechazo de la promesa.
- La pausa propia (`isPaused`) convive con la que necesita la plataforma (botón PAUSA, modal, pestaña oculta): el port debe combinar ambas sin perder la del original.

`app/_games/registry.ts` ya existe, así que no hay paso de generalización: el juego solo toca su carpeta, el registro, `games.ts`, `globals.css`, `public/games/arkanoid/` y una migración.

El catálogo ya tiene `bloque-buster` (ARCADE, simulado, `cover-bricks`), un juego distinto. `arkanoid` es una entrada nueva; `bloque-buster` no se toca.

## Alcance

**Dentro:**

- Entrada `arkanoid` en `GAMES` (`app/_data/games.ts`), en la posición 11.ª, y portada `cover-arkanoid` en `app/globals.css`.
- Motor portado a TypeScript en `app/_games/arkanoid/` con la lógica y los valores del original: paleta, pelota, colisiones AABB (un bloque por frame), rebotes en paredes y paleta, 5 niveles con patrón y velocidad propios, explosión de bloques de 4 frames, 3 vidas, puntuación de 10 por bloque.
- API `createArkanoidGame(canvas, callbacks)` que devuelve `GameEngine` (`{ setPaused, restart, destroy }`).
- Canvas 800×600 (4:3) escalado por CSS al ancho de `crt-screen`. El HUD original del canvas se conserva (`Score`, `Nivel`, bolas de vida) y el motor además notifica a React: ambos HUD conviven.
- Controles del original, sin cambios: ratón sobre el canvas y `←` `→` mueven la paleta; `P` o `Escape` pausan y reanudan; el overlay de pausa del canvas conserva el selector `Saltar al nivel:` con botones 1–5. Línea de ayuda bajo la pantalla CRT.
- Pausa propia del juego (`ownPaused`) independiente de la pausa de la plataforma (ver Modelo de datos).
- Assets en `public/games/arkanoid/`: `spritesheet-breakout.png`, `ball-bounce.mp3`, `break-sound.mp3`, copiados desde `references/`.
- Sonido: rebote (paredes y paleta) y rotura de bloque, como el original.
- Victoria: al completar el nivel 5 el canvas muestra `¡COMPLETASTE EL JUEGO!` ~2 s y luego se abre el modal FIN DEL JUEGO con la puntuación.
- Fin por vidas: overlay `GAME OVER` en el canvas ~2 s y luego el modal.
- Pausa automática cuando la pestaña pierde visibilidad.
- Migración que siembra `arkanoid` en `games`; GUARDAR PUNTUACIÓN inserta en `scores`.

**Fuera de alcance (specs futuras):**

- Controles táctiles y gamepad.
- Música y sonidos que el original no tenga.
- Mecánicas que el original no tenga (power-ups, bloques de varios golpes, rebote con ángulo según el punto de la paleta, láser, vidas extra).
- Que el botón PAUSA de la plataforma y la pausa propia (`P`/`Escape`) se sincronicen entre sí (exigiría un callback nuevo en `GameCallbacks`).
- Control de volumen o silencio.
- Tope de puntuación en el motor (ver Decisiones).
- Sustituir o tocar `bloque-buster` u otros juegos simulados.
- Autenticación, anti-trampa, tipos `Database` generados, tests.

## Rutas

Sin rutas nuevas: `generateStaticParams` sobre `GAMES` crea `/juegos/arkanoid` y `/juegos/arkanoid/jugar`.

## Modelo de datos

**1. Entrada nueva de `GAMES`** (tipo `Game` sin cambios, al final de la lista):

```ts
// app/_data/games.ts
{
  id: "arkanoid",
  title: "ARKANOID",
  short: "Rebota la pelota y rompe cinco muros de bloques.",
  long: "Mueve la paleta con el ratón o las flechas y rebota la pelota para romper todos los bloques. Son cinco niveles con patrones distintos y la pelota gana un 10 % de velocidad en cada uno. Tienes tres vidas: si la pelota cae, pierdes una.",
  cat: "ARCADE",
  cover: "cover-arkanoid",
  color: "magenta",
  best: 1840,        // mock, como el resto del catálogo
  plays: "1.8K",     // mock
}
```

**2. Migración** `supabase/migrations/<timestamp>_seed_arkanoid.sql`, aplicada con `apply_migration`. No cambia esquema, RLS ni grants:

```sql
insert into public.games (id, title) values ('arkanoid', 'ARKANOID');
```

**3. Registro** (`app/_games/registry.ts`, entrada nueva):

```ts
// arkanoid: { create: createArkanoidGame, width: 800, height: 600, lives: 3,
//   controls: "RATÓN / ← → MOVER · P / ESC PAUSA" }
```

**4. Motor.** Firma:

```ts
// app/_games/arkanoid/engine.ts
export function createArkanoidGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

Estado interno (equivalente al de `game.js`, dentro de la closure, no global): `paddle` (`x`, `y`, `w`, `h`), `ball` (`x`, `y`, `w`, `h`, `vx`, `vy`), `blocks` (`x`, `y`, `w`, `h`, `color`, `alive`), `explosions` (`x`, `y`, `w`, `h`, `color`, `elapsed`), `lives`, `score`, `currentLevel`, `state` (`"playing" | "gameover" | "win"`), `keys` (`ArrowLeft`, `ArrowRight`), `lastTime`, `gameOverTimer` (nuevo, 2 s), `spritesLoaded` y tres banderas de pausa cuyo OR congela el bucle: `ownPaused` (el `isPaused` del original, con `P`/`Escape` y selector), `userPaused` (plataforma) y `hidden` (pestaña oculta). Desaparecen los globals.

Constantes que no cambian respecto al original:

- Canvas 800×600.
- `PADDLE_SPEED = 400` px/s; paleta `w = 81`, `h = 14`, `y = 560`, centrada en `x` al empezar (el sprite de 162×14 se dibuja escalado a 81×14).
- Pelota `w = 16`, `h = 16`; `BASE_BALL_VX = 200`, `BASE_BALL_VY = -300`; se coloca sobre la paleta (`x = paddle.x + (paddle.w - ball.w) / 2`, `y = paddle.y - ball.h`) con la velocidad base × `speed` del nivel y sale en movimiento sin pulsar nada.
- Bloques: `BLOCK_COLS = 10`, `BLOCK_ROWS = 6`, `BLOCK_W = 64`, `BLOCK_H = 24`, `BLOCKS_ORIGIN_X = (800 - 10 × 64) / 2 = 80`, `BLOCKS_ORIGIN_Y = 80`.
- 5 niveles (`LEVELS`), patrón y velocidad:

  | Nivel | Patrón                                                                                                               | Velocidad | Bloques |
  | ----- | -------------------------------------------------------------------------------------------------------------------- | --------- | ------- |
  | 1     | Parrilla 10×6; colores por fila `red, yellow, cyan, magenta, hotpink, green`                                         | 1.00      | 60      |
  | 2     | Pirámide (`pyStart = [4,3,2,1,0,0]`, `pyEnd = [5,6,7,8,9,9]`); colores `gray, cyan, hotpink, yellow, magenta, green` | 1.10      | 40      |
  | 3     | Ajedrez (`(col + row) % 2 === 0`); filas 0–2 `yellow`, 3–5 `magenta`                                                 | 1.21      | 30      |
  | 4     | Filas con huecos `gaps4`; colores `cyan, magenta, green, yellow, hotpink, red`                                       | 1.33      | 39      |
  | 5     | Marco más cruz (`col === 4 \|\| row === 2`); marco `cyan`, cruz interior `hotpink`                                   | 1.46      | 39      |

  Total 208 bloques: puntuación máxima 2.080.

- `EXPLOSION_DURATION = 150` ms, 4 frames (`min(floor(elapsed / 150 × 4), 3)`); el color `gray` usa los frames de `red`, como el original.
- Sprites (`SPRITES`, `EXPLOSION_FRAMES`): las coordenadas exactas de `assets/spritesheet.js`, copiadas a `constants.ts`.
- Reglas de física:
  - Rebote en paredes izquierda, derecha y techo; el suelo no rebota.
  - Rebote en paleta solo con `vy > 0`, solape horizontal y `ball.y + ball.h` entre `paddle.y` y `paddle.y + paddle.h + 8`; siempre invierte `vy` a negativo y recoloca la pelota sobre la paleta. No hay ángulo según el punto de impacto.
  - Colisión con bloque por AABB: invierte `vy`, suma 10 y procesa un solo bloque por frame.
  - Al romper el último bloque del nivel: si `currentLevel < 5` se carga el siguiente (la puntuación y las vidas se conservan, no se recentra la paleta); si es el 5, `state = "win"`.
  - Pelota perdida (`ball.y > 600`): `lives--`; si llega a 0, `state = "gameover"`; si no, la pelota vuelve a la paleta con la velocidad del nivel actual.
- HUD del canvas, solo con `state === "playing"`: `Score: N` a la izquierda y `Nivel: N` al centro (`bold 18px monospace`, blanco), una bola de 16×16 por vida alineada a la derecha con separación de 4 px.
- Overlays de fin: `rgba(0,0,0,0.6)` sobre todo el canvas y texto blanco `bold 64px monospace` centrado: `GAME OVER` o `¡COMPLETASTE EL JUEGO!`.
- Overlay de pausa propia (solo con `ownPaused`): `rgba(0,0,0,0.65)` sobre todo el canvas; `PAUSA` en `bold 56px monospace` blanco centrado en `y = 260`; `Saltar al nivel:` en `bold 16px monospace` en `y = 310`; 5 botones con `PAUSE_BTN_W = 60`, `PAUSE_BTN_H = 40`, `PAUSE_BTN_GAP = 12`, `PAUSE_BTN_Y = 340` y `PAUSE_BTN_ROW_X = (800 - (5 × 60 + 4 × 12)) / 2 = 226`, esquinas redondeadas de 6 px, borde blanco de 2 px, número `bold 20px monospace`; el del nivel actual con fondo `#f0c040` y texto negro, los demás `#444` y texto blanco.
- Selector de nivel: un clic en el botón `i` (coordenadas del puntero convertidas con `canvas.width / rect.width` y `canvas.height / rect.height`) ejecuta `loadLevel(i)` y `ownPaused = false`. `loadLevel` carga los bloques del nivel, vacía `explosions`, recoloca la pelota sobre la paleta con la velocidad del nivel y **conserva** puntuación, vidas y posición de la paleta. Un clic fuera de los botones no hace nada. Con `ownPaused` falso el clic se ignora.

Valores nuevos de la integración (no existen en el original):

- `GAME_OVER_DELAY = 2` s, también para la victoria.
- Overlay `EN PAUSA` (botón PAUSA de la plataforma) lo pone la plataforma, no el canvas; el overlay `PAUSA` con selector de nivel (pausa propia) lo dibuja el canvas. Son independientes: la plataforma no se entera de `ownPaused`, y reanudar desde el botón REANUDAR no cierra el overlay del canvas (hace falta `P`, `Escape` o elegir nivel).
- Fondo del canvas `#000`, como el original.

Convenciones:

- El `ctx`, el spritesheet y el estado de teclas se pasan por parámetro o constructor; no hay globals ni `document.getElementById`.
- El motor solo se instancia dentro de `useEffect`. Ningún `Math.random` ni acceso a `window` o `document` ocurre durante el render (el motor no usa `Math.random`).
- Carga de assets: el motor crea `new Image()` con `src = "/games/arkanoid/spritesheet-breakout.png"` y arranca el bucle en `onload`; `destroy()` antes de que cargue cancela el arranque. Si la imagen falla, `console.error` y el juego no arranca (igual que el original). Los sprites se dibujan directamente desde la imagen, sin el canvas intermedio del original.
- Sonido: dos `HTMLAudioElement` creados en el motor desde `/games/arkanoid/ball-bounce.mp3` y `/games/arkanoid/break-sound.mp3`; cada evento reproduce un `cloneNode()` y captura el rechazo de `play()` con `.catch(() => {})` (política de autoplay). No hay audio mientras el motor está en pausa o terminado.
- Entrada de teclado: estado en `keys` (`ArrowLeft`, `ArrowRight`), como el original. `preventDefault` en `keydown` y `keyup` de `ArrowLeft` y `ArrowRight`, salvo que el evento venga de `INPUT` o `TEXTAREA`.
- `P`, `p` y `Escape` (en `keydown` del `document`, como el original) alternan `ownPaused` solo con `state === "playing"`, sin `preventDefault`. Se ignoran si el evento viene de `INPUT` o `TEXTAREA` (el campo de nombre del modal debe aceptar la letra `p`) y si la plataforma tiene el motor pausado (`userPaused` o `hidden`).
- Entrada de ratón, como el original: `mousemove` sobre el canvas con `scaleX = canvas.width / rect.width` y `paddle.x = clamp(mouseX - paddle.w / 2, 0, 800 - paddle.w)`; actúa también con la pausa o la partida terminada. `click` sobre el canvas solo actúa con `ownPaused` (selector de nivel).
- Al pausar (cualquiera de las tres) y en `blur` de la ventana se vacía `keys`.
- Los callbacks se emiten solo cuando el valor cambia. `restart()` carga el nivel 1 (`loadLevel(1)`), recentra la paleta, pone 3 vidas y 0 puntos y emite `onScore(0)`, `onLives(3)` y `onLevel(1)`. `restart()` también pone `ownPaused = false`. `onLevel` emite el nivel al empezar y en cada cambio (1 a 5), incluido un salto desde el selector. Al perder la última vida, `onLives(0)` y, ~2 s después, `onGameOver(score)`. En victoria, `onLives` conserva las vidas restantes y `onGameOver(score)` se emite ~2 s después.
- `dt` con tope de 50 ms (el original no lo tenía); al reanudar se reinicia `lastTime`.
- En el original el HUD desaparece al terminar; el port conserva ese comportamiento y dibuja el último frame del tablero bajo el overlay.
- El overlay de fin no reinicia con ninguna tecla ni clic (con `state` distinto de `"playing"` `P`/`Escape` no hacen nada, como el original).
- `destroy()` cancela `requestAnimationFrame`, quita los listeners de teclado, ventana y canvas y detiene el audio en curso.
- Claves de `localStorage`: ninguna nueva.

## Archivos que aparecen o cambian

```
app/_data/games.ts                               (cambia: + entrada "arkanoid")
app/globals.css                                  (cambia: + .cover-arkanoid)
app/_games/registry.ts                           (cambia: + arkanoid)
app/_games/arkanoid/constants.ts                 (nuevo: tamaños, SPRITES, EXPLOSION_FRAMES, EXPLOSION_DURATION, rutas de assets)
app/_games/arkanoid/levels.ts                    (nuevo: LEVELS generados con la misma lógica que levels.js)
app/_games/arkanoid/utils.ts                     (nuevo: collideAABB, clamp)
app/_games/arkanoid/entities.ts                  (nuevo: paleta, pelota, bloque, explosión y su dibujo)
app/_games/arkanoid/engine.ts                    (nuevo: createArkanoidGame, entrada, bucle, HUD, overlay, audio)
public/games/arkanoid/spritesheet-breakout.png   (nuevo: copia de references)
public/games/arkanoid/ball-bounce.mp3            (nuevo: copia de references)
public/games/arkanoid/break-sound.mp3            (nuevo: copia de references)
supabase/migrations/<timestamp>_seed_arkanoid.sql (nuevo)
```

`references/started-games/04-arkanoid/` no se modifica ni se importa. `game-player.tsx`, `game-canvas.tsx`, `juegos/[id]/page.tsx`, `app/_lib/scores.ts`, `app/salon/*` y `app/_lib/supabase/*` no cambian: el reproductor y el salón ya funcionan por registro y por filas de `games`.

## Plan de implementación

Antes del paso 1, leer en `node_modules/next/dist/docs/01-app/` la guía de Client Components, la de `cacheComponents` y la de archivos estáticos (`public/`), porque la versión de Next difiere de la memorizada.

1. **Catálogo y semilla.** Añadir la entrada `arkanoid` a `GAMES`, `.cover-arkanoid` a `globals.css` (portada: filas de bloques de colores, una paleta y una pelota, en la línea de `cover-bricks` sin repetirla) y la migración `seed_arkanoid`, aplicada con `apply_migration`. Verificar: `/biblioteca` muestra 11 tarjetas, `/juegos/arkanoid` renderiza con portada, `select id from games` devuelve `asteroides`, `tetris` y `arkanoid`; el home sigue con los mismos 6 juegos.
2. **Assets.** Copiar el spritesheet y los 2 MP3 a `public/games/arkanoid/`. Verificar: las tres URLs `/games/arkanoid/...` responden 200.
3. **Constantes, niveles y utilidades.** Crear `constants.ts`, `levels.ts` y `utils.ts` portando constantes, sprites, frames de explosión y generación de niveles con la misma lógica. Verificar: `npm run build` sin errores de tipos y los 5 niveles suman 60, 40, 30, 39 y 39 bloques.
4. **Entidades.** Crear `entities.ts` sin globals: paleta, pelota, bloques y explosiones con su dibujo a partir de la imagen. Verificar: `npm run lint` y `npm run build` pasan.
5. **Motor.** Crear `engine.ts`: estado en closure, carga de imagen y arranque en `onload`, entrada de teclado y ratón (incluidos `P`/`Escape` y el clic del selector de nivel), `update` con las reglas de física del original, `draw` (bloques, explosiones, paleta, pelota, HUD, overlays de fin y overlay de pausa con selector), audio, `gameOverTimer` de 2 s para derrota y victoria, `setPaused`, `restart`, pausa por `visibilitychange`, `destroy` y callbacks. Verificar: `npm run build` pasa.
6. **Registro y reproductor.** Añadir `arkanoid` a `REAL_GAMES` (`lives: 3`, línea de controles) y revisar en el reproductor: vidas iniciales, GUARDAR PUNTUACIÓN, línea de controles, responsive a 375 px. Corregir en `globals.css` solo si hay fallos visibles. Verificar: `npm run lint` y `npm run build` pasan.

El último paso no es "probar todo": eso son los criterios.

## Criterios de aceptación

Base:

- [x] `npm run lint` y `npm run build` terminan sin errores.
- [x] `/biblioteca` muestra una tarjeta más (11); buscar "arkanoid" deja 1; filtrar por ARCADE incluye ARKANOID.
- [x] `/juegos/arkanoid` y `/juegos/arkanoid/jugar` responden 200; los juegos simulados (incluido `bloque-buster`) siguen mostrando el puntaje simulado y sin GUARDAR.
- [x] El home (`/`) muestra los mismos 6 juegos de antes.
- [x] Al entrar a `/juegos/arkanoid/jugar` el canvas muestra el nivel 1 (60 bloques en 6 filas de colores), la paleta centrada y la pelota en movimiento; el HUD del canvas muestra `Score: 0`, `Nivel: 1` y 3 bolas; el HUD de React muestra 0, 3 vidas y nivel 01.
- [x] `←` y `→` mueven la paleta y la página no hace scroll al pulsarlas.
- [x] PAUSA congela el juego y muestra "EN PAUSA"; REANUDAR continúa sin salto ni teclas pegadas.
- [x] Cambiar de pestaña pausa el motor y volver no provoca un salto.
- [x] Al terminar la partida el canvas muestra su overlay ~2 s y luego se abre el modal FIN DEL JUEGO con la puntuación final.
- [x] Ninguna tecla ni clic reinicia desde el overlay de fin.
- [x] FIN abre el modal con el puntaje actual y detiene el juego; escribir espacios en el campo de nombre funciona.
- [x] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'arkanoid'`, el nombre y la puntuación, y muestra "PUNTUACIÓN GUARDADA".
- [x] Si la inserción falla, el modal muestra error y permite reintentar sin perder nombre ni puntuación; el botón no se pulsa dos veces mientras guarda.
- [x] JUGAR DE NUEVO reinicia al estado inicial (nivel 1, 60 bloques, 0, 3 vidas, nivel 01); VOLVER AL VAULT navega a `/biblioteca`.
- [x] El salón muestra una tab más, ARKANOID (vacía o con podio y filas), y `/juegos/arkanoid` muestra el leaderboard y "Partidas" y "Mejor global" reales.
- [x] Salir con SALIR y volver no duplica el bucle ni el sonido: la pelota se mueve a la velocidad de una sola instancia y cada rebote suena una vez.
- [x] La consola no muestra errores ni warnings de hidratación en `/juegos/arkanoid/jugar`.
- [x] A 375 px el canvas ocupa el ancho de la pantalla CRT sin scroll horizontal.
- [x] `grep -r "references/started-games" app`, `grep -r "av_scores" app` y `grep -r "service_role" app` no devuelven resultados.
- [x] `get_advisors` (security) no reporta tablas sin RLS.

Propios de Arkanoid:

- [x] El canvas es 800×600 y los bloques miden 64×24 con origen en `x = 80`, `y = 80`.
- [x] Los 5 niveles tienen 60, 40, 30, 39 y 39 bloques y los patrones y colores de la tabla; el nivel 2 usa un bloque `gray` en la fila 0.
- [x] La pelota sale en movimiento al empezar cada nivel y tras perder una vida, con velocidad `(200, -300) × speed`: 200/−300 en el nivel 1 y 292/−438 en el nivel 5 (±1 px/s).
- [x] La pelota rebota en las paredes izquierda, derecha y techo, y atraviesa el suelo sin rebotar.
- [x] La pelota rebota en la paleta solo al bajar y siempre sale hacia arriba, sin importar el punto de impacto.
- [x] Romper un bloque suma 10 al HUD, invierte `vy` y lanza una explosión de 4 frames de 150 ms en total; solo se rompe un bloque por frame.
- [x] Al romper el último bloque de un nivel del 1 al 4 se carga el siguiente: el nivel del HUD de React sube a 02–05, la puntuación se conserva y la pelota vuelve a la paleta con la nueva velocidad.
- [x] Dejar caer la pelota resta una vida en ambos HUD y la pelota vuelve sobre la paleta; con 3 vidas perdidas el HUD de React pasa a `—` en vidas, el canvas dibuja el tablero final con `GAME OVER` y ~2 s después se abre el modal.
- [x] Al romper el último bloque del nivel 5 el canvas muestra `¡COMPLETASTE EL JUEGO!` y ~2 s después se abre el modal con la puntuación (máximo 2.080 con las vidas restantes sin cambiar).
- [x] El ratón mueve la paleta con la conversión de escala del canvas (a 375 px el puntero sigue a la paleta) y la paleta no sale de `0`–`719`.
- [x] `P` y `Escape` abren el overlay `PAUSA` del canvas con `Saltar al nivel:` y los botones 1–5 (el del nivel actual en `#f0c040`), congelan pelota y explosiones, y volver a pulsar `P` o `Escape` reanuda sin salto ni teclas pegadas.
- [x] Un clic en el botón N del overlay carga el nivel N (bloques del patrón N, velocidad `(200, -300) × speed`), conserva puntuación, vidas y paleta, cierra el overlay y el HUD de React muestra el nivel 0N.
- [x] Un clic fuera de los botones del overlay no hace nada, y con el juego sin pausar los clics en el canvas no hacen nada.
- [x] El selector funciona a 375 px: el clic acierta el botón correcto con el canvas escalado.
- [x] `P` y `Escape` no hacen nada tras GAME OVER ni tras la victoria, ni con PAUSA de la plataforma activa; escribir la letra `p` en el campo de nombre del modal no activa nada.
- [x] El ratón mueve la paleta también con el overlay de pausa abierto, como el original.
- [x] Saltar de nivel no cambia el tope: la puntuación sigue siendo 10 por bloque roto y nunca supera 2.080.
- [x] El sonido de rebote suena en paredes y paleta, el de rotura al romper un bloque, y no suena nada en pausa ni tras terminar.
- [x] Un rechazo de `play()` por autoplay no genera errores en consola.
- [x] La línea `RATÓN / ← → MOVER · P / ESC PAUSA` aparece en `/juegos/arkanoid/jugar` y no en los juegos simulados.

## Decisiones tomadas y descartadas

- **Sí:** `arkanoid` como entrada nueva del catálogo (posición 11, `cover-arkanoid`, ARCADE, color magenta); `bloque-buster` se queda simulado. Decisión del usuario. **No:** reemplazar `bloque-buster`; cambia el home y la portada. **No:** `rompebloques` como id; el usuario eligió `arkanoid`.
- **Sí:** el registro genérico de SPEC 07 se reutiliza; no hay paso de generalización.
- **Sí:** se conserva el HUD del canvas (`Score`, `Nivel`, bolas) y además el motor notifica a React por callbacks. Decisión del usuario. Ambos conviven aunque dupliquen información. **No:** quitar el HUD del canvas; **No:** estado de React por frame.
- **Sí:** vidas = bolas (3, `onLives(3)` al empezar y `onLives(0)` al perder la última); niveles = 1 a 5 con `onLevel`. El original ya los tiene.
- **Sí:** ratón y flechas, como el original. Decisión del usuario. **No:** solo flechas; cambia la jugabilidad.
- **Sí:** el ratón mueve la paleta siempre, también con pausa o fin, como el original. Decisión del usuario: la jugabilidad se conserva tal cual. **No:** ignorarlo en pausa; era un cambio no pedido.
- **Sí:** se conservan `P`/`Escape` y el overlay de pausa con selector de nivel (1–5), tal cual el original. Decisión del usuario (corrige la anterior, que los eliminaba): la jugabilidad de la referencia no se toca. Se implementa como pausa propia `ownPaused`, separada de la de la plataforma; el OR de `ownPaused`, `userPaused` y `hidden` congela el bucle. **No:** eliminarlos; **No:** mapear `P`/`Escape` a la pausa de la plataforma; exigiría que el reproductor escuche teclas por juego o un callback nuevo en `GameCallbacks`.
- **Sí:** `P`/`Escape` se ignoran desde `INPUT`/`TEXTAREA` y con la plataforma pausada; sin `preventDefault`. Escribir `p` en el modal no debe pausar y `Escape` conserva su función en el navegador. Es el único añadido a esas teclas.
- **Sí:** el selector permite saltar de nivel y guardar una puntuación sin haber jugado los anteriores. Riesgo aceptado: conserva el original y la puntuación máxima sigue siendo 2.080. **No:** limitarlo; cambia el original.
- **Sí:** las dos pausas no se sincronizan: el botón PAUSA no cierra el overlay propio y `P` no cambia el botón. Evita ampliar `GameCallbacks` para todos los juegos; si molesta, va en otra spec.
- **Sí:** victoria con overlay `¡COMPLETASTE EL JUEGO!` ~2 s y modal automático. Decisión del usuario. Mismo flujo que GAME OVER. **No:** modal inmediato; el overlay apenas se vería. **No:** quedarse congelado como el original; el jugador no podría guardar.
- **Sí:** sprites y sonido dentro de alcance, en `public/games/arkanoid/`. Decisión del usuario. La estética depende del spritesheet y el original ya tiene los MP3. `app/` nunca importa de `references/`. **No:** juego sin sonido; **No:** controles de volumen o silencio, fuera de alcance.
- **Sí:** `play()` sin `await` y con `.catch(() => {})`. La política de autoplay puede rechazarlo antes de la primera interacción.
- **Sí:** canvas 800×600 interno (4:3), escalado por CSS al 100 % de `crt-screen`. No hay letterbox ni cambio de aspecto.
- **Sí:** sin tope de puntuación. La máxima posible es 2.080, lejos del `CHECK` de 1.000.000 de `scores`. Decisión del usuario. **No:** clamp a `MAX_SCORE`; sería código que nunca se ejecuta.
- **Sí:** estética del original (sprites sobre fondo negro); el CRT aporta el carácter retro. **No:** repintar con la paleta neón.
- **Sí:** `dt` con tope de 50 ms, reinicio de `lastTime` al reanudar y pausa por `visibilitychange`. Con una pelota de hasta 438 px/s un salto largo la atravesaría bloques o paleta; el tope lo evita.
- **Sí:** el port dibuja el último frame bajo el overlay de fin (el original ya lo hace). Sin cambio.
- **Sí:** el rebote en bloque siempre invierte `vy` y el rebote en paleta no depende del punto de impacto, aunque no sea realista. El gameplay se porta sin cambios. **No:** ángulos de rebote por zona; mecánica nueva.
- **Sí:** los sprites se dibujan desde la imagen, sin el canvas intermedio del original. Cambio interno, mismo resultado.
- **Sí:** valores mock `best: 1840` y `plays: "1.8K"`, como el resto del catálogo; el mock respeta el máximo real de 2.080.
- **Sí:** riesgo aceptado: cualquiera puede insertar una puntuación falsa con la llave publicable (decisión de SPEC 06). `CHECK` limita rango y largo; el anti-trampa va en una spec con auth o validación en servidor.

## Riesgos identificados

| Riesgo                                                                                                   | Mitigación                                                                                                                             |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| StrictMode ejecuta el efecto dos veces y deja dos bucles, listeners o sonidos                            | `destroy` cancela rAF, quita listeners, detiene el audio y cancela el arranque si la imagen no ha cargado; criterio de no duplicación. |
| Hydration mismatch por `window` en render                                                                | El motor solo corre en `useEffect`; el render devuelve solo el `<canvas>`.                                                             |
| `destroy()` llega antes de que cargue la imagen y el `onload` arranca un bucle huérfano                  | El `onload` comprueba una bandera `destroyed` antes de arrancar.                                                                       |
| El spritesheet falla al cargar y el canvas queda negro                                                   | `console.error` como el original; la ruta `/games/arkanoid/spritesheet-breakout.png` se verifica en el Paso 2.                         |
| `Espacio` o flechas desplazan la página o activan el botón enfocado                                      | `preventDefault` en `keydown` y `keyup` de `←` `→`; si persiste con botones, desenfocar tras el clic.                                  |
| Dos pausas independientes (botón PAUSA y `P`/`Escape`) dejan el overlay del canvas abierto tras REANUDAR | Aceptado y documentado en Decisiones; el overlay propio se cierra con `P`, `Escape` o eligiendo nivel.                                 |
| Teclas pegadas al pausar o cambiar de pestaña                                                            | Vaciar `keys` al pausar y en `blur`.                                                                                                   |
| Salto de `dt` al reanudar y pelota que atraviesa bloques o paleta                                        | Reiniciar `lastTime`; `dt` con tope de 50 ms.                                                                                          |
| Autoplay bloquea el audio hasta la primera interacción                                                   | `.catch(() => {})`; el usuario ya ha pulsado o movido el ratón al jugar.                                                               |
| El ratón sobre el canvas escalado por CSS desplaza la paleta                                             | Conversión `canvas.width / rect.width`; criterio a 375 px.                                                                             |
| Sonido molesto o inesperado al volver a la pestaña                                                       | Sin audio en pausa ni oculta; control de volumen queda en una spec futura.                                                             |
| Sprites suavizados y borrosos por el escalado CRT                                                        | Aceptado: es el estilo CRT; `imageSmoothingEnabled = false` solo si resulta ilegible, en una spec posterior.                           |
| Sin controles táctiles el juego no se puede jugar en móvil                                               | Declarado fuera de alcance; el canvas escala y se ve, pero no responde al toque.                                                       |
| Puntuación falsa con la llave publicable                                                                 | Aceptado; `CHECK` limita rango y largo; anti-trampa en spec con auth.                                                                  |

## Lo que **no** está en esta spec

- Controles táctiles, gamepad, música, control de volumen.
- Sincronizar el botón PAUSA de la plataforma con la pausa propia `P`/`Escape`.
- Mecánicas nuevas (power-ups, bloques de varios golpes, ángulos de rebote, láser, vidas extra).
- Tope de puntuación en el motor.
- Sustituir `bloque-buster` u otros juegos simulados.
- Autenticación, anti-trampa, rate limit y moderación.
- Tipos `Database` generados y tests automatizados.

Cada uno, si llega, va en su propia spec.
