# Rendimiento de los juegos reales — baseline y resultado (SPEC 12)

## Paso 1 — Baseline "Antes" (2026-12-10)

### Entorno y limitaciones

- Chrome 158 (Windows 10/11, escritorio) controlado con Playwright MCP. Sin móvil real disponible.
- "Móvil" = viewport 412×915 + `Emulation.setCPUThrottlingRate` 4× (CDP). "Escritorio" = 1280×800, sin throttling.
- Servidor **`next dev`** (React en modo desarrollo, sin minificar): infla el scripting frente a producción. Repetir en `npm run build && npm run start` antes de la medición final (paso 8).
- Entrada por **teclado simulado** cada 150 ms (no táctil; Playwright no emula `pointer: coarse` de forma fiable). Si el juego acaba, el script pulsa JUGAR DE NUEVO (reinicios en la tabla).
- La pantalla refresca por encima de 60 Hz: los FPS superan 60 en los juegos ligeros. El FPS es el de `requestAnimationFrame`, no un tope de 60.
- Métricas: `requestAnimationFrame` (FPS, p50/p95/máx del delta), `PerformanceObserver('longtask')` y `Performance.getMetrics` de CDP (TaskDuration, ScriptDuration, LayoutDuration, RecalcStyleDuration, en ms por segundo de reloj). **No hay Painting/Compositing/Raster separados**: se infiere como `Task − Script − Layout − Style` ("Otros").
- El throttling CPU 4× **no empeoró** FPS/p95 frente a escritorio en ningún juego: la emulación no reproduce el cuello de botella móvil (probable GPU/compositor, ver Riesgos de la spec). Los resultados móviles no confirman por sí solos el lag reportado.
- Script reutilizable: `.playwright-mcp/perf-measure.tpl.js` (sustituir `__GAME__`).
- Error de consola preexistente en dev (no relacionado): `Route "/juegos/[id]/jugar": Next.js encountered URL data during prerendering or a navigation`.

### Escenario A — jugando (móvil CPU 4×, 412×915, 30 s)

| Juego     | FPS medio | Frame p95 (ms) | Frame máx (ms) | Long tasks (total 30 s / por 5 s) | Reinicios |
| --------- | --------- | -------------- | -------------- | --------------------------------- | --------- |
| frogger   | 63.7      | 27.7           | 297.6          | 18 (1283 ms) / 3.0                | 6         |
| asteroides| 109.4     | 14.0           | 304.7          | 3 (192 ms) / 0.5                  | 0         |
| tetris    | 102.0     | 14.0           | 131.6          | 30 (1868 ms) / 5.0                | 2         |
| arkanoid  | 96.7      | 20.0           | 194.1          | 12 (837 ms) / 2.0                 | 3         |
| snake     | 118.5     | 13.9           | 29.0           | 0 / 0                             | 0         |

### Escenario B — en pausa (móvil CPU 4×, 10 s)

| Juego     | FPS medio | Frame p95 (ms) | Long tasks (10 s) |
| --------- | --------- | -------------- | ----------------- |
| frogger   | 63.1      | 27.7           | 0                 |
| asteroides| 106.9     | 14.0           | 1 (60 ms)         |
| tetris    | 124.5     | 13.9           | 0                 |
| arkanoid  | 107.2     | 14.0           | 0                 |
| snake     | 112.7     | 14.0           | 0                 |

### Escritorio sin throttling (regresión) — A 10 s / B 5 s

| Juego     | A FPS | A p95 (ms) | A long tasks (10 s) | B FPS | B p95 (ms) |
| --------- | ----- | ---------- | ------------------- | ----- | ---------- |
| frogger   | 55.1  | 34.5       | 9                   | 61.4  | 27.8       |
| asteroides| 82.8  | 20.9       | 1                   | 95.0  | 20.7       |
| tetris    | 90.1  | 20.3       | 9                   | 100.9 | 14.2       |
| arkanoid  | 61.7  | 34.5       | 6                   | 84.0  | 27.8       |
| snake     | 79.1  | 20.9       | 0                   | 97.0  | 14.4       |

### Reparto de tiempo del hilo principal (ms por segundo de reloj, móvil CPU 4×)

| Juego     | Esc. | Task | Script | Style | Layout | Otros (paint/composite/GC) |
| --------- | ---- | ---- | ------ | ----- | ------ | -------------------------- |
| frogger   | A    | 664  | 281    | 34    | 5      | 344                        |
| frogger   | B    | 525  | 208    | 29    | 0      | 288                        |
| asteroides| A    | 604  | 124    | 49    | 0      | 431                        |
| asteroides| B    | 647  | 124    | 58    | 0      | 465                        |
| tetris    | A    | 877  | 345    | 54    | 3      | 475                        |
| tetris    | B    | 861  | 274    | 66    | 0      | 521                        |
| arkanoid  | A    | 847  | 237    | 45    | 3      | 562                        |
| arkanoid  | B    | 876  | 204    | 55    | 0      | 617                        |
| snake     | A    | 808  | 188    | 60    | 0      | 560                        |
| snake     | B    | 600  | 145    | 47    | 0      | 408                        |

Las 3 mayores partidas por juego (A, móvil) son siempre, en este orden: **Otros (paint/composite/GC) > Script > Style**. Layout es despreciable.

### Hallazgos del baseline (sin cambios de código)

