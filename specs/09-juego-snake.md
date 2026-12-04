# SPEC 09 — Juego Snake jugable con leaderboard

> **Status:** Aprobado
> **Depends on:** SPEC 01, SPEC 04, SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-03
> **Objective:** Crear el juego de canvas `snake` (diseño nuevo con las frutas de `references/source-assets/snake-assets`), integrarlo en el reproductor y guardar su puntuación en Supabase.

---

## Por qué existe esta spec

SPEC 05 dejó `asteroides` como primer juego real, SPEC 06 conectó su puntuación a Supabase, SPEC 07 creó el registro genérico (`app/_games/registry.ts`, `types.ts`, `game-canvas.tsx`) y SPEC 08 añadió `arkanoid`. La referencia de este juego, `references/source-assets/snake-assets/`, **no trae código de juego**: solo `fruits.png` (hoja de 3790×442 px con tres filas de frutas: vectorial, pixel-art y fotográfica) y `sprites.js` (`window.SPRITE_ATLAS` con las coordenadas de 22 frutas de la fila mediana, `y = 136`, `h = 160`). Por eso es un juego nuevo y no un port: la mecánica es el Snake clásico y la spec define cada valor.

Qué no se puede copiar tal cual de `sprites.js`: usa el global `window.SPRITE_ATLAS` y la ruta `snake-assets/fruits.png`. El motor recibe las coordenadas como constantes tipadas y carga la imagen desde `public/games/snake/`.

`app/_games/registry.ts` ya existe, así que no hay paso de generalización: el juego solo toca su carpeta, el registro, `games.ts`, `public/games/snake/` y una migración.

El catálogo ya tiene `serpentina` (ARCADE, simulado, `cover-snake`). `snake` es una entrada nueva; `serpentina` no se toca.

## Alcance

**Dentro:**

- Entrada `snake` en `GAMES` (`app/_data/games.ts`), en la posición 12.ª, con la portada existente `cover-snake` (sin cambios en `globals.css`).
- Motor nuevo en `app/_games/snake/`: cuadrícula 20×15, movimiento por pasos, crecimiento al comer, bordes que atraviesan, colisión con el cuerpo, una fruta a la vez, niveles que aceleran.
- API `createSnakeGame(canvas, callbacks)` que devuelve `GameEngine` (`{ setPaused, restart, destroy }`).
- Canvas 800×600 (4:3), celdas de 40 px, escalado por CSS al ancho de `crt-screen`. HUD del canvas (`Score`, `Nivel`) y además notificación a React: ambos HUD conviven.
- Una sola vida: `onLives(1)` al empezar y `onLives(0)` al morir.
- Controles: `←` `↑` `→` `↓` y `W` `A` `S` `D`. Línea de ayuda bajo la pantalla CRT.
- Pausa solo con el botón PAUSA de la plataforma y por pestaña oculta.
- Assets en `public/games/snake/`: `fruits.png`, copiado desde `references/`. Se usa solo la fila mediana (pixel-art).
- Fin por choque: overlay `GAME OVER` en el canvas ~2 s y luego el modal FIN DEL JUEGO.
- Victoria (tablero lleno): overlay `¡TABLERO COMPLETO!` ~2 s y luego el mismo modal.
- Migración que siembra `snake` en `games`; GUARDAR PUNTUACIÓN inserta en `scores`.

**Fuera de alcance (specs futuras):**

- Controles táctiles y gamepad.
- Sonido y música (no hay audios en la referencia).
- Mecánicas nuevas: power-ups, obstáculos, frutas de distinto valor, modo de dos jugadores, tres vidas.
- Pausa propia con `P`/`Escape`.
- Récord local (`localStorage`).
- Sustituir o tocar `serpentina` u otros juegos simulados.
- Autenticación, anti-trampa, tipos `Database` generados, tests.

## Rutas

Sin rutas nuevas: `generateStaticParams` sobre `GAMES` crea `/juegos/snake` y `/juegos/snake/jugar`.

## Modelo de datos

**1. Entrada nueva de `GAMES`** (tipo `Game` sin cambios, al final de la lista):

