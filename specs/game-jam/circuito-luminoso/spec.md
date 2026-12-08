# GAME JAM — Juego Circuito Luminoso jugable con leaderboard

> **Status:** Borrador
> **Tema:** Luces Gemelas
> **Depends on:** SPEC 01, SPEC 04, SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-07
> **Objective:** Crear el juego `circuito-luminoso`, integrarlo en el reproductor y guardar su puntuación en Supabase.

---

## Por qué existe esta spec

Circuito Luminoso es un puzzle de conexión de circuitos inspirado en el tema "Luces Gemelas".
El tablero presenta pares de luces del mismo color en posiciones fijas.
El jugador rota piezas de circuito (tubos rectos, codos, cruces y T) para trazar caminos que conecten cada par gemelo.
El catálogo de Arcade Vault tiene doce juegos pero ninguno con mecánica de rotación de piezas para formar conexiones.
Los puzzles existentes (Tetris/caída) se basan en encaje de piezas que caen; este juego aporta una mecánica estática de planificación espacial.
La categoría PUZZLE solo tiene un representante (caída/magenta), así que un segundo puzzle con color amarillo equilibra el catálogo.

---

## Alcance

### Dentro

- Entrada nueva al final de `GAMES` en `app/_data/games.ts`.
- Motor completo en `app/_games/circuito-luminoso/` (`constants.ts`, `entities.ts`, `utils.ts`, `engine.ts`).
- Registro en `app/_games/registry.ts`.
- Clase CSS `.cover-circuito-luminoso` en `app/globals.css`.
- Migración SQL de seed en `supabase/migrations/`.

### Fuera

- Controles táctiles y gamepad.
- Autenticación real.
- Sistema anti-trampas.
- Tests automatizados.
- Sonido y música.
- Animaciones de partículas complejas.

---

## Rutas

Sin rutas nuevas.
El juego usa las rutas existentes `/juegos/circuito-luminoso` (detalle) y `/juegos/circuito-luminoso/jugar` (reproductor).

---

## Modelo de datos

### 1. Entrada nueva de `GAMES` (tipo `Game` sin cambios, al final de la lista)

```ts
{
  id: "circuito-luminoso",
  title: "CIRCUITO LUMINOSO",
  short: "Conecta pares de luces gemelas rotando piezas de circuito.",
  long: "Un tablero con pares de luces del mismo color en posiciones fijas. Rota tubos, codos, cruces y T para crear caminos que conecten cada par gemelo. Ocho niveles con dificultad creciente. Puntuación por velocidad y movimientos mínimos.",
  cat: "PUZZLE",
  cover: "cover-circuito-luminoso",
  color: "yellow",
  best: 2450,
  plays: "920",
}
```

### 2. Migración SQL

Nombre del archivo: `<timestamp>_seed_circuito_luminoso.sql`.

```sql
insert into public.games (id, title)
values ('circuito-luminoso', 'CIRCUITO LUMINOSO');
```

### 3. Entrada del registro

En `app/_games/registry.ts`:

```ts
"circuito-luminoso": {
  create: (await import("./ circuito-luminoso/engine")).createCircuitoLuminosoGame,
  width: 800,
  height: 600,
  lives: 0,
  controls: [
    { key: "Click izquierdo", action: "Seleccionar pieza" },
    { key: "Click derecho / R", action: "Rotar pieza 90° horario" },
    { key: "Shift + Click derecho / E", action: "Rotar pieza 90° antihorario" },
    { key: "Espacio", action: "Verificar conexiones" },
  ],
}
```

`lives: 0` porque el juego no tiene vidas; el fin de partida es completar todos los niveles o agotar el tiempo.

### 4. Motor — firma

