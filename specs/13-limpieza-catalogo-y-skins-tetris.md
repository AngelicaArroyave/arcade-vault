# SPEC 13 — Limpieza del catálogo y skins de Tetris

> **Status:** Implementado
> **Depends on:** SPEC 06, SPEC 07, SPEC 12 (infraestructura de skins en `app/_games/skins.ts`, ya usada por asteroides, arkanoid, snake y frogger)
> **Date:** 2026-12-11
> **Objective:** Dejar en el catálogo solo los juegos que existen en base de datos (retirando los 8 simulados) y añadir a Tetris las skins classic, neon y retro con cambio en caliente, igual que los demás juegos reales.

---

## Por qué existe esta spec

Dos cambios independientes que se agrupan por ser pequeños y tocar áreas distintas (catálogo/CSS frente a `app/_games/tetris/`).

**Limpieza.** `GAMES` tiene 13 entradas, pero solo 5 existen en la tabla `games` de Supabase (`asteroides` en la migración inicial; `tetris`, `arkanoid`, `snake` y `frogger` en sus migraciones `seed_*`). Los otros 8 son simulados (`bloque-buster`, `caida`, `serpentina`, `gloton`, `invasores`, `rocas`, `ranaria`, `duelo-pixel`): no tienen leaderboard real ni motor y confunden el catálogo.

Hallazgo que condiciona el alcance: `references/implemented-games.md` está desactualizado. Lista 4 juegos y omite **Frogger**, que está en base de datos, en `REAL_GAMES` y con skins (SPEC 12). El usuario decidió conservarlo y actualizar la guía. Los juegos que se conservan son 5: `asteroides`, `tetris`, `arkanoid`, `snake`, `frogger`.

**Skins.** `references/game-with-themes.md` marca Tetris sin cobertura. Hoy `createTetrisGame` ignora `skinId` y `setSkin` es un no-op; el selector de skin de `game-player.tsx` ya es genérico, así que solo falta el soporte en el motor. Ojo con SPEC 12: el motor de Tetris deja de dibujar en pausa (`frozenDrawn`), por lo que un cambio de skin en pausa debe forzar un redibujo.

## Alcance

**Dentro:**

- Quitar de `GAMES` (`app/_data/games.ts`) las 8 entradas simuladas. Quedan 5, en este orden: `asteroides`, `tetris`, `arkanoid`, `snake`, `frogger`.
- Quitar de `app/globals.css` los estilos de portada que solo usaban los juegos retirados: `.cover-bricks`, `.cover-tetro`, `.cover-glot`, `.cover-invaders`, `.cover-rocas`, `.cover-rana`, `.cover-duelo` (con sus `::before`/`::after`) y los `@keyframes` que queden sin uso. Se conservan `.cover-bg`, `.cover-asteroides`, `.cover-tetris`, `.cover-arkanoid`, `.cover-snake` (la usaba también `serpentina`, pero `snake` la sigue usando) y `.cover-frogger`.
- Coherencia de datos de la landing (`app/_data/home.ts`), que cita juegos retirados: `HOME_STATS` deja de decir `12+ JUEGOS` y `RECENT_SCORES` solo menciona los 5 juegos conservados.
- Las URLs `/juegos/<id>` y `/juegos/<id>/jugar` de los 8 juegos retirados pasan a responder 404 (`not-found.tsx`), sin código nuevo: salen de `generateStaticParams`/`GAMES.find`.
- Skins `classic`, `neon` y `retro` en Tetris con `setSkin` en caliente: nuevo `app/_games/tetris/skins.ts`, `createTetrisGame(canvas, cb, skinId?)`, colores de piezas y paleta de UI leídos de la skin activa.
- Classic conserva el aspecto actual (paleta `COLORS` y constantes `COLOR_*` de hoy). Neon y retro siguen el lenguaje de snake/frogger (neón: fondo `#0a0a0f`, cian/magenta/lima saturados; retro: ocres/oliva apagados sobre `#1a1a0a`).
- Documentación: actualizar `references/implemented-games.md` (añadir Frogger), `references/game-with-themes.md` (fila de Tetris) y `CLAUDE.md` (catálogo de 5 entradas, `slice(0, 6)` muestra todos, cobertura de skins).

**Fuera de alcance (specs futuras):**