```ts
// app/_data/games.ts
{
  id: "snake",
  title: "SNAKE",
  short: "Come frutas y crece sin morderte la cola.",
  long: "Guía a la serpiente por una cuadrícula de 20 por 15 y come la fruta que aparece en cada turno. Cada fruta suma 10 puntos y alarga el cuerpo. Cada 5 frutas sube el nivel y la serpiente se acelera. Los bordes se atraviesan, pero si te muerdes, la partida termina. Flechas o WASD para girar.",
  cat: "ARCADE",
  cover: "cover-snake",
  color: "green",
  best: 1260,     // mock, como el resto del catálogo
  plays: "1.2K",  // mock
}
```

**2. Migración** `supabase/migrations/20261203160000_seed_snake.sql`, aplicada con `apply_migration`. No cambia esquema, RLS ni grants:

```sql
insert into public.games (id, title) values ('snake', 'SNAKE');
```

**3. Registro** (`app/_games/registry.ts`, entrada nueva):

```ts
// snake: { create: createSnakeGame, width: 800, height: 600, lives: 1,
//   controls: "← ↑ → ↓ / WASD MOVER" }
```

**4. Motor.** Firma:

```ts
// app/_games/snake/engine.ts
export function createSnakeGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

Estado interno (dentro de la closure, sin globals): `snake` (lista de celdas `{ col, row }`, cabeza primero), `dir` (`{ dx, dy }` aplicada en el último paso), `dirQueue` (giros pendientes, máximo 2), `fruit` (`{ col, row, kind }`), `score`, `level`, `eaten` (frutas comidas), `state` (`"ready" | "playing" | "gameover" | "win"`), `accumulator` (ms acumulados hacia el siguiente paso), `lastTime`, `gameOverTimer`, `fruitsImage`, `spritesLoaded` y dos banderas de pausa cuyo OR congela el bucle: `userPaused` (plataforma) y `hidden` (pestaña oculta).

Constantes de diseño (definidas aquí; no existe original):

- Canvas 800×600; `CELL = 40`; `COLS = 20`; `ROWS = 15`.
- Inicio: 3 segmentos horizontales con la cabeza en `(col 10, row 7)` y el cuerpo en `(9, 7)` y `(8, 7)`; `dir = { dx: 1, dy: 0 }`; `state = "ready"`.
- Puntuación: `FRUIT_POINTS = 10`. Cada fruta comida alarga la serpiente 1 segmento.
- Nivel: `level = 1 + floor(eaten / 5)` (`FRUITS_PER_LEVEL = 5`).
- Paso: `stepMs = max(60, 150 × 0.92^(level − 1))` (`BASE_STEP_MS = 150`, `STEP_FACTOR = 0.92`, `MIN_STEP_MS = 60`). Con el tope de `dt` de 50 ms, un frame avanza como máximo 1 paso.
- Puntuación máxima posible: `(COLS × ROWS − 3) × 10 = 2.970`.
- Sprites: las 22 coordenadas de `sprites.js` (`banana`, `orange`, `grape`, `garlic`, `eggplant`, `strawberry`, `cherry`, `carrot`, `mushroom`, `broccoli`, `watermelon`, `pepper`, `kiwi`, `lemon`, `peach`, `peanut`, `apple`, `tomato`, `berries`, `grapes2`, `pineapple`, `melon`) copiadas a `constants.ts` como `FRUIT_SPRITES`, con los mismos `x`, `y`, `w`, `h`.
- Dibujo de fruta: cabe en un cuadro de 36×36 px centrado en su celda, conservando proporción (`scale = 36 / max(w, h)`).
- `FRUIT_BOX = 36`.

Reglas de juego:

- `state = "ready"`: la serpiente no se mueve. La primera tecla de dirección válida (`↑`, `↓`, `→` o sus WASD; `←`/`A` se ignora por ser giro de 180°) fija `dir`, pasa a `"playing"` y empieza a contar el paso.
- Cada `stepMs` la cabeza avanza una celda en `dir`. Los bordes atraviesan: `col = (col + dx + COLS) % COLS`, igual para `row`.
- Giros: una tecla de dirección se encola solo si no es la contraria ni igual a la última encolada (o a `dir` si la cola está vacía). Cada paso consume un giro de la cola. Cola máxima: 2.
- Comer: si la nueva cabeza coincide con `fruit`, el cuerpo crece (no se quita la cola), `score += 10`, `eaten += 1`, se recalcula `level` y se coloca una fruta nueva en una celda libre elegida al azar (`Math.random` dentro del motor, nunca en el render) con `kind` aleatorio entre las 22.
- Si no come, se quita la cola. La cola se quita antes de evaluar la colisión con el cuerpo, de modo que la cabeza puede entrar en la celda que la cola acaba de dejar.
- Muerte: la nueva cabeza coincide con otro segmento. `state = "gameover"`, `onLives(0)`.
- Victoria: tras comer no queda celda libre (`snake.length === COLS × ROWS`). `state = "win"`; `onLives` conserva 1.
- HUD del canvas, solo con `state` `"ready"` o `"playing"`: `Score: N` a la izquierda y `Nivel: N` al centro, en la franja superior sobre el tablero, `bold 18px monospace`, blanco, con sombra negra `strokeText` de 3 px para leerse sobre las celdas.
- Overlays de fin: `rgba(0,0,0,0.6)` sobre todo el canvas y texto blanco `bold 64px monospace` centrado: `GAME OVER` o `¡TABLERO COMPLETO!`; bajo el título, `Score: N` en `bold 24px monospace`.
- Overlay inicial (`state = "ready"`): texto blanco `bold 20px monospace` centrado en `y = 400`: `PULSA UNA FLECHA PARA EMPEZAR`.
- Tablero: damero de dos tonos verdes (`#a7d948` y `#8ecc39`, ajustables en `constants.ts`). Serpiente: rectángulos con esquinas redondeadas de 8 px, margen de 2 px por celda, cuerpo `#4a7cff`, cabeza `#2f5fe0` con dos ojos (círculos blancos de radio 5 y pupila negra de radio 2.5) orientados según `dir`.

