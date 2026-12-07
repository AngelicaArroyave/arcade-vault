# GAME JAM — Juego Duelo de Espejos jugable con leaderboard

> **Status:** Borrador
> **Tema:** Luces Gemelas
> **Depends on:** SPEC 01, SPEC 04, SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-07
> **Objective:** Crear el juego `duelo-de-espejos`, integrarlo en el reproductor y guardar su puntuación en Supabase.

---

## Por qué existe esta spec

Duelo de Espejos nace del tema "Luces Gemelas" de la Game Jam. El catálogo de Arcade Vault tiene doce juegos pero solo dos en la categoría VERSUS (duelo-pixel con paletas). Este juego aporta una mecánica completamente nueva: redirigir haces de luz con espejos en un tablero por turnos. No existe ningún juego en el catálogo que use reflexión óptica ni estrategia basada en ángulos. Dos jugadores (o uno contra CPU) colocan y rotan espejos para guiar un haz de luz hacia la base rival. El haz se recalcula en tiempo real tras cada acción. El primero en impactar la base enemiga gana la ronda. Tres rondas ganadas significan victoria. Cada ronda completada suma puntos al marcador acumulado que se persiste en Supabase.

---

## Alcance

### Dentro

- Entrada nueva al final de `GAMES` en `app/_data/games.ts`.
- Motor completo en `app/_games/duelo-de-espejos/` (`constants.ts`, `entities.ts`, `utils.ts`, `engine.ts`).
- Registro en `app/_games/registry.ts`.
- Migración seed en `supabase/migrations/`.
- Clase `.cover-duelo-de-espejos` en `app/globals.css`.
- Integración automática con `game-player.tsx` y `game-canvas.tsx` vía el registro.

### Fuera

- Controles táctiles y gamepad.
- Sonido y música.
- Autenticación real (se usa mock session).
- Anti-trampa del lado del servidor.
- Tests automatizados.
- Modo online multijugador.
- Editor de niveles.

---

## Rutas

Sin rutas nuevas. `generateStaticParams` itera sobre `GAMES` y crea automáticamente:

- `/juegos/duelo-de-espejos` — detalle y leaderboard.
- `/juegos/duelo-de-espejos/jugar` — reproductor con canvas.

---

## Modelo de datos

### 1. Entrada nueva de `GAMES` (tipo `Game` sin cambios, al final de la lista)

```ts
// app/_data/games.ts
{
  id: "duelo-de-espejos",
  title: "DUELO DE ESPEJOS",
  short: "Redirige la luz con espejos y destruye la base rival.",
  long: "Dos fuentes de luz gemelas disparan desde extremos opuestos del tablero. Coloca y rota espejos para redirigir tu haz hacia la base enemiga. Cada turno puedes mover un espejo, colocar uno nuevo o rotar uno existente. El haz se recalcula al instante. Gana tres rondas para la victoria. Juega solo contra la CPU o en duelo local.",
  cat: "VERSUS",
  cover: "cover-duelo-de-espejos",
  color: "magenta",
  best: 4500,
  plays: "0.8K",
}
```

### 2. Migración `supabase/migrations/<timestamp>_seed_duelo_de_espejos.sql`

```sql
insert into public.games (id, title) values ('duelo-de-espejos', 'DUELO DE ESPEJOS');
```

### 3. Registro en `registry.ts`

```ts
// app/_games/registry.ts
// "duelo-de-espejos": {
//   create: createDueloDeEspejosGame,
//   width: 800, height: 600, lives: 3,
//   controls: "CLIC COLOCAR · R ROTAR · ← ↑ → ↓ CURSOR · ENTER CONFIRMAR"
// }
```

`lives: 3` representa las tres rondas que el rival puede ganar antes de que el jugador pierda la partida.

### 4. Motor — Firma