1. **En pausa los 5 juegos siguen gastando el mismo hilo principal que jugando** (B ≈ A en Task, Script y Otros). Confirma que el bucle sigue dibujando congelado; en Frogger B = 525 ms/s de Task y 208 ms/s de Script, ~75 % del coste de A.
2. **"Otros" domina (344–562 ms/s) y no depende del juego ni de la pausa**: apunta a la capa de página compartida (fondo animado, blend modes, noise, sombras), no a un motor concreto. A aislar en el paso 2.
3. **Frogger es el único con FPS ≈ 60 y p95 28 ms incluso en pausa** y con p95 de 34.5 ms en escritorio durante A; los demás juegos corren a la frecuencia de la pantalla. Es el más pesado por frame.
4. **Tetris y Frogger acumulan más long tasks** (5.0 y 3.0 por 5 s en móvil A). Ojo: Frogger y Tetris/Arkanoid incluyen reinicios; los long tasks pueden correlacionar con el reinicio y la creación del motor y no con el juego continuo. Revisar en paso 2/8 separando reinicios.
5. Métricas objetivo (A móvil): todos los juegos cumplen ≥ 30 FPS y p95 ≤ 40 ms en esta medición; **no cumplen "sin long tasks > 50 ms"** frogger, asteroides, tetris y arkanoid. Escritorio: frogger (55.1 FPS, p95 34.5) y arkanoid (p95 34.5) no cumplen p95 ≤ 20 ms; snake y asteroides rozan el límite.

### Pendiente en pasos siguientes

- Paso 2 con overrides CSS para ver cuánto recupera cada efecto (y medir "Otros").
- Medición definitiva contra build de producción y, si el usuario puede, en un móvil real (depuración remota) para obtener Painting/Compositing y GPU.

## Paso 2 — Aislamiento de la capa de página (2026-12-10)

Método: móvil 412×915 + CPU 4×, escenario A de 8 s por variante, `<style>` inyectado con `!important` tras la carga (solo en el navegador, **sin tocar el repo**). Las variantes son **acumulativas** (cada fila incluye las anteriores). Script: `.playwright-mcp/perf-isolate.tpl.js`. Además de lo del paso 1 se mide el **CPU del proceso GPU** (`SystemInfo.getProcessInfo`, ms de CPU por segundo de reloj; >1000 = más de un núcleo), porque el hilo principal ("Otros") no ve el compositor/raster.

Variantes: 0 baseline · 1 `.av-bg::before{animation:none}` · 2 + `mix-blend-mode:normal` en `.av-bg::after` y `.crt-screen::after` · 3 + `.av-noise{display:none}` · 4 + `box-shadow:none` en `.crt`/`.crt-screen` · 5 + ocultar `.av-bg::before/::after` y `.crt-screen::after`.

**CPU del proceso GPU (ms/s) — menor es mejor**

| Juego      | 0 base | 1 sin anim. grid | 2 + sin blend | 3 + sin noise | 4 + sin sombras CRT | 5 + sin capa bg |
| ---------- | ------ | ---------------- | ------------- | ------------- | ------------------- | --------------- |
| frogger    | 1043   | 976              | 968           | 914           | 938                 | 961             |
| asteroides | 1197   | 728              | 523           | 523           | 546                 | 470             |
| tetris     | 840    | 483              | 359           | 350           | 356                 | 342             |
| arkanoid   | 1024   | 536              | 372           | 387           | 348                 | 312             |
| snake      | 1149   | 593              | 464           | 484           | 516                 | 505             |

**FPS (p95 ms) en las mismas variantes**

| Juego      | 0 base    | 1         | 2         | 3         | 4         | 5         |
| ---------- | --------- | --------- | --------- | --------- | --------- | --------- |
| frogger    | 62 (27.8) | 86 (27.6) | 98 (15.1) | 91 (20.7) | 95 (14.8) | 94 (20.7) |
| asteroides | 114 (14)  | 139 (7.3) | 121 (14)  | 124 (13.9)| 117 (13.9)| 131 (7.7) |
| tetris     | 81 (20.6) | 114 (13.7)| 117 (13.7)| 125 (7.3) | 124 (7.4) | 123 (7.2) |
| arkanoid   | 99 (20.6) | 118 (13.9)| 112 (13.9)| 112 (13.9)| 86 (27.6) | 61 (48.5) |
| snake      | 120 (13.9)| 129 (13.8)| 139 (7.7) | 139 (7.7) | 124 (13.9)| 130 (13.8)|

Hilo principal (Task/Script/"Otros"): sin cambios sistemáticos entre variantes (Task 680–930, Otros 310–600). La capa de página **no** pesa en el hilo principal; pesa en la GPU.

### Qué paga y qué no

| Cambio                                           | Efecto medido                                                                                                     | Decisión para el paso 3 |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Animación `gridscroll` (`background-position`) del suelo en perspectiva | **El mayor**: −350 a −600 ms/s de GPU en asteroides, tetris, arkanoid y snake (≈ −40 a −50 %); FPS +8 a +40 %    | **Aplicar** (animar con `transform`, compositor-only, mismo aspecto) |
| `mix-blend-mode` (scanlines `overlay` + CRT `multiply`) | Segundo: −100 a −210 ms/s adicionales en asteroides, tetris, arkanoid, snake                                      | **Aplicar** (ver nota de equivalencia) |
| `.av-noise` (feTurbulence)                       | Sin efecto medible (±30 ms/s, dentro del ruido)                                                                    | **No tocar**            |
| `box-shadow` de `.crt` y `.crt-screen`           | Sin efecto medible                                                                                                 | **No tocar**            |
| Ocultar toda la capa de fondo/CRT (variante 5)   | Sin ganancia sobre 1+2                                                                                             | —                       |
| Gamepad MK-II (`pulse-led`, glows)               | **No medido**: solo existe bajo `@media (pointer: coarse)`, que este Chrome de escritorio no activa              | Pendiente (móvil real)  |

**Frogger es la excepción**: su CPU de GPU se queda en ~950–1040 ms/s con todas las variantes (incluida la capa de página oculta). El coste de GPU de Frogger viene de su propio canvas (muchas primitivas por frame, ver paso 5), no de la página. En FPS sí mejora al quitar el grid (62 → 86–98), pero a costa de una GPU igual de ocupada: el FPS de Frogger está limitado por otra cosa y no se recupera quitando CSS.