Valores nuevos de la integración:

- `GAME_OVER_DELAY = 2` s, también para la victoria.
- El overlay `EN PAUSA` lo pone la plataforma, no el canvas.
- Fondo del canvas `#000` bajo el tablero (el tablero ocupa todo el canvas, así que no se ve).

Convenciones:

- `ctx`, la imagen y el estado de teclas se pasan por parámetro o se guardan en la closure; no hay globals.
- El motor solo se instancia dentro de `useEffect`. Ningún `Math.random` ni acceso a `window` o `document` ocurre durante el render.
- Carga de assets: el motor crea `new Image()` con `src = "/games/snake/fruits.png"` y arranca el bucle de dibujo en `onload`. Una bandera `destroyed` evita arrancar tras `destroy()`. Si la imagen falla, `console.error` y el juego no arranca.
- Entrada de teclado: `ArrowLeft`, `ArrowUp`, `ArrowRight`, `ArrowDown`, `KeyW`, `KeyA`, `KeyS`, `KeyD` (por `event.code`, así funciona con cualquier distribución). `preventDefault` en `keydown` y `keyup` de esas teclas, salvo que el evento venga de `INPUT` o `TEXTAREA`.
- Pausa = `userPaused || hidden`. `visibilitychange` activa `hidden`. Al pausar y en `blur` de la ventana se vacía `dirQueue`. Al reanudar se reinicia `lastTime` y se pone `accumulator = 0`.
- `dt` con tope de 50 ms.
- Los callbacks se emiten solo cuando el valor cambia. `restart()` reconstruye el estado inicial, vuelve a `"ready"` y emite `onScore(0)`, `onLives(1)` y `onLevel(1)`.
- Fin de partida: tras `GAME_OVER_DELAY`, `onGameOver(score)`. El overlay de fin no reinicia con ninguna tecla.
- `destroy()` cancela `requestAnimationFrame` y quita los listeners de teclado y ventana.
- Claves de `localStorage`: ninguna nueva.

## Archivos que aparecen o cambian

```
app/_data/games.ts                                (cambia: + entrada "snake")
app/_games/registry.ts                            (cambia: + snake)
app/_games/snake/constants.ts                     (nuevo: tamaños, paso, colores, FRUIT_SPRITES, ruta del asset)
app/_games/snake/utils.ts                         (nuevo: wrap, celda libre aleatoria, escala de fruta)
app/_games/snake/entities.ts                      (nuevo: serpiente, fruta y su dibujo)
app/_games/snake/engine.ts                        (nuevo: createSnakeGame, entrada, bucle, HUD, overlays)
public/games/snake/fruits.png                     (nuevo: copia de references/source-assets/snake-assets/fruits.png)
supabase/migrations/20261203160000_seed_snake.sql (nuevo)
```

`references/source-assets/snake-assets/` no se modifica ni se importa. `app/globals.css` no cambia porque `.cover-snake` ya existe. `game-player.tsx`, `game-canvas.tsx`, `juegos/[id]/page.tsx`, `app/_lib/scores.ts`, `app/salon/*` y `app/_lib/supabase/*` no cambian: el reproductor y el salón ya funcionan por registro y por filas de `games`.

