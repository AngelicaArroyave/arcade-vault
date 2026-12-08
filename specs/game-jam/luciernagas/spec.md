# GAME JAM -- Juego Luciernagas jugable con leaderboard

> **Status:** Borrador
> **Tema:** Luces Gemelas
> **Depends on:** SPEC 01, SPEC 04, SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-07
> **Objective:** Crear el juego `luciernagas`, integrarlo en el reproductor y guardar su puntuacion en Supabase.

---

## Por que existe esta spec

El catalogo de Arcade Vault cuenta con 12 juegos pero ninguno explora la mecanica de coordinacion simetrica de dos entidades controladas simultaneamente. Luciernagas introduce esa mecanica: el jugador mueve dos luciernagas que se desplazan en espejo respecto al eje vertical del canvas. La tematica "Luces Gemelas" inspira la dualidad visual (dos fuentes de luz identicas contra un fondo oscuro) y la mecanica central (ambas deben sobrevivir para maximizar la puntuacion). El juego aporta una categoria ARCADE con color cyan que complementa el catalogo sin duplicar las mecanicas existentes de rotacion-y-disparo, encaje-de-piezas, rebote-de-pelota ni recogida-y-crecimiento.

---

## Alcance

### Dentro

- Entrada nueva al final de `GAMES` en `app/_data/games.ts`.
- Motor completo en `app/_games/luciernagas/` (constants, entities, utils, engine).
- Registro en `app/_games/registry.ts`.
- Clase `.cover-luciernagas` en `app/globals.css`.
- Migracion SQL seed para insertar el juego en la tabla `games` de Supabase.

### Fuera

- Controles tactiles y gamepad.
- Autenticacion real (se usa la sesion mock existente).
- Sistema anti-trampa.
- Tests automatizados.
- Sonido y musica.
- Particulas complejas o shaders.

---

## Rutas

Sin rutas nuevas. El juego se accede por las rutas existentes `/juegos/luciernagas` (detalle) y `/juegos/luciernagas/jugar` (reproductor).

---

## Modelo de datos

### 1. Entrada nueva de `GAMES` (tipo `Game` sin cambios, al final de la lista)

```ts
{
  id: "luciernagas",
  title: "LUCIÉRNAGAS",
  short: "Coordina dos luciérnagas gemelas y esquiva las sombras.",
  long: "Controla dos luciérnagas que se mueven en espejo. Una copia el movimiento de la otra invertido en el eje vertical. Recoge orbes de luz para sumar puntos y esquiva las oleadas de sombras que avanzan desde arriba y los lados. Si una luciérnaga cae, la otra tiene 5 segundos para recoger un orbe de resurrección. Si ambas mueren, la partida termina. Flechas o WASD para mover.",
  cat: "ARCADE",
  cover: "cover-luciernagas",
  color: "cyan",
  best: 2480,
  plays: "890",
}
```

### 2. Migracion SQL

Archivo: `supabase/migrations/<timestamp>_seed_luciernagas.sql`

```sql
insert into public.games (id, title) values ('luciernagas', 'LUCIÉRNAGAS');
```

### 3. Entrada del registro

En `app/_games/registry.ts`:

```ts
luciernagas: {
  create: (canvas, cb) => createLuciernagasGame(canvas, cb),
  width: 800,
  height: 600,
  lives: 4,
  controls: [
    { keys: ["↑", "↓", "←", "→"], label: "Mover luciérnagas" },
  ],
}
```

Las 4 vidas representan el total de las dos luciernagas (2 vidas cada una).

### 4. Motor

Firma:

```ts
export function createLuciernagasGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

### 5. Estado interno

- `fireflyL`: posicion `{x, y}` de la luciernaga izquierda.
- `fireflyR`: posicion `{x, y}` de la luciernaga derecha (calculada en espejo).
- `fireflyLAlive`: booleano, si la luciernaga izquierda esta viva.
- `fireflyRAlive`: booleano, si la luciernaga derecha esta viva.
- `resurrectTimer`: tiempo restante en ms para recoger el orbe de resurreccion (0 si ambas vivas).
- `shadows`: lista de obstaculos activos `{x, y, w, h, vx, vy}`.
- `orbs`: lista de orbes de luz `{x, y, type}` donde type es `"light"` o `"resurrect"`.
- `score`: puntuacion actual.
- `level`: nivel actual (empieza en 1).
- `lives`: vidas restantes (empieza en 4).
- `orbsCollected`: orbes recogidos en el nivel actual.
- `state`: `"ready"` | `"playing"` | `"gameover"`.
- `lastTime`: timestamp del ultimo frame.
- `gameOverTimer`: temporizador de 2 s antes de emitir `onGameOver`.
- `userPaused`: booleano, pausa del usuario.
- `hidden`: booleano, pausa por `visibilitychange`.
- `keys`: set de teclas presionadas.

### 6. Constantes con valores numericos

#### Dimensiones

| Constante        | Valor | Descripcion                          |
| ---------------- | ----- | ------------------------------------ |
| `CANVAS_W`       | `800` | Ancho del canvas en px               |
| `CANVAS_H`       | `600` | Alto del canvas en px                |
| `FIREFLY_RADIUS` | `12`  | Radio de cada luciernaga en px       |
| `FIREFLY_SPEED`  | `280` | Velocidad de las luciernagas en px/s |
| `ORB_RADIUS`     | `10`  | Radio de los orbes de luz en px      |
| `SHADOW_MIN_W`   | `30`  | Ancho minimo de una sombra en px     |
| `SHADOW_MAX_W`   | `80`  | Ancho maximo de una sombra en px     |
| `SHADOW_H`       | `20`  | Alto de cada sombra en px            |

#### Velocidades y tiempos

| Constante                | Valor  | Descripcion                                                                  |
| ------------------------ | ------ | ---------------------------------------------------------------------------- |
| `SHADOW_BASE_SPEED`      | `120`  | Velocidad base de sombras en px/s                                            |
| `SHADOW_SPEED_INCREMENT` | `15`   | Incremento de velocidad de sombras por nivel en px/s                         |
| `SHADOW_SPAWN_INTERVAL`  | `1200` | Intervalo base entre spawns de sombras en ms                                 |
| `SHADOW_SPAWN_DECREMENT` | `60`   | Reduccion del intervalo de spawn por nivel en ms                             |
| `SHADOW_SPAWN_MIN`       | `400`  | Intervalo minimo de spawn en ms                                              |
| `ORB_SPAWN_INTERVAL`     | `3000` | Intervalo entre spawns de orbes de luz en ms                                 |
| `RESURRECT_ORB_DURATION` | `5000` | Tiempo que dura visible el orbe de resurreccion en ms                        |
| `RESURRECT_WINDOW`       | `5000` | Tiempo para recoger un orbe de resurreccion tras perder una luciernaga en ms |
| `GAME_OVER_DELAY`        | `2000` | Pausa visual antes de emitir `onGameOver` en ms                              |
| `DT_CAP`                 | `50`   | Tope de delta time por frame en ms                                           |

#### Puntuacion y niveles

| Constante                 | Valor                                                                                 | Descripcion                             |
| ------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------- |
| `ORB_POINTS`              | `20`                                                                                  | Puntos por recoger un orbe de luz       |
| `LEVEL_BONUS`             | `100`                                                                                 | Puntos bonus al subir de nivel          |
| `ORBS_PER_LEVEL`          | `10`                                                                                  | Orbes necesarios para subir de nivel    |
| `MAX_LEVEL`               | `20`                                                                                  | Nivel maximo                            |
| `SHADOW_SPEED_FORMULA`    | `SHADOW_BASE_SPEED + (level - 1) * SHADOW_SPEED_INCREMENT`                            | Velocidad de sombras en el nivel actual |
| `SHADOW_INTERVAL_FORMULA` | `max(SHADOW_SPAWN_MIN, SHADOW_SPAWN_INTERVAL - (level - 1) * SHADOW_SPAWN_DECREMENT)` | Intervalo de spawn en el nivel actual   |

#### Colores

| Entidad                    | Color hex                  | Descripcion                             |
| -------------------------- | -------------------------- | --------------------------------------- |
| Fondo                      | `#0a0a1a`                  | Azul muy oscuro, casi negro             |
| Luciernaga nucleo          | `#00ffcc`                  | Cyan brillante, centro de la luciernaga |
| Luciernaga resplandor      | `#00ffcc` con alpha `0.3`  | Halo difuso alrededor del nucleo        |
| Luciernaga muerta          | `#334455`                  | Gris azulado apagado                    |
| Sombra cuerpo              | `#1a0033`                  | Purpura muy oscuro                      |
| Sombra borde               | `#330066`                  | Purpura oscuro                          |
| Orbe de luz                | `#ffee00`                  | Amarillo brillante                      |
| Orbe de resurreccion       | `#ff44aa`                  | Rosa intenso                            |
| Linea central (eje espejo) | `#ffffff` con alpha `0.08` | Blanco casi invisible                   |
| Texto HUD                  | `#00ffcc`                  | Mismo cyan que las luciernagas          |