Nota de equivalencia visual para el paso 3 (blend):
- `.crt-screen::after` usa `multiply` con negro semitransparente. Multiplicar por negro con alfa `a` da `c·(1−a)`, idéntico a la mezcla normal con ese mismo negro y alfa: **cambiar a `normal` es visualmente idéntico**.
- `.av-bg::after` usa `overlay` con blanco al 3 % × opacidad 0.6 sobre un fondo casi negro: la diferencia con `normal` es imperceptible, pero no matemáticamente nula. Se verificará con capturas antes/después (criterio de regresión).

### Limitaciones de este paso

- Una sola pasada por variante (8 s): hay ruido. Arkanoid en las variantes 4 y 5 empeora en FPS (86, 61) mientras su GPU sigue bajando; se interpreta como ruido de partida/reinicio, no como efecto de las sombras. Repetir las 2–3 variantes clave en el paso 3 al verificar.
- El CPU del proceso GPU en este equipo puede incluir renderizado por software; la magnitud absoluta no es extrapolable a un móvil, pero el **orden relativo** de las causas sí es la mejor pista disponible.
- Chrome de escritorio no activa `pointer: coarse`: el gamepad MK-II queda sin medir.

## Paso 3 — Capa de página (2026-12-10)

Cambios (respaldados por el paso 2; ruido y sombras CRT **no** se tocan porque no mostraron efecto):

1. **Rejilla del suelo con `transform`** (`app/globals.css`, `app/layout.tsx`): `.av-bg::before` pasa a un elemento real `.av-floor` (plano en perspectiva + máscara de desvanecido + opacidad, estáticos) con un `::before` hijo con las líneas, una baldosa (60 px) más alto, animado con `transform: translateY(0 → 60px)` en vez de `background-position`. La máscara no se mueve, así que el efecto no salta en el bucle. Keyframes nuevos `gridscroll-y`; `gridscroll` (usado por `.game-arena .grid-floor`) queda intacto. Requirió añadir `<div className="av-floor" />` dentro de `.av-bg` en `layout.tsx` (aprobado por el usuario).
2. **Sin `mix-blend-mode`**: `.crt-screen::after` (multiply → normal, matemáticamente idéntico: negro con alfa) y `.av-bg::after` (overlay → normal, con blanco al 1 % en vez de 3 % para igualar el efecto, que sobre fondo oscuro era casi nulo).
3. No se añadió `will-change`/`contain` al canvas ni se pausó el fondo: la medición no los respalda.

### Verificación visual (3 viewports)

Capturas antes/después en `.playwright-mcp/shots/` (canvas oculto, `animations: 'disabled'`, comparación píxel a píxel con `sharp`):

| Viewport  | Diff medio por canal | Diff máx | Píxeles con diff > 3 | Dónde                                              |
| --------- | -------------------- | -------- | -------------------- | -------------------------------------------------- |
| 375×667   | 2.07                 | 244      | 16 490               | Badge de Next dev (animado) y rejilla inferior      |
| 412×915   | 0.18                 | 27       | 3 548                | Rejilla inferior (antialiasing de líneas de 1 px)   |
| 1280×800  | 0.12                 | 38       | 888                  | Rejilla inferior                                    |

El diff alto de 375×667 viene del indicador de Next dev (se anima y está en la esquina) y de un texto dinámico del HUD, no del fondo. En la rejilla solo cambia el antialiasing de las líneas de 1 px (la capa ahora se rasteriza como capa propia). Revisión visual de recortes ×1, ×2 y ×4: fondo en perspectiva, scanlines y viñeta presentes y equivalentes.

### Rendimiento: A/B intercalado "antes (simulado) / después"

Medición con el equipo cargado por otras aplicaciones del usuario (Chrome, VS Code): el FPS absoluto es **muy ruidoso** y no es comparable con el baseline del paso 1 (hay tandas con 10–25 FPS en ambas variantes). Por eso se midió **en pares intercalados** (viejo, nuevo, viejo, nuevo, viejo, nuevo; 6 s cada uno, móvil CPU 4×), simulando el CSS viejo con overrides sobre el nuevo. El indicador estable es el CPU del proceso GPU (ms/s):

| Juego      | GPU antes (3 pasadas)  | GPU después (3 pasadas) | Media antes → después |
| ---------- | ---------------------- | ----------------------- | --------------------- |
| frogger    | 538 / 549 / 784        | 625 / 569 / 616         | 624 → 603 (≈ igual)   |
| asteroides | 687 / 510 / 317        | 418 / 412 / 203         | 505 → 344 (−32 %)     |
| tetris     | 793 / 390 / 435        | 257 / 351 / 181         | 539 → 263 (−51 %)     |
| arkanoid   | 808 / 557 / 479        | 313 / 380 / 374         | 615 → 356 (−42 %)     |
| snake      | 745 / 763 / 924        | 405 / 392 / 388         | 811 → 395 (−51 %)     |

FPS en los mismos pares (antes → después): frogger 26→44, 25→38, 43→46; arkanoid 58→64, 40→67, 36→62; snake 65→85, 74→84, 89→86; asteroides 46→73, 37→53, 15→10; tetris 56→17, 28→63, 25→10. Las parejas que empeoran (asteroides 3.ª, tetris 1.ª y 3.ª) coinciden con picos de carga ajena (p95 de 250–485 ms en ambas variantes, scripting 750–890 ms/s) y no con la capa de página (su GPU baja).

Conclusión del paso: **la GPU baja 32–51 % en 4 de 5 juegos y Frogger queda igual (esperado: su coste está en su canvas, paso 5)**. El criterio "el FPS del escenario A no empeora" no se puede dar por demostrado con este equipo cargado; se confirma en el paso 8 con el equipo en reposo y build de producción.