```ts
export function createCircuitoLuminosoGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

### 5. Estado interno

```ts
interface InternalState {
  grid: Cell[][]; // tablero de GRID_COLS x GRID_ROWS
  lights: Light[]; // pares de luces fijas
  selectedCell: { col: number; row: number } | null;
  hoverCell: { col: number; row: number } | null;
  score: number;
  currentLevel: number; // 1–8
  moves: number; // rotaciones realizadas en el nivel actual
  levelStartTime: number; // timestamp del inicio del nivel
  elapsedTime: number; // ms transcurridos en el nivel actual
  timeLimit: number; // ms límite del nivel actual
  connectedPairs: number; // pares conectados en el nivel actual
  totalPairs: number; // pares totales en el nivel actual
  state: "playing" | "checking" | "level-complete" | "gameover" | "win";
  keys: Set<string>;
  lastTime: number;
  gameOverTimer: number;
  levelCompleteTimer: number;
  ownPaused: boolean;
  userPaused: boolean;
  hidden: boolean;
}
```

### 6. Entidades

```ts
interface Cell {
  col: number;
  row: number;
  piece: PieceType; // "empty" | "straight" | "elbow" | "tee" | "cross"
  rotation: 0 | 90 | 180 | 270; // grados en sentido horario
  fixed: boolean; // true para luces, no se pueden rotar
  lightColor: string | null; // hex del color de luz si es una celda de luz
  connected: boolean; // true si forma parte de un camino válido
  animProgress: number; // 0–1 para animación de rotación
}

interface Light {
  color: string; // hex
  cells: [{ col: number; row: number }, { col: number; row: number }];
  connected: boolean;
}

type PieceType = "empty" | "straight" | "elbow" | "tee" | "cross";
```

### 7. Constantes con valores numéricos

**Canvas y grid:**

| Constante       | Valor | Descripción                                                 |
| --------------- | ----- | ----------------------------------------------------------- |
| `CANVAS_W`      | `800` | Ancho del canvas en px                                      |
| `CANVAS_H`      | `600` | Alto del canvas en px                                       |
| `GRID_COLS`     | `10`  | Columnas del tablero                                        |
| `GRID_ROWS`     | `8`   | Filas del tablero                                           |
| `CELL_SIZE`     | `56`  | Tamaño de cada celda en px                                  |
| `GRID_ORIGIN_X` | `120` | Origen X del tablero (centra 10×56=560 en 800)              |
| `GRID_ORIGIN_Y` | `52`  | Origen Y del tablero (centra 8×56=448 en ~550 de área útil) |
| `PIECE_PADDING` | `4`   | Margen interior de cada pieza en px                         |
| `LIGHT_RADIUS`  | `12`  | Radio del indicador de luz en px                            |

**Piezas de circuito — conectores por rotación:**

Cada pieza tiene puertos en los lados: Norte (N), Este (E), Sur (S), Oeste (O).

| Pieza      | Rotación 0° | 90°     | 180°    | 270°    |
| ---------- | ----------- | ------- | ------- | ------- |
| `straight` | N-S         | E-O     | N-S     | E-O     |
| `elbow`    | N-E         | E-S     | S-O     | O-N     |
| `tee`      | N-E-S       | E-S-O   | S-O-N   | O-N-E   |
| `cross`    | N-E-S-O     | N-E-S-O | N-E-S-O | N-E-S-O |

**Colores de pares de luces (hex):**

| Par | Color   | Hex       |
| --- | ------- | --------- |
| 1   | Rojo    | `#FF3B3B` |
| 2   | Azul    | `#3B8BFF` |
| 3   | Verde   | `#3BFF6E` |
| 4   | Naranja | `#FF9F3B` |
| 5   | Púrpura | `#C43BFF` |
| 6   | Cian    | `#3BFFE8` |
| 7   | Rosa    | `#FF3BA8` |
| 8   | Dorado  | `#FFD93B` |

**Niveles:**