- Borrar nada en Supabase (no hay filas de los juegos retirados: `games` y `scores` no cambian; no hay migración).
- Eliminar el código del ticker de puntuación falsa de `game-player.tsx` (juegos simulados). Se deja por si se añaden juegos simulados más adelante; queda sin uso mientras `GAMES` solo tenga juegos reales (decisión del usuario).
- Redirecciones o página específica para las URLs de juegos retirados (basta el 404 genérico).
- Cambiar el selector de skin, su persistencia (`av_skin_<id>` en `localStorage`) o `skins.ts` compartido.
- Cambios de reglas, velocidades, puntuaciones, controles o disposición del tablero de Tetris; controles táctiles (SPEC 10/11).
- Texturas o sprites nuevos para Tetris: las skins son solo colores y efectos de Canvas 2D.
- Tests automatizados.
- Reordenar o rediseñar la home más allá de los textos/datos citados arriba.

## Rutas

Sin rutas nuevas. Efecto sobre rutas existentes:

- `/biblioteca`, `/`, `/salon`, `/juegos/[id]`, `/juegos/[id]/jugar`: pasan a listar/generar solo 5 juegos.
- `/juegos/<id retirado>` y `/juegos/<id retirado>/jugar`: 404.

## Modelo de datos

Sin datos nuevos en Supabase ni `localStorage` (la clave `av_skin_tetris` ya la crea el reproductor).

Nuevo tipo de skin de Tetris, siguiendo el patrón de `snake/skins.ts` y `frogger/skins.ts`:

```ts
// app/_games/tetris/skins.ts
import type { GameSkin, SkinId } from "../skins";

export type TetrisColors = GameSkin<{
  board: string; // fondo del tablero (hoy COLOR_BOARD)
  grid: string; // líneas de la cuadrícula (hoy COLOR_GRID)
  label: string; // etiquetas SCORE/LINES/LEVEL/NEXT (hoy COLOR_LABEL)
  pieces: (string | null)[]; // índice de pieza → color; 0 = vacío, 8 = N (anillo 3×3)
  blockHighlight: string; // brillo interior del bloque (hoy rgba(255,255,255,0.12))
}>;

export const SKINS: Record<SkinId, TetrisColors>; // classic | neon | retro
```

Equivalencias con el contrato base: `background` = hoy `COLOR_BG`, `text` = `COLOR_TEXT`, `textDim` = `COLOR_LABEL`, `overlay` = el velo de pausa/game over (`rgba(0,0,0,0.6)` hoy), `accent` = color de los títulos de overlay. Classic reproduce los valores actuales de `constants.ts`: `COLORS` pasa a ser `SKINS.classic.pieces`, y `COLOR_BG/BOARD/GRID/TEXT/LABEL` salen de `constants.ts` cuando ya nadie los importe.

Cambios de datos de `GAMES`: `Game[]` pierde 8 elementos; el tipo `Game` no cambia.

## Archivos que aparecen o cambian

```
app/_data/games.ts                  (cambia: se quitan las 8 entradas simuladas)
app/_data/home.ts                   (cambia: HOME_STATS y RECENT_SCORES sin juegos retirados)
app/globals.css                     (cambia: se quitan las portadas y keyframes huérfanos)
app/_games/tetris/skins.ts          (nuevo: tipo TetrisColors y SKINS classic/neon/retro)
app/_games/tetris/constants.ts      (cambia: COLORS y COLOR_* migran a skins.ts)
app/_games/tetris/entities.ts       (cambia: drawBlock recibe color/brillo de la skin)
app/_games/tetris/engine.ts         (cambia: acepta skinId, setSkin real, fuerza redibujo en pausa)
app/_games/registry.ts              (sin cambio esperado: create ya admite skinId?)
references/implemented-games.md     (cambia: añade Frogger)
references/game-with-themes.md      (cambia: fila de Tetris ✅)
CLAUDE.md                           (cambia: catálogo de 5, cobertura de skins)
```

No cambian: `app/_games/types.ts`, `app/_games/skins.ts`, `game-player.tsx`, `game-canvas.tsx`, `touch-controls.tsx`, migraciones de Supabase, `app/_lib/*`. Nada de `references/` se importa en `app/`.

## Plan de implementación

Antes del paso 1, leer `node_modules/next/dist/docs/01-app/` solo si algún cambio toca rutas; aplicar la skill `frontend-design` en el paso 5 para mantener coherencia neón/CRT.

**Bloque A — Limpieza del catálogo**