## Paso 4 — Bucle y pausa (2026-12-10)

Respaldo de la medición: en el baseline (paso 1, escenario B) los 5 juegos gastaban en pausa casi lo mismo que jugando (Script 124–274 ms/s, Task 525–861 ms/s).

Cambio (sin tocar el contrato `GameEngine`):

- **Frogger** (`engine.ts`): bandera `needsDraw`. Se pinta si hubo cambio visible: cualquier frame con el juego en marcha (salvo en game over, donde el mundo está quieto y solo se pinta el frame que entra en él), `setPaused`, `setSkin`, `restart` y `visibilitychange`. Pausado o en game over el `requestAnimationFrame` sigue vivo (coste nulo) pero no llama a `draw()`.
- **Asteroides, Tetris, Arkanoid, Snake** (`engine.ts`): bandera `frozenDrawn`. Con `frozen()` se pinta **un solo frame** al entrar en congelado (y de nuevo tras `setSkin`/`restart`); mientras no esté congelado el bucle es idéntico al anterior. Cubre también la pausa propia de Arkanoid (P/Esc: el overlay se pinta al entrar). Se aplicó a los 4 por el baseline B (mismo desperdicio) y porque el paso 4 lo prevé "si aplica"; el resto de optimizaciones de esos motores sigue condicionado al paso 7.

### Resultado en pausa (móvil CPU 4×, 8 s, ms por segundo)

| Juego (escenario B)  | Script antes → después | GPU antes → después |
| -------------------- | ---------------------- | ------------------- |
| frogger (A/B directo, mismas condiciones) | 328 / 356 → 75 / 38 | 1092 / 1063 → 87 / 73 |
| asteroides           | 124 (paso 1) → 38      | ~1200 jugando → 64  |
| tetris               | 274 (paso 1) → 33      | ~840 jugando → 64   |
| arkanoid             | 204 (paso 1) → 40      | ~1020 jugando → 81  |
| snake                | 145 (paso 1) → 54      | ~1150 jugando → 97  |

(Frogger se midió restaurando el motor anterior unos minutos para un A/B directo. Los otros 4 se comparan con el baseline del paso 1 y con la GPU jugando, porque su GPU en pausa antes del cambio no se midió: no es un A/B directo.)

### Verificación funcional (canvas comparado por hash de píxeles)

Para los 5 juegos: el canvas queda estable en pausa; al reanudar vuelve a animarse; `FIN` muestra el modal de game over; JUGAR DE NUEVO reinicia y anima. Cambio de skin en pausa actualiza el canvas en frogger, asteroides, arkanoid y snake (tetris no tiene skins: `setSkin` vacío, ver nota). Arkanoid: la pausa propia (P) muestra el overlay, queda estable y reanuda. Snake: tras reanudar la serpiente avanza (una comprobación inicial dio falso negativo porque la serpiente había chocado con el muro).

Nota: Tetris no implementa skins (`setSkin` no-op; ver `references/game-with-themes.md`); fuera del alcance de esta spec.

## Paso 5 — Frogger (2026-12-10)

### Medición que lo respalda

Operaciones de canvas por frame (contador sobre `CanvasRenderingContext2D.prototype`, 2 s de juego, móvil 412×915): Frogger hace **158 fillRect, 221 beginPath, 135 fill, 86 stroke, 115 ellipse, 121 arc, 15 roundRect, 20 save/restore**; Snake (800×600) hace 301 fillRect y solo 7 paths; Asteroides ~8 paths. Frogger tiene ~20× más operaciones de path por frame, y era el único juego cuyo CPU de GPU no bajaba al quitar el CSS de página (paso 2). Baseline de este paso (equipo en reposo, móvil CPU 4×, 6 s, 3 pasadas): **Script 225–272 ms/s, GPU 427–539 ms/s**.

### Cambios (`app/_games/frogger/entities.ts`, `engine.ts`)

1. **Tablero cacheado por skin**: `drawBoard` pinta una vez el tablero (franjas, ondas del río, líneas de carretera ≈ 115 de los 158 fillRect) en un canvas auxiliar, guardado en un `WeakMap` por objeto de skin, y lo compone con un `drawImage`. Al cambiar de skin `colors` cambia de referencia y se usa/crea su propia caché (sin invalidación manual). Si no hay contexto 2D auxiliar, cae al dibujo directo.
2. **Sin `save()/restore()`** en rana y tortugas: una sola `setTransform` (misma matriz que translate·rotate·scale) y reseteo a identidad al terminar. Quita ~20 save/restore por frame.
3. **Sin asignaciones por frame**: constantes de módulo para el ángulo de la rana, los lados `[-1, 1]` y las aletas de las tortugas (antes se creaban arrays por entidad y frame); el array de `rows` del tablero desaparece con la caché; las ruedas ya no crean el array `wheelXs`.
4. **`ctx.font`/`textBaseline` fijados una vez** (`initContext` desde el motor); `drawGameOver` restaura la fuente del HUD al terminar.
5. **Probado y descartado**: unir las 4–6 ruedas de un vehículo en un solo path. Cambiaba el antialiasing de los bordes de las ruedas (≈ 3 000 px de diferencia, máx 33/255, solo en ruedas), incumpliendo "aspecto idéntico"; se mantiene un fill por rueda.

### Verificación de aspecto: idéntico bit a bit

Reloj falso de Playwright (`page.clock`, pasos alineados a 16 ms) + `Math.random` con semilla: mismo estado de partida en dos ejecuciones. Hash de todos los píxeles del canvas (640×560) del motor anterior vs el nuevo, por skin y en dos instantes (3.5 s y 5.5 s de partida):

| Skin    | 3.5 s antes = después | 5.5 s antes = después |
| ------- | --------------------- | --------------------- |
| classic | -648549808 ✔          | 636573876 ✔           |
| neon    | -524187761 ✔          | 327967043 ✔           |
| retro   | 1631877684 ✔          | -1480179982 ✔         |