```ts
// app/_games/duelo-de-espejos/engine.ts
export function createDueloDeEspejosGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

### 5. Estado interno (variables en la closure)

- `grid`: matriz 10×8 de celdas (`null | Mirror | Base | Emitter`).
- `cursorX`, `cursorY`: posición del cursor de selección del jugador activo.
- `playerMirrors`: número de espejos colocados por el jugador (máx. 8).
- `cpuMirrors`: número de espejos colocados por la CPU (máx. 8).
- `beamPathP1`: array de segmentos `{x, y, dx, dy}[]` del haz del jugador 1.
- `beamPathP2`: array de segmentos del haz del jugador 2 (CPU).
- `roundsWonP1`, `roundsWonP2`: rondas ganadas (0–3).
- `score`: puntuación acumulada del jugador humano.
- `level`: número de ronda actual (1–5 máximo teórico, partido termina al ganar 3).
- `turn`: `"p1" | "p2"` — turno actual.
- `phase`: `"place" | "animating" | "roundEnd" | "gameover"` — fase de la ronda.
- `beamAnimProgress`: progreso de animación del haz (0–1).
- `roundEndTimer`: temporizador entre rondas.
- `gameOverTimer`: temporizador de fin de partida.
- `lastTime`: timestamp del frame anterior.
- `userPaused`, `hidden`: estados de pausa.
- `keys`: set de teclas pulsadas.
- `selectedMirror`: referencia al espejo seleccionado para rotar, o `null`.
- `cpuThinkTimer`: temporizador de "pensamiento" de la CPU.

### 6. Constantes con valores numéricos

#### Tablero y celdas

- `COLS = 10` — columnas del tablero.
- `ROWS = 8` — filas del tablero.
- `CELL = 60` — tamaño de celda en px (tablero = 600×480).
- `BOARD_X = 100` — offset horizontal del tablero en el canvas.
- `BOARD_Y = 60` — offset vertical del tablero en el canvas.

#### Bases y emisores

- `P1_EMITTER = { col: 0, row: 3 }` — posición del emisor del jugador 1 (borde izquierdo, fila central-arriba).
- `P2_EMITTER = { col: 9, row: 4 }` — posición del emisor de la CPU (borde derecho, fila central-abajo).
- `P1_BASE = { col: 9, row: 3 }` — base del jugador 1 (lado derecho).
- `P2_BASE = { col: 0, row: 4 }` — base de la CPU (lado izquierdo).
- Los emisores y las bases son inmóviles y no pueden sobreponerse con espejos.

#### Espejos

- `MAX_MIRRORS_PER_PLAYER = 8` — máximo de espejos por jugador.
- `MIRROR_SIZE = 44` — tamaño visual del espejo en px (dentro de la celda de 60).
- Cada espejo tiene un ángulo: `45` o `135` grados (las dos diagonales posibles).
- Rotar un espejo alterna entre 45° y 135°.

#### Haz de luz

- `BEAM_WIDTH = 4` — grosor del haz en px.
- `BEAM_ANIM_SPEED = 0.004` — incremento de `beamAnimProgress` por ms (el haz tarda ~250 ms en recorrer el tablero completo).
- `BEAM_MAX_BOUNCES = 20` — máximo de reflexiones antes de considerar el haz perdido.
- El haz viaja en línea recta por el centro de las celdas.
- Al encontrar un espejo a 45°, un haz horizontal se desvía hacia arriba/abajo y viceversa.
- Al encontrar un espejo a 135°, un haz horizontal se desvía en la dirección opuesta.
- Si el haz sale del tablero sin impactar una base, se disipa.

#### Colores

- `COLOR_BG = "#0f0f17"` — fondo del canvas.
- `COLOR_BOARD = "#1a1a2e"` — fondo del tablero.
- `COLOR_GRID = "#2a2a3e"` — líneas de la grilla.
- `COLOR_P1_BEAM = "#ff44cc"` — haz del jugador 1 (magenta brillante).
- `COLOR_P2_BEAM = "#44ffcc"` — haz de la CPU (cian brillante).
- `COLOR_P1_BASE = "#ff44cc"` — base del jugador 1.
- `COLOR_P2_BASE = "#44ffcc"` — base de la CPU.
- `COLOR_P1_EMITTER = "#ff88dd"` — emisor del jugador 1.
- `COLOR_P2_EMITTER = "#88ffdd"` — emisor de la CPU.
- `COLOR_MIRROR_P1 = "#ffaaee"` — espejos del jugador 1.
- `COLOR_MIRROR_P2 = "#aaffee"` — espejos de la CPU.
- `COLOR_CURSOR = "#ffffff"` — cursor de selección (parpadea a 2 Hz).
- `COLOR_HIT_FLASH = "#ffffff"` — flash al impactar una base.
- `COLOR_TEXT = "#e0e0e0"` — texto de HUD.
- `COLOR_ROUND_WIN = "#ffd700"` — texto de ronda ganada (dorado).

#### Tiempos

- `CPU_THINK_MIN = 600` ms — tiempo mínimo de "pensamiento" de la CPU.
- `CPU_THINK_MAX = 1200` ms — tiempo máximo.
- `ROUND_END_DELAY = 2000` ms — pausa entre rondas.
- `GAME_OVER_DELAY = 2000` ms — pausa antes de `onGameOver`.
- `HIT_FLASH_DURATION = 300` ms — duración del flash de impacto.
- `CURSOR_BLINK_RATE = 500` ms — intervalo de parpadeo del cursor.
- `DT_CAP = 50` ms — tope de delta time por frame.

#### Puntuación

- `POINTS_ROUND_WIN = 1000` — puntos por ganar una ronda.
- `POINTS_PERFECT_ROUND = 500` — bonus si se gana la ronda sin que el rival haya colocado todos sus espejos (el rival tiene menos de 4 espejos).
- `POINTS_QUICK_WIN = 300` — bonus si se gana la ronda en 5 turnos o menos.
- `POINTS_PER_BOUNCE = 50` — puntos por cada reflexión que haga el haz ganador.
- `POINTS_MATCH_WIN = 1500` — puntos por ganar la partida completa (3 rondas).
- `POINTS_FLAWLESS = 2000` — bonus por ganar 3-0.
- `MAX_SCORE = 1_000_000` — tope del CHECK en Supabase.
- Fórmula de ronda ganada: `POINTS_ROUND_WIN + (bounces × POINTS_PER_BOUNCE) + POINTS_PERFECT_ROUND (si aplica) + POINTS_QUICK_WIN (si aplica)`.
- Fórmula de partida ganada: puntos acumulados de rondas + `POINTS_MATCH_WIN` + `POINTS_FLAWLESS` (si 3-0).

#### Niveles (rondas)

- `level` equivale al número de ronda actual (1, 2, 3…).
- Cada ronda reinicia el tablero: se eliminan todos los espejos.
- En rondas 2+ la CPU actúa un 20 % más rápido (`CPU_THINK_MAX` se reduce 20 % por ronda).
- `onLevel` se emite al inicio de cada ronda con el número de ronda.

#### Vidas

- `lives` representa las rondas que el rival puede ganar antes de que el jugador pierda.
- Valor inicial: 3. Cada ronda que gana la CPU resta 1.
- `onLives` se emite cuando la CPU gana una ronda.
- Cuando `lives` llega a 0, el jugador pierde la partida.

### 7. Reglas de juego

#### Turnos

1. El jugador 1 siempre empieza.
2. En su turno, el jugador activo puede: (a) colocar un espejo nuevo en una celda vacía, (b) rotar un espejo propio existente, o (c) pasar turno sin hacer nada (pulsar ENTER sin selección).
3. Tras confirmar la acción, el haz se recalcula y se anima.
4. Si el haz impacta la base rival, se gana la ronda.
5. Si no impacta, el turno pasa al oponente.

#### Colocación de espejos

- El jugador mueve el cursor con las flechas por las celdas del tablero.
- Pulsa CLIC (ratón) o ENTER (teclado) en una celda vacía para colocar un espejo a 45°.
- Pulsa R sobre un espejo propio para rotarlo (alterna 45° ↔ 135°).
- No se puede colocar en celdas ocupadas por bases, emisores o espejos del rival.
- Si el jugador ya tiene 8 espejos, solo puede rotar los existentes o pasar.

#### CPU (jugador 2)

- La CPU evalúa todas las celdas vacías y todos los ángulos posibles.
- Prioriza: (1) colocación que impacte directamente la base rival, (2) colocación que extienda el haz lo más lejos posible hacia la base rival, (3) colocación que bloquee el haz del jugador 1.
- Si ninguna colocación es ventajosa, rota un espejo existente al azar.
- El "pensamiento" de la CPU dura entre `CPU_THINK_MIN` y `CPU_THINK_MAX` ms para simular deliberación.

#### Cálculo del haz

- El haz parte del emisor en dirección horizontal (P1 hacia la derecha, P2 hacia la izquierda).
- Avanza celda a celda en la dirección actual.
- Si la celda contiene un espejo a 45° (`/`): un haz que va a la derecha se desvía hacia arriba; uno que va hacia arriba se desvía a la derecha; uno que va a la izquierda se desvía hacia abajo; uno que va hacia abajo se desvía a la izquierda.
- Si la celda contiene un espejo a 135° (`\`): un haz que va a la derecha se desvía hacia abajo; uno que va hacia abajo se desvía a la derecha; uno que va a la izquierda se desvía hacia arriba; uno que va hacia arriba se desvía a la izquierda.
- Si el haz sale del tablero (fuera de 0–9 en X o 0–7 en Y), se disipa sin efecto.
- Si el haz supera `BEAM_MAX_BOUNCES` reflexiones, se disipa (evita bucles infinitos).
- El haz de ambos jugadores se muestra simultáneamente en cada frame.

#### Fin de ronda

- Cuando un haz impacta la base rival, se muestra un flash blanco de `HIT_FLASH_DURATION`.
- Se muestra texto "¡RONDA PARA [JUGADOR]!" durante `ROUND_END_DELAY`.
- Se actualiza `roundsWonP1` o `roundsWonP2`.
- Se actualizan `score`, `lives` y `level` según corresponda, emitiendo callbacks.
- Si algún jugador alcanza 3 rondas ganadas, se va a fase `gameover`.
- Si no, se reinicia el tablero para la siguiente ronda.

#### Fin de partida

- Si el jugador 1 gana 3 rondas: overlay "¡VICTORIA!" en el canvas, se suman `POINTS_MATCH_WIN` (y `POINTS_FLAWLESS` si 3-0).
- Si la CPU gana 3 rondas: overlay "DERROTA" en el canvas.
- El overlay permanece `GAME_OVER_DELAY` ms y luego se llama `onGameOver(finalScore)`.

### 8. Valores de integración

- **Overlay de fin**: texto centrado en el canvas, fuente `"bold 48px monospace"`, color `#ffd700` para victoria, `#ff4444` para derrota. Fondo semitransparente `rgba(15, 15, 23, 0.85)`.
- **Fondo del canvas**: `COLOR_BG` (`#0f0f17`).
- **HUD en canvas**: marcador de rondas ("P1: 2 — CPU: 1") en la parte superior, fuente `"bold 20px monospace"`, color `COLOR_TEXT`. Puntuación actual abajo a la izquierda.
- **Formato de números**: puntuación sin separador de miles en el canvas (el HUD de React lo formatea).