#### Colision

| Constante                  | Valor                 | Descripcion                                             |
| -------------------------- | --------------------- | ------------------------------------------------------- |
| `COLLISION_FIREFLY_SHADOW` | Circulo vs rectangulo | Radio `FIREFLY_RADIUS` contra AABB de la sombra         |
| `COLLISION_FIREFLY_ORB`    | Circulo vs circulo    | Distancia entre centros < `FIREFLY_RADIUS + ORB_RADIUS` |

### 7. Reglas de juego

#### Movimiento espejo

La luciernaga izquierda (L) se controla directamente con flechas o WASD. La luciernaga derecha (R) replica el movimiento de L invertido en el eje X: si L se mueve a la izquierda, R se mueve a la derecha. El movimiento vertical es identico: si L sube, R sube. Ambas se mueven a la misma velocidad (`FIREFLY_SPEED`). La posicion de R se calcula como `R.x = CANVAS_W - L.x` en cada frame, y `R.y = L.y`. El jugador posiciona L y R se posiciona automaticamente.

#### Sombras

Las sombras aparecen desde tres origenes: arriba (caen hacia abajo), izquierda (avanzan a la derecha) y derecha (avanzan a la izquierda). El origen se elige aleatoriamente con peso 50% arriba, 25% izquierda, 25% derecha. El tamano de cada sombra se elige aleatoriamente entre `SHADOW_MIN_W` y `SHADOW_MAX_W` de ancho, con alto fijo `SHADOW_H`. Las sombras desde arriba tienen posicion X aleatoria dentro del canvas. Las sombras laterales tienen posicion Y aleatoria. La velocidad de las sombras depende del nivel segun `SHADOW_SPEED_FORMULA`. Las sombras se eliminan cuando salen completamente del canvas.

#### Orbes de luz

Cada `ORB_SPAWN_INTERVAL` ms aparece un orbe de luz en una posicion aleatoria dentro del canvas (con margen de 40 px en cada borde). Solo puede haber un maximo de 3 orbes de luz simultaneos en pantalla. Los orbes de luz no se mueven. Un orbe desaparece si no se recoge en 8 segundos.

#### Orbe de resurreccion

Cuando una luciernaga muere y la otra sigue viva, aparece un orbe de resurreccion en una posicion aleatoria. El orbe es visible durante `RESURRECT_ORB_DURATION` ms. Si la luciernaga superviviente lo recoge dentro de `RESURRECT_WINDOW` ms, la luciernaga caida revive en la posicion espejo de la superviviente. Si no lo recoge a tiempo, la luciernaga muerta se pierde definitivamente (se resta una vida). No puede haber mas de un orbe de resurreccion a la vez.

#### Colision luciernaga-sombra

Cuando una sombra toca una luciernaga viva, esa luciernaga muere. Si la otra luciernaga esta viva, se inicia el mecanismo de resurreccion. Si ambas luciernagas estan muertas (la segunda muere mientras la primera esta en estado de resurreccion, o ambas tocan sombras en el mismo frame), se restan las vidas restantes de las muertas y se reinician ambas en su posicion inicial si quedan vidas. Si no quedan vidas, es fin de partida.

#### Colision luciernaga-orbe

Cualquiera de las dos luciernagas puede recoger orbes. Al recoger un orbe de luz se suma `ORB_POINTS` al score y se incrementa `orbsCollected`. Al alcanzar `ORBS_PER_LEVEL`, se sube de nivel, se suma `LEVEL_BONUS`, y se reinicia `orbsCollected` a 0. El nivel maximo es `MAX_LEVEL`; al alcanzarlo, el juego continua sin subir mas pero los orbes siguen puntuando.

#### Posiciones iniciales

La luciernaga L empieza en `(CANVAS_W * 0.25, CANVAS_H * 0.5)` = `(200, 300)`. La luciernaga R empieza en `(CANVAS_W * 0.75, CANVAS_H * 0.5)` = `(600, 300)`. Ambas empiezan vivas.

#### Fin de partida

Cuando `lives` llega a 0 y no queda ninguna luciernaga viva, el estado pasa a `"gameover"`. Se dibuja un overlay oscuro con el texto "FIN DE PARTIDA" centrado durante `GAME_OVER_DELAY` ms. Luego se emite `onGameOver(score)`.