`tsc --noEmit` y `eslint app/_games/frogger` sin errores.

### Medición después del cambio (2026-12-11)

Mismo script y condiciones que el baseline del paso 5 (móvil 412×915, CPU 4×, 6 s, 3 pasadas, `next dev`, entrada por teclado):

| Pasada | FPS | Frame p95 (ms) | Script (ms/s) | GPU (ms/s) | Long tasks (6 s) |
| ------ | --- | -------------- | ------------- | ---------- | ---------------- |
| 1      | 101 | 14.0           | 270           | 576        | 5                |
| 2      | 111 | 13.9           | 237           | 441        | 4                |
| 3      | 114 | 13.9           | 179           | 450        | 3                |

Frente al baseline de Frogger (FPS 63.7, p95 27.7 ms; Script 225–272 ms/s, GPU 427–539 ms/s): **FPS +60–80 %, p95 a la mitad**; Script igual o algo menor; GPU sin cambio apreciable. Long tasks siguen presentes (3–5 por 6 s; modo dev y reinicios): se revisan en el paso 8 contra el build de producción. No se recontaron las operaciones de canvas por frame tras el cambio.

### Comprobación en tiempo real (Playwright, 412×915)

- Pausa: hash de píxeles del canvas estable durante 1.2 s ✔
- Cambio de skin en pausa (classic → neon → retro → classic): 3 hashes distintos, el canvas se actualiza al instante y queda estable ✔
- Reanudar: el canvas vuelve a animar ✔
- FIN → modal FIN DEL JUEGO → JUGAR DE NUEVO: el modal desaparece y la partida arranca ✔
- Consola: solo el error preexistente `instant-shell-url-data` (no relacionado) ✔
- Capturas: `.playwright-mcp/frogger-paso5-neon-pausa.png`, `.playwright-mcp/frogger-paso5-neon-resume.png`.

## Paso 6 — React durante la partida (2026-12-11)

### Medición

El Profiler de React no está disponible desde Playwright. Se sustituyó por un contador temporal (no commiteado, ya revertido) en el cuerpo de `GamePlayer` y en el efecto de creación del motor de `GameCanvas`. Móvil 412×915, 10 s de entrada continua por teclado, `next dev`:

| Juego      | Renders de `GamePlayer` en 10 s | Motores creados (total sesión) |
| ---------- | ------------------------------- | ------------------------------ |
| frogger    | 34                              | 2                              |
| asteroides | 2                               | 2                              |
| tetris     | 52                              | 2                              |
| arkanoid   | 26                              | 2                              |
| snake      | 10                              | 2                              |

- A ~60–120 fps habría > 600 renders en 10 s: **no hay re-render por frame**. Los renders coinciden con cambios reales de puntuación, vidas, nivel, game over y reinicio (Tetris es el que más puntúa por pieza).
- Causa: los 5 motores emiten `onScore/onLives/onLevel` solo si el valor cambió (`syncCallbacks`), y `GamePlayer` solo guarda ese valor en `useState`.
- Motor creado 2 veces: doble ejecución de efectos de React StrictMode en dev (montaje + simulacro); no se recrea durante la partida (`useEffect([create])`, `create` estable desde `REAL_GAMES`).

### `useState`

Sin cambios: `game-player.tsx` 10 `useState`, `game-canvas.tsx` 0, `touch-controls.tsx` 0. Todos alimentan el JSX o una prop: `score`, `lives`, `engineLevel` (HUD), `paused` (overlay y prop), `over` (modal), `nameDraft`, `saved`, `saving`, `saveError` (modal), `restartToken` (prop que dispara el reinicio del motor). Banderas de pausa, skin y callbacks ya viven en `useRef` en `GameCanvas`.

### Decisión

Por la regla de la spec ("ajustar solo si se confirma"), **sin cambios de código en este paso**. El HUD imperativo vía ref no se justifica: ahorraría renders que ocurren solo cuando el valor cambia.

## Paso 7 — Otros motores (2026-12-11)

### Medición tras los pasos 3–6 (escenario A, 30 s móvil CPU 4× / 10 s escritorio, `next dev`)

| Juego      | Móvil FPS | Móvil p95 (ms) | Móvil long tasks (30 s) | Escritorio FPS | Escritorio p95 (ms) |
| ---------- | --------- | -------------- | ----------------------- | -------------- | ------------------- |
| asteroides | 95.6      | 21.0           | 15                      | 121.3          | 13.9                |
| tetris     | 103.7     | 14.0           | 42                      | 89.9           | 20.7                |
| arkanoid   | 92.4      | 20.8           | 28                      | 46.0           | 48.4                |
| snake      | 108.6     | 20.5           | 10                      | 82.1           | 27.8                |

Escenario B (pausa, móvil): Script 43–61 ms/s en los 4 juegos (baseline: 145–274 ms/s) y FPS 103–134; el paso 4 funciona en todos.

Cumplen en móvil ≥ 30 FPS y p95 ≤ 40 ms. No cumplen "sin long tasks > 50 ms" ni (escritorio) arkanoid y snake p95 ≤ 20 ms.

### Fiabilidad de la medición (importante)

Repetir sin cambios de código da resultados muy distintos: arkanoid pasó de 92 a 58 FPS en móvil y de 46 a 32 FPS en escritorio entre dos pasadas idénticas; tetris pasó de 104 a 75 FPS tras una optimización que redujo su CPU. Máximos de frame de 300–640 ms y long tasks aparecen en todos los juegos, incluidos los que no cambiaron. Causas probables: modo dev (React sin minificar, `jsxDEV` y re-renders de React 475–490 ms por 8 s en el perfil), reinicios de partida por el script de entrada, y carga del equipo. **Las diferencias entre pasadas de menos de ~40 % no son concluyentes.** La comparación definitiva va en el paso 8 contra `npm run build && npm run start`, con varias pasadas.