## Plan de implementación

Antes del paso 1, leer en `node_modules/next/dist/docs/01-app/` la guía de Client Components y la de archivos estáticos (`public/`), porque la versión de Next difiere de la memorizada. Si algo del cliente de Supabase no está claro, `search_docs`.

1. **Catálogo y semilla.** Añadir la entrada `snake` a `GAMES` y la migración `seed_snake`, aplicada con `apply_migration`. Verificar: `/biblioteca` muestra 12 tarjetas, `/juegos/snake` renderiza con portada, `select id from games` devuelve `asteroides`, `tetris`, `arkanoid` y `snake`; el home sigue con los mismos 6 juegos.
2. **Asset.** Copiar `fruits.png` a `public/games/snake/`. Verificar: `/games/snake/fruits.png` responde 200.
3. **Constantes y utilidades.** Crear `constants.ts` (con las 22 coordenadas) y `utils.ts`. Verificar: `npm run build` sin errores de tipos y `FRUIT_SPRITES` tiene 22 claves.
4. **Entidades.** Crear `entities.ts` sin globals: serpiente (movimiento, crecimiento, colisión), fruta y su dibujo desde la imagen. Verificar: `npm run lint` y `npm run build` pasan.
5. **Motor.** Crear `engine.ts`: estado en closure, carga de imagen, entrada con cola de giros, paso con acumulador, `update`, `draw` (tablero, fruta, serpiente, HUD, overlays), bucle, pausa, `restart`, `destroy` y callbacks. Verificar: `npm run build` pasa.
6. **Registro y reproductor.** Añadir `snake` a `REAL_GAMES` (`lives: 1`, línea de controles) y revisar en el reproductor: vidas iniciales, GUARDAR PUNTUACIÓN, línea de controles, responsive a 375 px.

El último paso no es "probar todo": eso son los criterios.

## Criterios de aceptación