| Nivel | Pares | Piezas no vacías | Tiempo límite (s) | Puntos base |
| ----- | ----- | ---------------- | ----------------- | ----------- |
| 1     | 2     | 12               | 60                | 200         |
| 2     | 2     | 16               | 75                | 250         |
| 3     | 3     | 22               | 90                | 350         |
| 4     | 3     | 26               | 100               | 400         |
| 5     | 4     | 32               | 120               | 500         |
| 6     | 4     | 36               | 130               | 550         |
| 7     | 5     | 42               | 150               | 650         |
| 8     | 5     | 48               | 180               | 800         |

**Puntuación:**

| Constante              | Valor | Descripción                                                                           |
| ---------------------- | ----- | ------------------------------------------------------------------------------------- |
| `TIME_BONUS_FACTOR`    | `2`   | Multiplicador: `floor(tiempoRestante / tiempoTotal * puntosBase * TIME_BONUS_FACTOR)` |
| `MOVE_BONUS_THRESHOLD` | `1.5` | Si `movimientos <= piezas * MOVE_BONUS_THRESHOLD`, se otorga bonus                    |
| `MOVE_BONUS_POINTS`    | `150` | Puntos extra por eficiencia de movimientos                                            |
| `PAIR_CONNECT_POINTS`  | `50`  | Puntos por cada par conectado individualmente                                         |
| `ALL_PAIRS_BONUS`      | `100` | Bonus adicional al conectar todos los pares del nivel                                 |
| `PERFECT_BONUS`        | `200` | Bonus si se completa con tiempo > 50 % y movimientos bajo umbral                      |

Fórmula de puntuación por nivel:

```
puntosPares = pairsConnected * PAIR_CONNECT_POINTS
bonusTodos = (allConnected ? ALL_PAIRS_BONUS : 0)
bonusTiempo = floor(tiempoRestante / tiempoTotal * puntosBase * TIME_BONUS_FACTOR)
bonusMov = (moves <= piezasNoVacias * MOVE_BONUS_THRESHOLD ? MOVE_BONUS_POINTS : 0)
bonusPerfecto = (tiempoRestante > tiempoTotal * 0.5 && bonusMov > 0 ? PERFECT_BONUS : 0)
totalNivel = puntosBase + puntosPares + bonusTodos + bonusTiempo + bonusMov + bonusPerfecto
```

**Tiempos y animaciones:**

| Constante                | Valor  | Descripción                                        |
| ------------------------ | ------ | -------------------------------------------------- |
| `ROTATION_ANIM_DURATION` | `150`  | ms de animación al rotar una pieza                 |
| `CONNECTION_CHECK_DELAY` | `300`  | ms de pausa al verificar conexiones                |
| `LEVEL_COMPLETE_DELAY`   | `2000` | ms mostrando pantalla de nivel completado          |
| `GAME_OVER_DELAY`        | `2000` | ms antes de llamar `onGameOver`                    |
| `PULSE_SPEED`            | `3`    | Velocidad de pulso de las luces (ciclos/s)         |
| `GLOW_RADIUS`            | `20`   | Radio del resplandor alrededor de luces conectadas |
| `DT_CAP`                 | `50`   | Tope de delta time en ms                           |

**Colores del tablero:**

| Elemento                | Hex       | Descripción                |
| ----------------------- | --------- | -------------------------- |
| Fondo del canvas        | `#0A0A14` | Azul muy oscuro            |
| Fondo de celda vacía    | `#1A1A2E` | Gris azulado oscuro        |
| Borde de celda          | `#2A2A4A` | Gris azulado medio         |
| Pieza normal            | `#4A4A6A` | Gris claro                 |
| Pieza seleccionada      | `#FFFF66` | Amarillo brillante (borde) |
| Pieza hover             | `#8888AA` | Gris claro (borde)         |
| Camino conectado        | `#66FF66` | Verde brillante            |
| Camino no conectado     | `#4A4A6A` | Mismo que pieza normal     |
| Texto HUD               | `#E0E0FF` | Blanco azulado             |
| Barra de tiempo fondo   | `#1A1A2E` | Igual que celda vacía      |
| Barra de tiempo relleno | `#FFD93B` | Dorado                     |
| Barra de tiempo bajo    | `#FF3B3B` | Rojo cuando queda < 20 %   |