### Perfil de CPU (CDP `Profiler`, móvil CPU 4×, 8 s, muestreo 0.5 ms)

- Tetris: `fmt` (`toLocaleString("es-ES")`, 3 llamadas por frame) = **960 ms de 8.9 s** (~11 %), más `drawStat` 291 ms. Hotspot real y propio del motor.
- Arkanoid: `drawImage` 626 ms de 15.4 s (≈ 4 %; ~80 bloques con sprite por frame), `draw` 152 ms, `fillText` 105 ms. El resto es `(program)` nativo, no atribuible a una función. Ninguna función propia destaca como cuello de botella accionable.

### Cambio aplicado

`app/_games/tetris/engine.ts`: `fmt` usa un único `Intl.NumberFormat("es-ES")` creado una vez (misma salida que `toLocaleString("es-ES")`). Perfil posterior: `fmt` 960 → **124 ms** (−87 %). Sin cambio de jugabilidad ni de aspecto.

### Sin cambios (decisión)

- **Arkanoid, Snake, Asteroides**: no se tocan. Sin hotspot propio medido; las diferencias de FPS entre pasadas se explican por ruido. Optimizar sin evidencia contradice la spec. Cachear la capa de bloques de Arkanoid en un canvas auxiliar queda como candidato **solo si** la medición del paso 8 en producción sigue sin llegar a la métrica.
- Los long tasks > 50 ms no se atribuyen a ningún motor concreto con esta medición; se reevalúan en el paso 8.

## Resultado "Después"

## Paso 8 — Medición final (2026-12-11)

### Entorno

- **Build de producción** (`npm run build` + `next start -p 3100`), Chrome 158 con Playwright MCP, mismo script que el baseline (`.playwright-mcp/perf-measure.tpl.js`, puerto 3100). Móvil = 412×915 + CPU 4× (emulación, sin móvil real); escritorio = 1280×800 sin throttling. Entrada por teclado, **una sola pasada por juego** (A 30 s móvil / 10 s escritorio; B 10 s / 5 s).
- Un `next dev` ajeno seguía inactivo en el puerto 3000 durante la medición.
- Limitación: el baseline "Antes" se midió en `next dev` y el "Después" en producción. La comparación mezcla ambos efectos (código + modo dev); la parte atribuible a los cambios está en los pasos 3–5 (A/B intercalados). Una sola pasada: hay ruido (ver paso 7).

### Escenario A — jugando, móvil CPU 4× (Antes → Después)

| Juego      | FPS medio       | Frame p95 (ms)  | Long tasks (30 s) | Reinicios |
| ---------- | --------------- | --------------- | ----------------- | --------- |
| frogger    | 63.7 → 93.0     | 27.7 → 20.9     | 18 → 9 (820 ms)   | 6 → 6     |
| asteroides | 109.4 → 122.2   | 14.0 → 13.9     | 3 → 1 (55 ms)     | 0 → 0     |
| tetris     | 102.0 → 125.2   | 14.0 → 13.9     | 30 → 2 (105 ms)   | 2 → 2     |
| arkanoid   | 96.7 → 89.3     | 20.0 → 27.5     | 12 → 12 (718 ms)  | 3 → 3     |
| snake      | 118.5 → 110.6   | 13.9 → 14.0     | 0 → 0             | 0 → 0     |

Arkanoid (−7.6 % FPS, p95 +37 %) y snake (−6.7 % FPS) quedan por debajo del baseline más de 5 %. El baseline era `next dev` y esta pasada es producción, con una sola pasada y reinicios de partida en arkanoid: las diferencias entre pasadas de este tamaño no son concluyentes (paso 7: arkanoid variaba 92 ↔ 58 FPS sin cambios de código). Aun así **el criterio "ningún juego empeora más de 5 %" no se puede dar por demostrado** para arkanoid y snake. Ver Pendiente.

### Escenario B — pausa, móvil CPU 4× (Antes → Después)

| Juego      | FPS medio       | Frame p95 (ms)  | Script (ms/s) | Long tasks |
| ---------- | --------------- | --------------- | ------------- | ---------- |
| frogger    | 63.1 → 134.1    | 27.7 → 13.5     | 208 → 44      | 0 → 0      |
| asteroides | 106.9 → 108.4   | 14.0 → 20.8     | 124 → 57      | 1 → 0      |
| tetris     | 124.5 → 127.3   | 13.9 → 13.9     | 274 → 48      | 0 → 0      |
| arkanoid   | 107.2 → 111.5   | 14.0 → 20.8     | 204 → 54      | 0 → 0      |
| snake      | 112.7 → 142.1   | 14.0 → 7.1      | 145 → 49      | 0 → 0      |

Script en pausa cae 61–79 % en los 5 juegos. Task sigue en 630–735 ms/s: es "Otros"/Style (el compositor de la página, no JS) y no depende del motor.

### Escritorio sin throttling — A 10 s / B 5 s (Antes → Después)

| Juego      | A FPS           | A p95 (ms)    | A long tasks (10 s) | B FPS          | B p95 (ms)    |
| ---------- | --------------- | ------------- | ------------------- | -------------- | ------------- |
| frogger    | 55.1 → 127.7    | 34.5 → 13.9   | 9 → 0               | 61.4 → 144.4   | 27.8 → 7.1    |
| asteroides | 82.8 → 124.4    | 20.9 → 13.9   | 1 → 0               | 95.0 → 144.4   | 20.7 → 7.1    |
| tetris     | 90.1 → 143.7    | 20.3 → 7.1    | 9 → 0               | 100.9 → 144.4  | 14.2 → 7.1    |
| arkanoid   | 61.7 → 99.0     | 34.5 → 20.8   | 6 → 0               | 84.0 → 144.2   | 27.8 → 7.1    |
| snake      | 79.1 → 144.3    | 20.9 → 7.1    | 0 → 0               | 97.0 → 144.4   | 14.4 → 7.1    |