1. **Quitar entradas simuladas.** Borrar de `GAMES` las 8 entradas retiradas. Verificar: `npm run lint` y `npm run build` pasan; `/biblioteca` y `/` muestran 5 juegos; el filtro por categoría no queda con categorías vacías rotas (`VERSUS` queda sin juegos: ver riesgos).
2. **Datos de la landing.** Ajustar `HOME_STATS` (`12+` → `5`, mismo rótulo) y reescribir `RECENT_SCORES` con solo juegos conservados. Verificar: la home no menciona ningún juego retirado.
3. **Portadas huérfanas.** Quitar de `globals.css` las portadas y `@keyframes` que ya nadie referencia (buscar cada nombre con `grep` antes de borrarlo). Verificar: `grep -rE "cover-(bricks|tetro|glot|invaders|rocas|rana|duelo)" app` sin resultados; las portadas de los 5 juegos conservados se ven igual.
4. **404 de URLs retiradas.** Comprobar `/juegos/serpentina` y `/juegos/serpentina/jugar` (y resto). Verificar: devuelven `not-found.tsx`, sin error de build.

**Bloque B — Skins de Tetris**

5. **Paleta y tipo.** Crear `tetris/skins.ts` con `TetrisColors` y las 3 skins; classic con los valores actuales. Neon y retro con las 8 piezas bien distinguibles entre sí (la `N` incluida). Verificar: `npm run lint` pasa; classic renderiza idéntico al actual.
6. **Dibujo con skin.** En `entities.ts` y `engine.ts`, sustituir `COLORS`/`COLOR_*` por la skin activa (variable `colors`, como en frogger). Neon puede usar brillo con `shadowBlur`/`ctx.filter` solo si la medición de SPEC 12 sigue cumpliéndose; si no, solo color. Mantener `ctx.font` y trabajo por frame sin asignaciones nuevas. Verificar: las 3 skins se ven bien en tablero, panel izquierdo, NEXT y overlays de pausa/game over.
7. **`setSkin` en caliente.** Aceptar `skinId` en `createTetrisGame(canvas, cb, skinId = "classic")` e implementar `setSkin(id)`: cambia `colors` y pone `frozenDrawn = false` para redibujar aunque el juego esté en pausa o game over. Verificar: cambiar de skin jugando y en pausa actualiza el canvas al instante sin reiniciar ni perder la partida; la skin elegida persiste al recargar.
8. **Registro de skins.** Marcar Tetris en `references/game-with-themes.md` (fecha, notas) y confirmar que `registry.ts` no requiere cambios.

**Cierre**

9. **Documentación.** Añadir Frogger a `references/implemented-games.md`; actualizar `CLAUDE.md` (catálogo de 5 entradas, sección Games y Agents si cita 12). Verificar: ambos coinciden con `GAMES`, `REAL_GAMES` y las migraciones.

## Criterios de aceptación

Base:

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores ni warnings de hidratación en `/`, `/biblioteca`, `/salon` y `/juegos/<id>/jugar` de los 5 juegos.
- [ ] `grep -r "references/" app`, `grep -r "av_scores" app` y `grep -r "service_role" app` no devuelven resultados.
- [ ] El diff no toca `types.ts`, `app/_games/skins.ts`, `game-player.tsx`, `game-canvas.tsx`, `touch-controls.tsx`, migraciones ni reglas/velocidades de ningún juego.

Limpieza del catálogo:

- [ ] `GAMES` tiene exactamente 5 entradas con ids `asteroides`, `tetris`, `arkanoid`, `snake`, `frogger`, y todas existen en la tabla `games` de Supabase.
- [ ] `grep -rE "bloque-buster|caida|serpentina|gloton|invasores|rocas|ranaria|duelo-pixel" app` no devuelve resultados.
- [ ] `grep -rE "cover-(bricks|tetro|glot|invaders|rocas|rana|duelo)" app` no devuelve resultados, y no quedan `@keyframes` sin referencia que viniesen de esas portadas.
- [ ] La home, `/biblioteca` y `/salon` muestran los 5 juegos con su portada correcta (las 5 portadas se ven igual que antes).
- [ ] `/juegos/serpentina`, `/juegos/caida` y `/juegos/serpentina/jugar` devuelven la página 404.
- [ ] La home no dice `12+ JUEGOS` ni cita ningún juego retirado.
- [ ] El leaderboard y las estadísticas de los 5 juegos siguen cargando (sin cambios en Supabase).

Skins de Tetris:

- [ ] El selector de skin de `/juegos/tetris/jugar` ofrece classic, neon y retro, y cambia el aspecto del canvas al instante sin reiniciar la partida.
- [ ] Classic es visualmente idéntico al Tetris actual (captura antes/después equivalente).
- [ ] Neon y retro cambian fondo, tablero, cuadrícula, bloques de las 8 piezas, paneles SCORE/LINES/LEVEL/NEXT y overlays de pausa/game over, con las 8 piezas distinguibles entre sí.
- [ ] Cambiar de skin con la partida en pausa o en game over actualiza el canvas (no queda congelado con la skin anterior).
- [ ] La skin elegida persiste al recargar (`av_skin_tetris`) y no afecta a la de otros juegos.
- [ ] Tetris conserva controles, puntuación, niveles, pausa, game over, JUGAR DE NUEVO y controles táctiles; el motor sigue sin dibujar en bucle cuando está congelado.
- [ ] Rendimiento: Tetris no empeora más de 5 % frente a la medición de SPEC 12 con ninguna de las 3 skins.

Documentación:

- [ ] `references/implemented-games.md` lista los 5 juegos (incluido Frogger) y `references/game-with-themes.md` marca Tetris con las 3 skins.
- [ ] `CLAUDE.md` describe 5 entradas en `GAMES` y ya no dice 12.

## Decisiones tomadas y descartadas

- **Sí:** conservar Frogger y actualizar `implemented-games.md`. **No:** seguir la guía al pie de la letra: Frogger está en base de datos, es jugable y tiene skins; la guía estaba desactualizada.
- **Sí:** el criterio de "juego implementado" es existir en la tabla `games` de Supabase (más motor real en `REAL_GAMES`). **No:** quitar juegos reales por no figurar en un documento.
- **Sí:** eliminar solo del catálogo y de las portadas. **No:** borrar el ticker simulado de `game-player.tsx` (decisión del usuario): queda código sin uso hasta que haya juegos simulados otra vez.
- **Sí:** sin migración ni cambios en Supabase: los juegos retirados nunca tuvieron fila.
- **Sí:** las URLs retiradas dan el 404 genérico. **No:** redirecciones; no hay tráfico real que preservar y añade rutas.
- **Sí:** ajustar `HOME_STATS` y `RECENT_SCORES` porque citan juegos que ya no existen; dejarlos sería publicar datos contradictorios. Son datos de muestra (no vienen de Supabase).
- **Sí:** `slice(0, 6)` en la home se deja como está: con 5 juegos los muestra todos. **No:** tocar la home por eso.
- **Sí:** classic = colores actuales de Tetris (decisión del usuario). **No:** pasar classic a la paleta Tetris Guideline: cambiaría el aspecto actual del juego.
- **Sí:** una sola spec en dos bloques (decisión del usuario), con rama única `spec-13-limpieza-catalogo-y-skins-tetris` (`AutoCreateBranch: true`).
- **Sí:** skins solo con colores y efectos de Canvas 2D; **No:** sprites nuevos para Tetris.
- **Sí:** reutilizar la infraestructura compartida (`skins.ts`, selector del reproductor, `localStorage`). **No:** tocarla; el contrato `GameEngine` ya incluye `setSkin`.

## Riesgos identificados

| Riesgo                                                                                      | Mitigación                                                                                                         |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| El motor deja de dibujar en pausa (SPEC 12) y el cambio de skin no se ve                    | `setSkin` pone `frozenDrawn = false`; criterio de aceptación específico                                            |
| Borrar un `@keyframes` o clase de portada que usa otro juego o componente                   | `grep` de cada nombre antes de borrar; `cover-snake` se conserva; capturas de las 5 portadas                       |
| La categoría `VERSUS` queda sin juegos y el filtro de la biblioteca muestra un estado vacío | Comprobar en el paso 1; si se ve mal, se avisa antes de quitar la categoría (ajuste mínimo de `CATS`, no se asume) |
| Efectos de neón en Tetris (`shadowBlur`) penalizan móviles lentos                           | Priorizar color sobre brillo; medir contra SPEC 12; si empeora más de 5 %, solo color                              |
| Constantes `COLOR_*` y `COLORS` importadas desde otros archivos al migrar                   | `grep` de usos antes de moverlas; `npm run build` valida que no quede ningún import roto                           |
| Colores de neón/retro hacen indistinguibles dos piezas                                      | Criterio de aceptación: las 8 piezas distinguibles; revisión por captura de las 3 skins                            |
| `CLAUDE.md` o la guía quedan desactualizados otra vez                                       | Paso 9 los contrasta con `GAMES`, `REAL_GAMES` y las migraciones                                                   |

## Lo que **no** está en esta spec

- Borrar o migrar datos en Supabase.
- Eliminar el ticker de puntuación simulada del reproductor.
- Redirecciones o páginas específicas para juegos retirados.
- Rediseño de la home, la biblioteca o las categorías.
- Cambios de reglas, controles o sprites de Tetris.
- Nuevos juegos reales o simulados.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