### 8. Reglas de juego

**Selección y rotación:**

- Click izquierdo sobre una celda con pieza no fija la selecciona (borde amarillo).
- Click derecho o tecla R rota la pieza seleccionada 90° en sentido horario.
- Shift + click derecho o tecla E rota 90° en sentido antihorario.
- Las celdas de luz (fijas) no se pueden rotar.
- Las celdas vacías no se pueden seleccionar.
- Cada rotación incrementa el contador de movimientos.
- La rotación tiene animación de 150 ms; durante la animación no se aceptan más rotaciones en esa celda.

**Conexión:**

- Un camino conecta dos luces del mismo color si existe una secuencia de celdas adyacentes donde los puertos coinciden.
- Dos celdas adyacentes están conectadas si la celda A tiene un puerto hacia B y la celda B tiene un puerto hacia A.
- La verificación se ejecuta automáticamente después de cada rotación (tras la animación).
- Las piezas que forman parte de un camino válido se dibujan en verde brillante.
- Las luces conectadas pulsan con un resplandor del color de su par.

**Verificación de caminos (algoritmo):**

- Para cada par de luces, BFS desde una luz buscando la gemela siguiendo puertos coincidentes.
- Una celda ya usada por otro par no puede ser parte de otro camino.
- Excepción: las piezas `cross` pueden ser compartidas por dos caminos que se cruzan (uno N-S y otro E-O, o viceversa).

**Progresión de niveles:**

- El nivel se completa cuando todos los pares están conectados.
- Al completar un nivel se muestra la puntuación desglosada durante 2 s.
- Luego se carga el siguiente nivel con el tablero regenerado.
- Al completar el nivel 8 se muestra la pantalla de victoria y se llama `onGameOver(finalScore)`.

**Tiempo:**

- Cada nivel tiene un límite de tiempo visible como barra en la parte superior.
- Si el tiempo se agota, el nivel termina como game over.
- La barra cambia a rojo cuando queda menos del 20 % del tiempo.

**Fin de partida:**

- Se produce al agotar el tiempo en cualquier nivel.
- Se muestra un overlay con "TIEMPO AGOTADO" durante 2 s.
- Luego se llama `onGameOver(score)` con la puntuación acumulada.

**Generación de niveles:**

- Las posiciones de las luces se colocan aleatoriamente en el grid respetando distancia mínima de 3 celdas entre luces del mismo par.
- Se genera una solución válida primero (caminos que conectan cada par) y luego se aleatorizan las rotaciones de todas las piezas no fijas.
- Las celdas que no forman parte de ningún camino solución se dejan vacías.
- Se añaden piezas extra (distractoras) en algunas celdas vacías adyacentes a caminos, con rotación aleatoria.
- La semilla de generación usa `Math.random` solo dentro del motor (nunca durante render).

### 9. Valores de integración

| Valor               | Dato                                                                          |
| ------------------- | ----------------------------------------------------------------------------- |
| `onScore(n)`        | Se emite cuando cambia la puntuación (tras conectar un par o completar nivel) |
| `onLives(n)`        | Se emite con `0` al inicio; el juego no usa vidas                             |
| `onLevel(n)`        | Se emite al empezar cada nivel (1–8)                                          |
| `onGameOver(score)` | Se emite ~2 s después de agotar el tiempo o completar nivel 8                 |
| `restart()`         | Reinicia al nivel 1, puntuación 0, emite valores iniciales                    |
| `setPaused(bool)`   | Pausa/reanuda el juego; al pausar se detiene el temporizador                  |
| `destroy()`         | Cancela `requestAnimationFrame`, quita listeners de mouse y teclado           |

### 10. Convenciones