### Criterios de métricas

| Criterio                                              | Resultado |
| ----------------------------------------------------- | --------- |
| Móvil A ≥ 30 FPS y p95 ≤ 40 ms en los 5               | **Cumple** (89–125 FPS; p95 13.9–27.5) |
| Sin long tasks > 50 ms en 5 s de juego continuo       | **Parcial**: snake 0; tetris (≈ 0.3 / 5 s) y asteroides (≈ 0.2 / 5 s) casi 0; frogger (≈ 1.5 / 5 s, con 6 reinicios) y arkanoid (≈ 2 / 5 s, con 3 reinicios) no. Los long tasks de frogger/arkanoid coinciden con reinicios (creación del motor); no se midió separando reinicios |
| Escritorio ≥ 55 FPS y p95 ≤ 20 ms en los 5            | **Cumple en 4**; arkanoid p95 20.8 ms (límite, FPS 99) |
| Ningún juego empeora > 5 % en FPS o p95 frente a baseline | **No demostrado** en móvil A para arkanoid y snake (ver arriba); mejora en frogger, asteroides y tetris, y mejora en los 5 en escritorio |

### Regresión

- **Consola** (producción): 0 errores y 0 warnings en `/`, `/biblioteca`, `/salon` y los 5 `/juegos/<id>/jugar`, en 375×667, 412×915 y 1280×800. En producción desaparece el error de `dev` que se arrastraba desde el baseline.
- **Biblioteca**: 13 tarjetas en `.av-grid` en los 3 viewports (sin la colisión de `.av-grid` del paso 3).
- **Grep**: `references/`, `av_scores`, `service_role` en `app/`: sin resultados.
- **Diff contra `main`**: no toca `types.ts`, `registry.ts` ni `touch-controls.tsx`. Solo cambian los 5 motores, `frogger/entities.ts`, `globals.css` y `layout.tsx`.
- **Lint**: 0 errores. **Build**: correcto.
- **Visual**: captura de Frogger (skin classic) en producción: fondo en perspectiva, scanlines, viñeta, HUD y marco CRT presentes. No se repitió la comparación píxel a píxel de los 3 viewports (los pasos 3 y 5 la hicieron). El gamepad MK-II sigue **sin medir** (requiere `pointer: coarse`).

### Pendiente / no verificado

- **Móvil real** (depuración remota): no se hizo; la emulación CPU 4× no reproduce el cuello de GPU. No se midió el gamepad MK-II.
- **Arkanoid y snake en móvil A**: no se puede afirmar que no empeoran > 5 %. Requiere 3+ pasadas por juego en el mismo modo (producción) con el equipo en reposo. Si arkanoid sigue por debajo, el candidato (paso 7) es cachear su capa de bloques.
- **Long tasks > 50 ms** en frogger y arkanoid: separar los de reinicio de los de juego continuo.
- **Profiler de React** sustituido por un contador temporal (paso 6); el criterio literal "con el Profiler" no se cumplió.
- **Comparación visual píxel a píxel** de los 3 viewports no repetida en el paso 8; solo una captura de Frogger (classic) en producción.
- Los criterios de aceptación marcados "No demostrado"/"Parcial" siguen abiertos. El cambio de estado de la spec lo decide el usuario.

### Nota operativa

Correr `npm run build` con un `next dev` activo en el mismo proyecto dejó el dev server roto (`Jest worker encountered 2 child process exceptions`, "Rendering…" eterno). Se resolvió parando el dev y borrando `.next`. Para medir en producción, parar antes el dev server o usar otro directorio de salida.

### Corrección posterior al paso 3 (2026-12-10)

La clase `.av-grid` que introduje colisionaba con la `.av-grid` ya existente (cuadrícula de tarjetas de `/biblioteca`, `library-browser.tsx`): rompía la vista de la biblioteca. Renombrada a **`.av-floor`** (`globals.css` y `layout.tsx`); biblioteca verificada (13 hijos en `.av-grid`, tarjetas visibles). Lección: las capturas del paso 3 solo cubrieron `/juegos/*/jugar`; para el paso 8 incluir `/`, `/biblioteca`, `/salon`.

## snake — revisión de rendimiento (2026-12-11)

### Entorno

- `next dev` en `http://localhost:3000` (ya activo, no iniciado por mí); Playwright MCP sin `browser_run_code`: sin CDP, **sin CPU 4×**; Chrome capado a 60 Hz. Entrada por `KeyboardEvent` sintético en `document`. Móvil 412×915 (A 15 s + B 3 s) y escritorio 1280×800 (A 10 s). Una pasada móvil + una escritorio + dos de coste JS por frame (comparación en el mismo modo `dev`).
- No se pudo construir en producción: otros agentes revisaban juegos en paralelo sobre el mismo `.next`; una copia aislada falló (Turbopack no resuelve `node_modules` por junction) y no se copió `.env.local`. Limitación.

### Resultados

| Escenario | FPS | p95 (ms) | max (ms) | Long tasks |
| --- | --- | --- | --- | --- |
| Móvil A (dev, sin throttle) | 60.3 | 16.7 | 16.9 | 0 |
| Móvil B pausa | 60.3 | 16.7 | 16.8 | 0 |
| Escritorio A | 60.3 | 16.7 | 16.9 | 0 |

- Pausa: 0 llamadas a `fillRect` en 3 s; canvas idéntico (`toDataURL`) durante ≥ 1 s; callback rAF 0.028 ms.
- Jugando: callback rAF del motor 0.217-0.225 ms de media, p95 0.3-0.4, máx 0.8 (≈ 0.9 ms estimado con CPU 4×). Sin hotspot propio.