### 9. Convenciones

- **Entrada**: `keydown` y `keyup` con `preventDefault` en las teclas de juego (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Enter`, `KeyR`), salvo si el `target` es `INPUT` o `TEXTAREA`. Soporte de ratón: `click` para colocar espejo en la celda bajo el cursor del ratón.
- **Pausa**: `paused = userPaused || hidden`. El listener de `visibilitychange` activa `hidden`. Al pausar y en `blur` se vacía `keys`. Al reanudar se reinicia `lastTime`. `dt` con tope de `DT_CAP` (50 ms).
- **Callbacks**: se emiten solo cuando el valor cambia. `restart()` emite los valores iniciales (`onScore(0)`, `onLives(3)`, `onLevel(1)`).
- **`destroy()`**: cancela `requestAnimationFrame`, quita todos los listeners de `keydown`, `keyup`, `click`, `visibilitychange` y `blur`.

---

## Archivos que aparecen o cambian

```
app/_data/games.ts                                      (cambia)
app/_games/duelo-de-espejos/constants.ts                (nuevo)
app/_games/duelo-de-espejos/entities.ts                 (nuevo)
app/_games/duelo-de-espejos/utils.ts                    (nuevo)
app/_games/duelo-de-espejos/engine.ts                   (nuevo)
app/_games/registry.ts                                  (cambia)
app/globals.css                                         (cambia)
supabase/migrations/<timestamp>_seed_duelo_de_espejos.sql (nuevo)
```

---

## Plan de implementación

1. **Leer las guías de Next.js** en `node_modules/next/dist/docs/` (`01-app`). Verificar que no hay cambios en la API de `generateStaticParams` ni en el manejo de `useEffect` del canvas.

2. **Crear `app/_games/duelo-de-espejos/constants.ts`** con todas las constantes numéricas listadas arriba. Verificación: el archivo compila sin errores (`npm run build` no falla).

3. **Crear `app/_games/duelo-de-espejos/entities.ts`** con los tipos internos: `Mirror` (`col`, `row`, `angle`, `owner`), `BeamSegment` (`col`, `row`, `dx`, `dy`), `CellContent`, `Phase`, `Turn`. Verificación: importable desde otros archivos del módulo.

4. **Crear `app/_games/duelo-de-espejos/utils.ts`** con las funciones puras: `calculateBeam(grid, emitterCol, emitterRow, direction)` que devuelve el array de segmentos; `checkBaseHit(beamPath, baseCol, baseRow)` que devuelve booleano; `getCpuMove(grid, cpuMirrors, maxMirrors)` que devuelve la acción de la CPU. Verificación: las funciones son deterministas y no dependen de estado global.

5. **Crear `app/_games/duelo-de-espejos/engine.ts`** con `createDueloDeEspejosGame`. Implementar el loop de `requestAnimationFrame`, la lógica de turnos, el cálculo de haz, la animación, la CPU, el sistema de rondas y la puntuación. Verificación: el motor se instancia correctamente en el reproductor.

6. **Registrar en `app/_games/registry.ts`**: importar `createDueloDeEspejosGame` y añadir la entrada `"duelo-de-espejos"` con `width: 800`, `height: 600`, `lives: 3`, `controls`. Verificación: `REAL_GAMES["duelo-de-espejos"]` existe.

7. **Añadir entrada en `app/_data/games.ts`** al final de `GAMES` con los datos definidos arriba. Verificación: la biblioteca muestra el juego, la ruta `/juegos/duelo-de-espejos` existe.

8. **Añadir `.cover-duelo-de-espejos` en `app/globals.css`** con un gradiente que represente espejos y luz (magenta a violeta oscuro). Verificación: la tarjeta del juego muestra la portada con estilo.

9. **Crear migración seed** `supabase/migrations/<timestamp>_seed_duelo_de_espejos.sql`. Verificación: `select * from public.games where id = 'duelo-de-espejos'` devuelve la fila.

10. **Verificación integral**: `npm run lint` y `npm run build` pasan. El juego se muestra en `/biblioteca`, se puede jugar desde `/juegos/duelo-de-espejos/jugar`, los puntos se guardan en Supabase y aparecen en el leaderboard y en `/salon`.

---

## Criterios de aceptación

### Base (plataforma)

- [ ] `npm run lint` y `npm run build` pasan sin errores ni warnings.
- [ ] El juego aparece en `/biblioteca` con su tarjeta, portada y categoría VERSUS.
- [ ] La home muestra los 6 primeros juegos (el nuevo no aparece en home porque es la posición 13).
- [ ] `/juegos/duelo-de-espejos` muestra detalle, descripción larga y leaderboard.
- [ ] `/juegos/duelo-de-espejos/jugar` carga el canvas 800×600 dentro de `crt-screen`.
- [ ] Al abrir el juego, el estado inicial es: score 0, lives 3, level 1.
- [ ] Las teclas de juego (`←↑→↓`, `Enter`, `R`) tienen `preventDefault` y no hacen scroll.
- [ ] `Escape` y el botón PAUSA pausan el juego. Al pausar se vacían las teclas.
- [ ] Al cambiar de pestaña (`visibilitychange`) el juego se pausa automáticamente.
- [ ] El overlay de fin de partida se muestra ~2 s en el canvas antes de llamar a `onGameOver`.
- [ ] El modal de JUGAR DE NUEVO (controlado por la plataforma) aparece tras `onGameOver`.
- [ ] Al guardar puntuación, esta aparece en el leaderboard de `/juegos/duelo-de-espejos`.
- [ ] Si Supabase falla, se muestra el estado de error estándar.
- [ ] Reiniciar (vía `restart()`) devuelve score 0, lives 3, level 1 y emite los callbacks.
- [ ] El juego aparece en `/salon` si tiene puntuaciones.
- [ ] No hay imports duplicados entre `_games/duelo-de-espejos/` y otros módulos de juegos.
- [ ] No hay errores de hidratación (el motor solo se instancia en `useEffect`).
- [ ] El canvas es responsive dentro de `crt-screen` (escala CSS, no resolución).
- [ ] `grep -r "duelo-de-espejos"` encuentra solo los archivos esperados.
- [ ] Los advisors de Supabase no reportan problemas en la tabla `scores`.

### Propios del juego

- [ ] El tablero tiene 10 columnas × 8 filas, celdas de 60 px.
- [ ] Cada jugador puede colocar un máximo de 8 espejos.
- [ ] Los espejos solo se colocan en celdas vacías (no en bases, emisores ni espejos rivales).
- [ ] Rotar un espejo propio alterna entre 45° y 135°.
- [ ] El haz del jugador 1 parte del emisor izquierdo hacia la derecha.
- [ ] El haz de la CPU parte del emisor derecho hacia la izquierda.
- [ ] Los espejos a 45° y 135° desvían el haz según las reglas de reflexión documentadas.
- [ ] El haz se disipa si sale del tablero o supera 20 reflexiones.
- [ ] Si el haz impacta la base rival, se gana la ronda con flash blanco de 300 ms.
- [ ] Ganar una ronda suma 1000 puntos base + 50 por reflexión del haz ganador.
- [ ] Ganar con el rival teniendo menos de 4 espejos da bonus de 500 puntos.
- [ ] Ganar en 5 turnos o menos da bonus de 300 puntos.
- [ ] Ganar la partida (3 rondas) suma 1500 puntos adicionales.
- [ ] Ganar 3-0 suma un bonus de 2000 puntos.
- [ ] Cada ronda que gana la CPU resta 1 vida, emitiendo `onLives`.
- [ ] `onLevel` se emite al inicio de cada ronda nueva con el número de ronda.
- [ ] La CPU espera entre 600 y 1200 ms antes de jugar su turno.
- [ ] En rondas 2+ la CPU actúa un 20 % más rápido.
- [ ] La CPU prioriza movimientos que impacten la base rival.
- [ ] Ambos haces se muestran simultáneamente en cada frame.
- [ ] El cursor del jugador parpadea a 2 Hz (cada 500 ms).
- [ ] El clic del ratón coloca un espejo en la celda correspondiente.
- [ ] Victoria muestra overlay "¡VICTORIA!" en dorado; derrota muestra "DERROTA" en rojo.
- [ ] `dt` nunca supera 50 ms.
- [ ] La puntuación nunca supera 1.000.000.

---

## Decisiones tomadas y descartadas

**Sí:** Tablero 10×8 con celdas de 60 px. Cabe en 600×480, dejando espacio para HUD arriba y abajo dentro del canvas 800×600. Es suficientemente grande para estrategia sin ser abrumador.

**Sí:** Solo dos ángulos de espejo (45° y 135°). Simplifica la mecánica y la implementación. Con cuatro ángulos posibles (0°, 45°, 90°, 135°) el cálculo del haz se complica innecesariamente y el jugador no gana profundidad estratégica.

**Sí:** CPU determinista con prioridades fijas. Para un juego arcade la CPU no necesita IA sofisticada. El orden de prioridad (ganar > avanzar > bloquear > rotar) produce partidas entretenidas.

**Sí:** Sistema de rondas (mejor de 5). Permite acumular puntos y da más profundidad que un único round. El marcador de rondas también alimenta `onLevel` y `onLives` de forma natural.

**Sí:** `lives: 3` representa rondas que el rival puede ganar (no vidas tradicionales). Es la mejor adaptación del concepto de vidas para un juego por turnos. El jugador "pierde una vida" cuando la CPU gana una ronda.

**No:** Espejos del rival visibles como semitransparentes. Ambos jugadores ven todos los espejos. En un juego local en la misma pantalla no tiene sentido ocultar información. Descartado por complejidad visual sin beneficio.

**No:** Power-ups (espejos curvos, bloqueadores, haz doble). Añaden complejidad que excede el alcance de esta spec. Se pueden añadir en una spec futura.

**No:** Modo dos jugadores humanos con teclado dividido. El juego ya soporta un jugador contra CPU. Añadir dos jugadores humanos requiere dividir controles y es alcance futuro.

**No:** Animación continua del haz (como un láser viajando). Se optó por animación de trazado progresivo (`beamAnimProgress` de 0 a 1) porque es más legible para el jugador y más simple de implementar.

---

## Riesgos identificados

| Riesgo                                                                                                          | Mitigación                                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **StrictMode** ejecuta `useEffect` dos veces en desarrollo, creando dos motores.                                | `destroy()` limpia todo: cancela `requestAnimationFrame` y quita listeners. El segundo mount arranca limpio.                                                                                      |
| **Hidratación**: si el motor accede a `window` o `Math.random` durante el render, el HTML del servidor difiere. | El motor se instancia solo dentro de `useEffect`. No hay acceso a APIs del navegador durante el render.                                                                                           |
| **Espacio como tecla de scroll**: `Space` hace scroll en la página si no se previene.                           | `preventDefault` en `keydown` para todas las teclas de juego. `Space` no es tecla de juego en este motor, pero `Enter` sí y se previene.                                                          |
| **Teclas pegadas**: si el jugador cambia de pestaña con una flecha pulsada, `keyup` no se dispara.              | Al pausar y en `blur` se vacía el set `keys`.                                                                                                                                                     |
| **Delta time grande**: si la pestaña estuvo en background, el primer frame tras volver puede tener `dt` enorme. | `dt` tiene tope de 50 ms (`DT_CAP`). `lastTime` se reinicia al reanudar.                                                                                                                          |
| **Canvas borroso en pantallas HiDPI.**                                                                          | El canvas usa tamaño lógico 800×600 y el escalado CSS lo adapta al contenedor `crt-screen`. Los juegos existentes ya funcionan así.                                                               |
| **Puntuación falsa**: un jugador podría manipular el score desde la consola del navegador.                      | Fuera de alcance (anti-trampa del servidor). El CHECK de Supabase limita a 0–1.000.000 y RLS solo permite INSERT, no UPDATE.                                                                      |
| **Bucle infinito del haz**: si dos espejos se enfrentan, el haz rebota entre ellos indefinidamente.             | `BEAM_MAX_BOUNCES = 20` corta el cálculo. El haz se disipa tras 20 reflexiones.                                                                                                                   |
| **CPU predecible**: el jugador puede aprender el patrón de la CPU y ganar siempre.                              | La CPU evalúa todas las posiciones disponibles. El espacio de juego cambia cada turno, así que no hay un único patrón explotable. En rondas avanzadas la CPU actúa más rápido, no más predecible. |
| **Clic fuera del tablero**: el jugador hace clic en zona del canvas fuera de la grilla.                         | Se ignoran clics cuyas coordenadas transformadas caigan fuera del rango 0–9 en X o 0–7 en Y.                                                                                                      |

---

## Lo que no está en esta spec

- Controles táctiles y gamepad.
- Sonido y efectos de audio.
- Autenticación real (Supabase Auth).
- Anti-trampa del lado del servidor.
- Tests unitarios o de integración.
- Modo online multijugador.
- Editor de niveles o niveles prediseñados.
- Power-ups, espejos especiales o haz doble.
- Modo dos jugadores humanos en la misma pantalla.
- Dificultad seleccionable (la CPU escala automáticamente por ronda).
- Animaciones de partículas o efectos visuales avanzados.
- Tutorial interactivo (las instrucciones están en la descripción larga y en la línea de controles).