### 8. Valores de integracion

- `onScore(score)`: se emite cada vez que `score` cambia.
- `onLives(lives)`: se emite cada vez que `lives` cambia.
- `onLevel(level)`: se emite cada vez que `level` cambia.
- `onGameOver(score)`: se emite una vez, `GAME_OVER_DELAY` ms despues de que `lives` llegue a 0.
- `restart()`: reinicia todo el estado interno a valores iniciales y emite `onScore(0)`, `onLives(4)`, `onLevel(1)`.
- `setPaused(paused)`: activa o desactiva la pausa externa. Al pausar se vacia `keys`. Al reanudar se reinicia `lastTime`.
- `destroy()`: cancela `requestAnimationFrame`, quita listeners de `keydown`, `keyup` y `visibilitychange`.

### 9. Convenciones

- El motor se instancia unicamente dentro de `useEffect` en el componente del reproductor.
- Sin `Math.random` ni acceso a `window` durante el render de React.
- `preventDefault` en `keydown` y `keyup` para las teclas de juego (flechas y WASD), salvo cuando el foco esta en `INPUT` o `TEXTAREA`.
- Pausa efectiva = `userPaused || hidden`.
- En `blur` se vacia `keys`.
- `dt` se limita a `DT_CAP` ms para evitar saltos tras pestanas inactivas.
- Los callbacks solo se emiten cuando el valor cambia respecto al anterior.

---

## Archivos que aparecen o cambian

| Archivo                                                | Estado   |
| ------------------------------------------------------ | -------- |
| `app/_games/luciernagas/constants.ts`                  | (nuevo)  |
| `app/_games/luciernagas/entities.ts`                   | (nuevo)  |
| `app/_games/luciernagas/utils.ts`                      | (nuevo)  |
| `app/_games/luciernagas/engine.ts`                     | (nuevo)  |
| `app/_games/registry.ts`                               | (cambia) |
| `app/_data/games.ts`                                   | (cambia) |
| `app/globals.css`                                      | (cambia) |
| `supabase/migrations/<timestamp>_seed_luciernagas.sql` | (nuevo)  |

---

## Plan de implementacion

1. Crear `app/_games/luciernagas/constants.ts` con todas las constantes numericas listadas en esta spec.
2. Crear `app/_games/luciernagas/entities.ts` con los tipos internos: `Firefly`, `Shadow`, `Orb`, `GameState`.
3. Crear `app/_games/luciernagas/utils.ts` con funciones puras: colision circulo-rectangulo, colision circulo-circulo, generacion de posicion aleatoria con margenes, calculo de posicion espejo, seleccion de origen de sombra.
4. Crear `app/_games/luciernagas/engine.ts` con `createLuciernagasGame`. Implementar el game loop con `requestAnimationFrame`, gestion de input, logica de movimiento espejo, spawn de sombras y orbes, deteccion de colisiones, mecanismo de resurreccion, transicion de niveles y fin de partida.
5. Registrar el juego en `app/_games/registry.ts` con la entrada descrita.
6. Anadir la entrada de `GAMES` al final de la lista en `app/_data/games.ts`.
7. Anadir la clase `.cover-luciernagas` en `app/globals.css` con un gradiente que evoque luciernagas sobre fondo oscuro (de `#0a0a1a` a `#003322` con destellos cyan).
8. Crear la migracion seed `supabase/migrations/<timestamp>_seed_luciernagas.sql`.
9. Verificar con el navegador que el juego aparece en la biblioteca, se puede jugar y guarda puntuaciones.

---

## Criterios de aceptacion