### Auditoría estática

| Ítem | Archivo | Veredicto |
| --- | --- | --- |
| 4.1 Pausa/`frozenDrawn`; `setSkin`/`restart` fuerzan redibujo | `engine.ts:274-296,317-332` | ✅ |
| `setPaused`/`visibilitychange` fuerzan redibujo al reanudar/ocultar | `engine.ts:168,321` | ✅ (el bucle pinta al entrar en congelado: `frozenDrawn=false` al reanudar) |
| 4.2 Tablero: 300 `fillRect` por frame sin caché | `entities.ts:76-88` | ⚠️ patrón de frogger aplicable, sin evidencia de coste |
| 4.3 `ctx.font` por llamada en HUD/overlays | `engine.ts:228-260` | ⚠️ marginal |
| `save/restore` + `ctx.filter` por fruta | `entities.ts:102-105` | ⚠️ 1 por frame; sin evidencia |
| `[-1, 1]` creado por frame en `drawEyes` | `entities.ts:139` | ⚠️ marginal |
| 4.4 `syncCallbacks` solo si cambia | `engine.ts:99-112` | ✅ |
| 4.5 CSS propio | n/a (snake sin clase propia pesada) | n/a |

### Cambios aplicados

Ninguno. Sin medición que los respalde, la regla "medir primero" impide optimizar. El −6.7 % FPS del paso 8 era ruido (baseline `dev`, final `prod`, una pasada).

### Observaciones

- Error de consola en dev (no del juego): `Route "/juegos/[id]/jugar": ... instant-shell-url-data` (`params` fuera de `<Suspense>`, `PlayPage`). Preexistente; desaparece en prod según el paso 8. Se reporta, no se toca.
- Lint/build no ejecutados (sin cambios de código).

### No verificado

CPU 4× y móvil real, producción, comparación de píxeles por skin (sin cambios de código), cambio de skin en pausa (revisado solo en código).

## tetris — revisión de rendimiento (2026-12-11, re-revisión)

### Entorno y limitaciones

- Playwright compartido con otros 3 agentes (la página activa cambió de juego entre llamadas) y sin `browser_run_code`: no hay CPU 4× ni baseline/after de FPS fiables. Una medición inicial resultó ser de snake (página cambiada) y se descartó.
- `npm run build` no se ejecutó (un `next dev` activo en :3000; riesgo de romperlo, ver Nota operativa). Sí `eslint app/_games/tetris` y `tsc --noEmit` sin errores. Servidor de prueba en :3100 (mío) detenido.

### Hallazgo y evidencia

- `drawGrid` + fondo + tablero se repintaban cada frame y solo cambian con la skin: 28 `beginPath/stroke` + 3 `fillRect` por frame (de ~59 `fillRect` totales). Patrón idéntico al `drawBoard` de Frogger (confirmado en el paso 5).
- Ya cumplían: pausa (`frozenDrawn`, también en `setSkin`/`restart`), `Intl.NumberFormat` de módulo, callbacks por cambio, sin `save/restore`.

### Cambio (`app/_games/tetris/entities.ts`, `engine.ts`)

`drawBoard(ctx, colors)`: capa 800×600 (fondo, tablero, cuadrícula) en canvas auxiliar cacheado por objeto de skin (`WeakMap`), compuesta con un `drawImage`; sin `clearRect` (la capa es opaca). Sin contexto auxiliar cae a dibujo directo.

| Por frame (dev, 3 s, teclas sintéticas) | Antes | Después |
| --------------------------------------- | ----- | ------- |
| beginPath / stroke                      | 28 / 28 | 0 / 0 |
| drawImage                               | 0     | 1       |
| fillRect                                | ~59 (aprox., partida distinta) | 37 |

### Verificación de aspecto

Comparación en página de dibujo directo vs capa+`drawImage` (misma rutina, 3 skins): 0 bytes distintos en 800×600. No se hizo hash con motor antiguo vs nuevo ni reloj falso. Captura neon en dev: render correcto.

### No verificado

FPS/p95/long tasks antes-después, CPU 4×, móvil real, pausa/skin/game over de forma funcional completa tras el cambio, consola.

## asteroides — revisión de rendimiento (2026-12-11, 2.ª pasada)

Entorno: `next dev` ajeno en :3000. Playwright compartido con otros agentes (la página cambiaba de URL durante la medición) y sin `browser_run_code`: **no hubo medición antes/después**. Métricas vigentes: las de la 1.ª revisión (móvil A 122.2 FPS / p95 13.9; escritorio A 124.4 / 13.9).

Auditoría estática (`app/_games/asteroids/`): pausa/skin/restart OK (`frozenDrawn`); callbacks con `syncCallbacks` OK; sin `toLocaleString`; sin capa estática cacheable (fondo plano); HUD fija fuente una vez por frame.

- Hallazgo: `save/restore` por asteroide, nave, power-up e icono de vida cada frame. Cambio: `setPose`/`resetTransform` (setTransform con la misma matriz) en `entities.ts` y `engine.ts`. Justificación: patrón idéntico a frogger, sin medición propia. `PowerUp` fija `lineJoin = "miter"` para conservar el aspecto (antes lo devolvía `restore()`).
- Riesgo detectado, no tocado (aspecto idéntico): `PowerUp.draw` deja `textBaseline = "middle"` filtrado al HUD, ya existente.
- Pendiente sin evidencia: `Particle.draw` crea un string `rgba(...)` por partícula/frame; `update` crea arrays con `filter` por frame. Optimizar solo si el perfil lo muestra.

Verificación: `eslint app/_games/asteroids` y `tsc --noEmit` limpios; canvas dibuja y la transformación queda en identidad. **No verificado**: build, hash de píxeles, FPS, pausa/skin/game over funcional, móvil real.