- El motor se instancia solo dentro de `useEffect`.
- `preventDefault` en `keydown` de R, E y Espacio salvo si el foco está en `INPUT` o `TEXTAREA`.
- `contextmenu` se previene sobre el canvas para permitir click derecho como rotación.
- Pausa = `userPaused || hidden`. Al pausar se vacía `keys`. Al reanudar se reinicia `lastTime`.
- `dt` con tope de 50 ms.
- Los callbacks se emiten solo cuando el valor cambia.
- `restart()` emite `onScore(0)`, `onLives(0)`, `onLevel(1)`.
- El overlay de fin de partida dura ~2 s y luego llama `onGameOver(finalScore)`.
- `destroy()` cancela `requestAnimationFrame` y quita todos los listeners (`keydown`, `keyup`, `mousedown`, `mousemove`, `contextmenu`, `visibilitychange`, `blur`).

---

## Archivos que aparecen o cambian

| Archivo                                                      | Estado                                       |
| ------------------------------------------------------------ | -------------------------------------------- |
| `app/_data/games.ts`                                         | (cambia) — nueva entrada al final de `GAMES` |
| `app/_games/circuito-luminoso/constants.ts`                  | (nuevo)                                      |
| `app/_games/circuito-luminoso/entities.ts`                   | (nuevo)                                      |
| `app/_games/circuito-luminoso/utils.ts`                      | (nuevo)                                      |
| `app/_games/circuito-luminoso/engine.ts`                     | (nuevo)                                      |
| `app/_games/registry.ts`                                     | (cambia) — nueva entrada en `REAL_GAMES`     |
| `app/globals.css`                                            | (cambia) — clase `.cover-circuito-luminoso`  |
| `supabase/migrations/<timestamp>_seed_circuito_luminoso.sql` | (nuevo)                                      |

---

## Plan de implementación

1. **Crear la migración SQL** — insertar `circuito-luminoso` en la tabla `games`.
2. **Crear `constants.ts`** — todas las constantes numéricas del juego (grid, piezas, niveles, puntuación, colores, tiempos).
3. **Crear `entities.ts`** — interfaces `Cell`, `Light`, tipos `PieceType`, y funciones de creación de entidades.
4. **Crear `utils.ts`** — lógica de puertos por pieza/rotación, verificación de conexiones (BFS), generación de niveles (solución primero, luego aleatorización), cálculo de puntuación.
5. **Crear `engine.ts`** — motor principal: estado, game loop con `requestAnimationFrame`, manejo de input (mouse y teclado), renderizado del tablero/piezas/luces/HUD/barras, lógica de pausa/reanudación, overlay de fin de nivel y fin de partida.
6. **Registrar en `registry.ts`** — añadir entrada en `REAL_GAMES` con import dinámico.
7. **Añadir entrada en `GAMES`** — nueva entrada al final del array en `app/_data/games.ts`.
8. **Añadir CSS** — clase `.cover-circuito-luminoso` en `globals.css` con gradiente amarillo/dorado.
9. **Verificar integración** — comprobar que el juego carga, se juega, se pausa, se reinicia y guarda puntuación.

---

## Criterios de aceptación