- [ ] El juego aparece en la biblioteca (`/biblioteca`) y en la pagina de detalle (`/juegos/luciernagas`).
- [ ] El reproductor carga el canvas 800x600 en `/juegos/luciernagas/jugar`.
- [ ] Las dos luciernagas se mueven en espejo: L con flechas/WASD, R replica invertido en X.
- [ ] Las sombras aparecen desde arriba, izquierda y derecha con la distribucion 50/25/25.
- [ ] La velocidad de las sombras y el intervalo de spawn cambian con el nivel segun las formulas.
- [ ] Los orbes de luz aparecen periodicamente y otorgan `ORB_POINTS` al recogerlos.
- [ ] Al recoger `ORBS_PER_LEVEL` orbes, sube el nivel y se otorga `LEVEL_BONUS`.
- [ ] Cuando una luciernaga muere, aparece un orbe de resurreccion.
- [ ] La luciernaga superviviente puede recoger el orbe de resurreccion dentro de 5 segundos para revivir a la otra.
- [ ] Si no se recoge el orbe de resurreccion a tiempo, se pierde una vida permanentemente.
- [ ] Si ambas luciernagas mueren, se reinician en posicion inicial si quedan vidas, o es fin de partida.
- [ ] El HUD muestra score, vidas y nivel actualizados en tiempo real.
- [ ] La pausa funciona con `setPaused` y `visibilitychange`.
- [ ] `restart()` reinicia todo el estado y emite callbacks con valores iniciales.
- [ ] `destroy()` cancela el loop y quita todos los listeners.
- [ ] El overlay de fin de partida se muestra 2 s antes de llamar a `onGameOver`.
- [ ] La puntuacion se guarda en Supabase al terminar la partida.
- [ ] La tabla de posiciones se muestra en `/juegos/luciernagas`.
- [ ] `npm run lint` pasa sin errores.
- [ ] `npm run build` completa sin errores.

---

## Decisiones tomadas y descartadas

**Si:** Movimiento espejo calculado (R.x = CANVAS_W - L.x, R.y = L.y) en cada frame.
**No:** Control independiente de cada luciernaga con teclas separadas. Se descarto porque duplica la complejidad de input sin aportar a la tematica de "gemelas".

**Si:** 4 vidas totales representando 2 por luciernaga.
**No:** Vidas independientes por luciernaga. Se descarto para simplificar el HUD y mantener coherencia con el sistema de vidas del resto de la plataforma.

**Si:** Orbe de resurreccion con ventana de 5 segundos.
**No:** Resurreccion automatica con penalizacion de puntos. Se descarto porque la mecanica de recoger el orbe bajo presion es mas interesante y coherente con el gameplay de esquivar y recoger.

**Si:** Sombras como rectangulos con movimiento lineal.
**No:** Sombras con movimiento sinusoidal o patrones complejos. Se descarto para la primera version; se puede iterar en una spec futura.

**Si:** Tres origenes de sombras (arriba, izquierda, derecha) sin sombras desde abajo.
**No:** Sombras desde las cuatro direcciones. Se descarto porque las luciernagas necesitan espacio para maniobrar hacia abajo como zona segura temporal.

**Si:** Maximo 3 orbes de luz simultaneos.
**No:** Sin limite de orbes. Se descarto para evitar que la pantalla se llene de orbes y el juego pierda tension.

---

## Riesgos identificados

| Riesgo                                                                | Probabilidad | Impacto | Mitigacion                                                                                                                               |
| --------------------------------------------------------------------- | ------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| La mecanica espejo resulta confusa para el jugador                    | Media        | Alto    | La descripcion larga y los controles en el HUD lo explican. Se puede anadir un breve tutorial visual en una spec futura.                 |
| Las sombras laterales son dificiles de esquivar con movimiento espejo | Media        | Medio   | Ajustar el peso de spawn lateral (25%) y la velocidad base. Las constantes son faciles de rebalancear.                                   |
| El orbe de resurreccion no es visible entre las sombras               | Baja         | Medio   | Usar color rosa intenso (`#ff44aa`) con alto contraste contra el fondo oscuro y las sombras purpura.                                     |
| La dificultad escala demasiado rapido o demasiado lento               | Media        | Medio   | Las formulas de velocidad e intervalo de spawn permiten ajuste fino cambiando `SHADOW_SPEED_INCREMENT` y `SHADOW_SPAWN_DECREMENT`.       |
| El jugador no entiende que debe recoger el orbe de resurreccion       | Baja         | Alto    | El orbe de resurreccion tiene un color unico (rosa) distinto a los orbes normales (amarillo) y aparece solo cuando una luciernaga muere. |

---

## Lo que no esta en esta spec

- Tutorial interactivo o pantalla de instrucciones animada.
- Efectos de sonido y musica.
- Power-ups adicionales (escudo, ralentizar sombras, bomba de area).
- Modo cooperativo con dos jugadores.
- Controles tactiles para movil.
- Particulas avanzadas o efectos de trail para las luciernagas.
- Sistema de logros o medallas.
- Variantes de sombras con comportamientos especiales (perseguir, dividirse).
- Tabla de puntuaciones filtrada por nivel alcanzado.