Base:

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] `/biblioteca` muestra una tarjeta más (12); buscar "snake" deja 1 (y `serpentina` no aparece con esa búsqueda); filtrar por ARCADE incluye SNAKE.
- [ ] `/juegos/snake` y `/juegos/snake/jugar` responden 200; los juegos simulados (incluido `serpentina`) siguen mostrando el puntaje simulado y sin GUARDAR.
- [ ] El home (`/`) muestra los mismos 6 juegos de antes.
- [ ] Al entrar a `/juegos/snake/jugar` el canvas muestra el tablero, la serpiente de 3 segmentos en el centro, una fruta y `PULSA UNA FLECHA PARA EMPEZAR`; el HUD del canvas muestra `Score: 0` y `Nivel: 1`; el HUD de React muestra 0, 1 vida y nivel 01.
- [ ] Las teclas de juego funcionan y la página no hace scroll al pulsarlas.
- [ ] PAUSA congela el juego y muestra "EN PAUSA"; REANUDAR continúa sin salto ni giros pegados.
- [ ] Cambiar de pestaña pausa el motor y volver no provoca un salto.
- [ ] Al terminar la partida el canvas muestra su overlay ~2 s y luego se abre el modal FIN DEL JUEGO con la puntuación final.
- [ ] Ninguna tecla reinicia desde el overlay de fin.
- [ ] FIN abre el modal con el puntaje actual y detiene el juego; escribir espacios en el campo de nombre funciona.
- [ ] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'snake'`, el nombre y la puntuación, y muestra "PUNTUACIÓN GUARDADA".
- [ ] Si la inserción falla, el modal muestra error y permite reintentar sin perder nombre ni puntuación; el botón no se pulsa dos veces mientras guarda.
- [ ] JUGAR DE NUEVO reinicia al estado inicial (3 segmentos, 0, 1 vida, nivel 01, `ready`); VOLVER AL VAULT navega a `/biblioteca`.
- [ ] El salón muestra una tab más, SNAKE (vacía o con podio y filas), y `/juegos/snake` muestra el leaderboard y "Partidas" y "Mejor global" reales.
- [ ] Salir con SALIR y volver no duplica el bucle: la serpiente avanza a la velocidad de una sola instancia (1 celda cada 150 ms en el nivel 1).
- [ ] La consola no muestra errores ni warnings de hidratación en `/juegos/snake/jugar`.
- [ ] A 375 px el canvas ocupa el ancho de la pantalla CRT sin scroll horizontal.
- [ ] `grep -r "references/" app`, `grep -r "av_scores" app` y `grep -r "service_role" app` no devuelven resultados.
- [ ] `get_advisors` (security) no reporta tablas sin RLS.

Propios de Snake:

- [ ] El canvas es 800×600 y la cuadrícula es de 20×15 celdas de 40 px.
- [ ] La serpiente empieza con 3 segmentos, cabeza en `(10, 7)` mirando a la derecha, y no se mueve hasta pulsar `↑`, `↓` o `→` (o `W`, `S`, `D`); pulsar `←` o `A` al inicio no la mueve.
- [ ] `← ↑ → ↓` y `W A S D` giran la serpiente; un giro de 180° se ignora; dos giros rápidos dentro del mismo paso se aplican en pasos consecutivos y no la hacen morderse.
- [ ] Hay siempre exactamente una fruta, en una celda libre, dibujada con uno de los 22 sprites escalado a 36 px sin deformarse.
- [ ] Comer una fruta suma 10 en ambos HUD, alarga la serpiente 1 segmento y coloca otra fruta.
- [ ] El nivel sube a 2 al comer la 5.ª fruta (HUD de React 02), a 3 a la 10.ª, y así sucesivamente; el paso pasa de 150 ms a 138 ms en el nivel 2 y nunca baja de 60 ms.
- [ ] Al salir por un borde la cabeza reaparece en el borde opuesto, en la misma fila o columna.
- [ ] Morderse el cuerpo termina la partida: HUD de React pasa a `—` en vidas, el canvas dibuja el tablero final con `GAME OVER` y la puntuación, y ~2 s después se abre el modal.
- [ ] Entrar en la celda que la cola acaba de dejar no cuenta como choque.
- [ ] Al llenar las 300 celdas el canvas muestra `¡TABLERO COMPLETO!` y ~2 s después se abre el modal con la puntuación (máximo 2.970).
- [ ] El HUD del canvas desaparece al terminar y el último frame del tablero queda bajo el overlay.
- [ ] La línea `← ↑ → ↓ / WASD MOVER` aparece en `/juegos/snake/jugar` y no en los juegos simulados.

## Decisiones tomadas y descartadas

- **Sí:** `snake` como entrada nueva del catálogo (posición 12, ARCADE, color `green`). Decisión del usuario. `serpentina` se queda simulado. **No:** sustituir `serpentina`; cambia el home.
- **Sí:** portada `cover-snake` ya existente, sin cambios en `globals.css`. Consecuencia: `serpentina` y `snake` comparten portada. Se acepta para no ampliar el alcance; una portada distinta va en otra spec.
- **Sí:** el registro genérico de SPEC 07 se reutiliza; no hay paso de generalización.
- **Sí:** juego nuevo, no port: la referencia solo aporta sprites. La mecánica es la del Snake clásico y los valores numéricos son decisión de esta spec.
- **Sí:** cuadrícula 20×15 con celdas de 40 px y bordes que atraviesan. Decisión del usuario. Cabe exacto en 800×600 (4:3), sin letterbox. **No:** muros mortales; **No:** cuadrícula 32×24.
- **Sí:** puntuación de 10 por fruta, nivel cada 5 frutas y velocidad `max(60, 150 × 0.92^(nivel − 1))` ms. Decisión del usuario. La fruta es aleatoria y solo estética. **No:** puntos distintos por fruta; es una mecánica nueva.
- **Sí:** una vida; `onLives(1)` al empezar y `onLives(0)` al morir. Decisión del usuario. **No:** tres vidas.
- **Sí:** flechas y WASD; arranque en `ready` hasta la primera dirección válida. Decisión del usuario. Evita morir antes de reaccionar. **No:** pausa propia con `P`/`Escape`; duplicaría la pausa de la plataforma.
- **Sí:** cola de giros de 2 y rechazo del giro de 180°. Evita morderse al pulsar dos teclas dentro del mismo paso.
- **Sí:** la cola se quita antes de evaluar la colisión con el cuerpo. Es la regla habitual del clásico y evita una muerte injusta al perseguir la propia cola.
- **Sí:** HUD del canvas (`Score`, `Nivel`) y además notificación a React. Valor por defecto. No hay vidas dibujadas en el canvas (una sola).
- **Sí:** victoria al llenar el tablero con overlay ~2 s y modal automático. **No:** quedarse congelado; el jugador no podría guardar.
- **Sí:** `fruits.png` dentro de alcance, en `public/games/snake/`, usando solo la fila mediana (pixel-art). Decisión del usuario. Es el asset que aportó. Serpiente dibujada con formas, sin sprite. `app/` nunca importa de `references/`. **No:** usar las otras dos filas; no hay coordenadas para ellas y mezclaría estilos.
- **Sí:** sin sonido. Decisión del usuario. No hay audios en la referencia.
- **Sí:** canvas 800×600 interno (4:3), escalado por CSS al 100 % de `crt-screen`.
- **Sí:** sin tope de puntuación en el motor. La máxima posible es 2.970, lejos del `CHECK` de 1.000.000 de `scores`. **No:** clamp a `MAX_SCORE`; sería código que nunca se ejecuta.
- **Sí:** `imageSmoothingEnabled` por defecto. Los sprites pixel-art se reducen ~4× y el suavizado los hace legibles.
- **Sí:** el acumulador de pasos se pone a 0 al reanudar. La serpiente nunca da dos pasos seguidos tras una pausa.
- **Sí:** valores mock `best: 1260` y `plays: "1.2K"`, como el resto del catálogo; el mock respeta el máximo real de 2.970.
- **Sí:** riesgo aceptado: cualquiera puede insertar una puntuación falsa con la llave publicable (decisión de SPEC 06). `CHECK` limita rango y largo; el anti-trampa va en una spec con auth o validación en servidor.

## Riesgos identificados

| Riesgo                                                                                  | Mitigación                                                                                                          |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| StrictMode ejecuta el efecto dos veces y deja dos bucles o listeners                    | `destroy` cancela rAF, quita listeners y cancela el arranque si la imagen no ha cargado; criterio de no duplicación |
| Hydration mismatch por `Math.random` o `window` en render                               | El motor solo corre en `useEffect`; el render devuelve solo el `<canvas>`                                           |
| `destroy()` llega antes de que cargue la imagen y el `onload` arranca un bucle huérfano | El `onload` comprueba la bandera `destroyed` antes de arrancar                                                      |
| `fruits.png` (3790×442) es pesado para tres filas que no se usan                        | Aceptado: es el asset aportado; recortar la fila mediana a un PNG propio va en una spec posterior                   |
| El spritesheet falla al cargar y el canvas queda sin dibujar                            | `console.error`; la ruta `/games/snake/fruits.png` se verifica en el Paso 2                                         |
| Flechas o `Espacio` desplazan la página o activan el botón enfocado                     | `preventDefault` en `keydown` y `keyup` de las teclas de juego; si persiste con botones, desenfocar tras el clic    |
| Dos pulsaciones rápidas provocan un giro de 180° contra el propio cuerpo                | Cola de giros de 2 y comparación contra el último giro encolado, no solo contra `dir`                               |
| Giros pegados al pausar o cambiar de pestaña                                            | Vaciar `dirQueue` al pausar y en `blur`                                                                             |
| Salto de `dt` al reanudar y dos pasos seguidos                                          | Reiniciar `lastTime`, `accumulator = 0` y `dt` con tope de 50 ms                                                    |
| Colocar la fruta con el tablero casi lleno es lento o no termina                        | Elegir al azar entre la lista de celdas libres (no reintentos); si la lista está vacía, es victoria                 |
| `serpentina` y `snake` comparten portada y se confunden en la biblioteca                | Aceptado y documentado; el título y la descripción los distinguen                                                   |
| Sin controles táctiles el juego no se puede jugar en móvil                              | Declarado fuera de alcance; el canvas escala y se ve, pero no responde al toque                                     |
| Puntuación falsa con la llave publicable                                                | Aceptado; `CHECK` limita rango y largo; anti-trampa en spec con auth                                                |

## Lo que **no** está en esta spec

- Controles táctiles y gamepad.
- Sonido y música.
- Mecánicas nuevas (power-ups, obstáculos, frutas con valores distintos, tres vidas, dos jugadores).
- Pausa propia con `P`/`Escape`.
- Récord local.
- Portada propia para `snake` y sustituir `serpentina` u otros juegos simulados.
- Autenticación, anti-trampa, rate limit y moderación.
- Tipos `Database` generados y tests automatizados.

Cada uno, si llega, va en su propia spec.