- [ ] La entrada de `circuito-luminoso` aparece en la biblioteca y en la home si está en los primeros 6.
- [ ] La página de detalle `/juegos/circuito-luminoso` muestra descripción, controles y leaderboard.
- [ ] El reproductor `/juegos/circuito-luminoso/jugar` carga el motor en un canvas 800×600.
- [ ] El tablero muestra un grid de 10×8 celdas con piezas de circuito y pares de luces coloreadas.
- [ ] Click izquierdo selecciona una pieza no fija (borde amarillo).
- [ ] Click derecho o R rota la pieza seleccionada 90° en sentido horario con animación.
- [ ] Shift + click derecho o E rota en sentido antihorario.
- [ ] Las celdas de luz no se pueden rotar.
- [ ] La verificación de conexiones se ejecuta automáticamente tras cada rotación.
- [ ] Las piezas de caminos válidos se muestran en verde brillante.
- [ ] Las luces conectadas pulsan con resplandor.
- [ ] La barra de tiempo se muestra y decrementa; cambia a rojo bajo el 20 %.
- [ ] Al conectar todos los pares se completa el nivel y se muestra puntuación desglosada.
- [ ] Al agotar el tiempo se muestra "TIEMPO AGOTADO" ~2 s y se llama `onGameOver`.
- [ ] Al completar el nivel 8 se muestra victoria y se llama `onGameOver`.
- [ ] La puntuación incluye bonus por tiempo, movimientos y perfección según la fórmula.
- [ ] Pausa detiene el temporizador y el juego; reanudar continúa correctamente.
- [ ] `restart()` reinicia al nivel 1 y emite los valores iniciales.
- [ ] `destroy()` limpia todos los listeners y cancela el frame loop.
- [ ] La puntuación se guarda en Supabase y aparece en el leaderboard.
- [ ] El juego no usa globals ni ejecuta `Math.random`/`window` durante render.
- [ ] `dt` tiene tope de 50 ms.
- [ ] `visibilitychange` activa pausa oculta; `blur` vacía keys.

---

## Decisiones tomadas y descartadas

**Sí:** Rotación de piezas con click derecho y teclas R/E.
Permite jugar solo con ratón o combinar ratón y teclado.

**Sí:** Verificación automática tras cada rotación.
Evita que el jugador tenga que pulsar un botón extra; la retroalimentación es inmediata.

**Sí:** Generación de niveles con solución garantizada.
Se genera primero la solución y luego se aleatorizan las rotaciones; imposible generar un nivel sin solución.

**Sí:** Piezas cross compartibles entre dos caminos.
Añade profundidad estratégica sin complicar excesivamente la lógica.

**Sí:** Sin vidas, con límite de tiempo.
En un puzzle de este tipo las vidas no tienen sentido; la presión viene del reloj.

**No:** Drag & drop para mover piezas entre celdas.
Complicaría la generación de niveles y la lógica de validación; la rotación in-situ es más elegante y clara.

**No:** Piezas con más de 4 puertos o piezas diagonales.
Mantener los 4 direcciones cardinales simplifica la lógica y el renderizado; las diagonales exigirían un grid hexagonal.

**No:** Power-ups o habilidades especiales.
Mantener la mecánica pura; la profundidad viene de los niveles y la optimización del tiempo/movimientos.

**No:** Modo contrarreloj infinito.
El juego tiene 8 niveles finitos; un modo infinito requeriría generación procedural más sofisticada y no aporta al MVP.

---

## Riesgos identificados

| Riesgo                                                           | Impacto | Mitigación                                                                                                                                        |
| ---------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| La generación de niveles produce tableros triviales o imposibles | Alto    | Generar solución primero y verificar que la aleatorización no deja el tablero ya resuelto; mínimo 2 rotaciones diferentes a la solución por pieza |
| El BFS de verificación es lento en niveles grandes               | Medio   | El grid máximo es 10×8 = 80 celdas con 5 pares; BFS es O(n) y ejecutable en < 1 ms                                                                |
| Click derecho abre menú contextual del navegador                 | Alto    | `preventDefault` en `contextmenu` sobre el canvas                                                                                                 |
| Las piezas cross compartidas generan ambigüedad visual           | Medio   | Dibujar los dos caminos con colores distintos cruzándose en la pieza cross                                                                        |
| La fórmula de puntuación produce valores fuera de 0–1.000.000    | Bajo    | Puntuación máxima teórica: 8 niveles × ~1300 pts ≈ 10.400; muy por debajo del límite                                                              |

---

## Lo que no está en esta spec

- Sonido y efectos de audio.
- Controles táctiles para dispositivos móviles.
- Soporte de gamepad.
- Autenticación real de usuarios.
- Sistema anti-trampas.
- Tests unitarios o de integración.
- Modo multijugador o cooperativo.
- Editor de niveles personalizado.
- Tabla de niveles desbloqueables con persistencia.
- Animaciones de partículas al completar conexiones.
