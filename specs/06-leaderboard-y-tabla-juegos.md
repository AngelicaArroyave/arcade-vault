# SPEC 06 — Tabla de juegos y leaderboard real en Supabase

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 04, SPEC 05
> **Date:** 2026-12-02
> **Objective:** Crear en Supabase las tablas `games` (solo `asteroides`) y `scores`, y que el modal de fin de partida guarde en ellas y el salón y el detalle del juego muestren el leaderboard real.

---

## Por qué existe esta spec

SPEC 04 dejó la conexión a Supabase sin esquema. SPEC 05 dejó `asteroides` como único juego real, pero su puntuación sigue yendo a `localStorage["av_scores"]` (solo escritura) y el salón y el detalle muestran datos falsos de `seededScores`. Esta spec crea el primer esquema y conecta el único juego real de punta a punta. No hay autenticación: el autor de una puntuación es un nombre libre.

Hoy `list_tables` del proyecto devuelve vacío: no hay tablas.

## Alcance

**Dentro:**

- Migración SQL con las tablas `games` y `scores`, índice, RLS y `CHECK`. La migración siembra una sola fila en `games`: `asteroides`.
- La migración se guarda en `supabase/migrations/` y se aplica con `apply_migration` del MCP de Supabase.
- Módulo servidor `app/_lib/scores.ts` con las lecturas: top N de un juego y estadísticas (`plays`, `best`).
- Modal FIN DEL JUEGO (`game-player.tsx`): para `asteroides`, GUARDAR PUNTUACIÓN inserta en `scores` con el cliente de navegador, con estado de error y reintento. Deja de escribir `av_scores`.
- Salón (`/salon`): lee de Supabase y muestra solo los juegos presentes en `games` (1 tab: ASTEROIDES). Podio de 3 y tabla de hasta 12 filas. Estado vacío cuando no hay puntuaciones.
- Detalle (`/juegos/asteroides`): leaderboard de hasta 10 filas y "Partidas" y "Mejor global" reales. Estado vacío cuando no hay puntuaciones.
- Eliminar `app/_data/scores.ts` (`seededScores`) y la fila "TU MEJOR MARCA" del salón (depende de identidad real).
- Actualizar `CLAUDE.md` (la nota sobre `av_scores`).

**Fuera de alcance (specs futuras):**

- Autenticación real y `user_id` en `scores`. El autor es un nombre libre.
- Pasar el catálogo completo (`app/_data/games.ts`) a la base de datos. Biblioteca, home y tarjetas siguen leyendo `games.ts`.
- Puntuación real para los otros 8 juegos: siguen simulados y no guardan puntuación.
- `best` y `plays` reales en las tarjetas de biblioteca y home (siguen mock).
- Anti-trampa, Route Handler con rate limit y validación de la partida en servidor.
- Tipos `Database` generados.
- Realtime y actualización en vivo del salón.
- Paginación, filtros por fecha o ranking semanal.
- Migrar o importar lo que haya en `av_scores` de `localStorage`.
- Tests automatizados.

## Rutas

Sin rutas nuevas. Cambian `/salon` y `/juegos/[id]`.

## Modelo de datos

```sql
-- supabase/migrations/<timestamp>_games_and_scores.sql
create table public.games (
  id         text primary key,          -- mismo id que app/_data/games.ts
  title      text not null,
  created_at timestamptz not null default now()
);

create table public.scores (
  id          uuid primary key default gen_random_uuid(),
  game_id     text not null references public.games (id),
  player_name text not null check (char_length(player_name) between 1 and 20),
  score       integer not null check (score between 0 and 1000000),
  created_at  timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc, created_at);

insert into public.games (id, title) values ('asteroides', 'ASTEROIDES');
```

RLS (activada en ambas tablas):

| Tabla    | Operación | Rol                     | Política            |
| -------- | --------- | ----------------------- | ------------------- |
| `games`  | `select`  | `anon`, `authenticated` | `using (true)`      |
| `scores` | `select`  | `anon`, `authenticated` | `using (true)`      |
| `scores` | `insert`  | `anon`, `authenticated` | `with check (true)` |

Sin políticas de `update` ni `delete`: nadie los puede hacer con la llave publicable. Sin `insert` en `games`: el catálogo se cambia solo con migraciones.

Firmas del módulo de lectura (solo servidor, usa `app/_lib/supabase/server.ts`):

```ts
// app/_lib/scores.ts
export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string;
};
export type GameStats = { plays: number; best: number };

export async function getHallGames(): Promise<{ id: string; title: string }[]>;
export async function getTopScores(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]>;
export async function getGameStats(gameId: string): Promise<GameStats>; // 0 y 0 si no hay filas
```

Convenciones:

- Orden del ranking: `score` descendente y, a igualdad, `created_at` ascendente (gana quien llegó primero). `rank` se calcula al leer (posición 1..N), no se guarda.
- `date` se formatea `dd/mm/aaaa` en `es-ES`, como el salón actual.
- `player_name` se envía recortado (`trim`). El campo de nombre del modal limita a 20 caracteres (`maxLength`).
- El nombre por defecto sigue siendo el de la sesión mock (`user.name`) o `INVITADO`.
- La escritura usa el cliente de navegador (`app/_lib/supabase/client.ts`) y la lectura el de servidor; ninguna lectura corre en un componente client.
- Las páginas que leen de Supabase son dinámicas dentro de `<Suspense>` (requisito de `cacheComponents` al usar `cookies()`). Ninguna lectura se cachea: tras guardar, el salón y el detalle muestran la nueva fila al recargar.
- Las claves `av_scores` y `av_user`: `av_scores` deja de usarse; `av_user` no cambia.
- El salón y el detalle no importan `GAMES` para decidir qué tabs mostrar: el salón usa `getHallGames()`. El detalle usa `GAMES` para el contenido del juego y `getTopScores` solo si el id existe en `games`.

## Archivos que aparecen o cambian

```
supabase/migrations/<timestamp>_games_and_scores.sql   (nuevo)
app/_lib/scores.ts                                      (nuevo, solo servidor)
app/_components/game-player.tsx                         (cambia: guardar en Supabase solo para "asteroides")
app/_components/hall-browser.tsx                        (cambia: recibe datos por props; sin mock ni "TU MEJOR MARCA")
app/salon/page.tsx                                      (cambia: lee con getHallGames/getTopScores dentro de Suspense)
app/juegos/[id]/page.tsx                                (cambia: leaderboard y stats reales para asteroides)
app/_components/leaderboard.tsx                         (cambia solo si hace falta para el estado vacío)
app/_data/scores.ts                                     (se elimina)
CLAUDE.md                                               (cambia: nota de av_scores)
```

`app/_data/games.ts`, `app/_lib/supabase/*` y `app/api/supabase/health/route.ts` no cambian.

## Plan de implementación

Antes del paso 1, leer en `node_modules/next/dist/docs/01-app/` las guías de `cacheComponents`, `Suspense` y datos dinámicos con `cookies()`, y `search_docs` del MCP de Supabase para RLS y `insert` desde `@supabase/ssr`.

1. Escribir `supabase/migrations/<timestamp>_games_and_scores.sql` con el modelo de datos y aplicarla con `apply_migration`. Verificar: `list_tables` muestra `games` y `scores` con RLS activa; `select * from games` devuelve solo `asteroides`; `get_advisors` (security) no marca las tablas sin RLS.
2. Crear `app/_lib/scores.ts` con `getHallGames`, `getTopScores` y `getGameStats`. Verificar: `npm run lint` y `npm run build` pasan.
3. Cambiar `/salon` y `hall-browser.tsx` para leer datos reales (1 tab, podio, tabla, estado vacío) y quitar `seededScores` y "TU MEJOR MARCA". Verificar: `/salon` responde 200 con el estado vacío si `scores` está vacía.
4. Cambiar `/juegos/[id]/page.tsx` para usar `getTopScores` y `getGameStats` en `asteroides` (leaderboard de 10, "Partidas" y "Mejor global" reales) y mantener mock para los demás juegos (sin leaderboard falso: estado vacío). Eliminar `app/_data/scores.ts`. Verificar: `npm run build` pasa y `grep -r "seededScores" app` no devuelve resultados.
5. Cambiar `game-player.tsx`: para `asteroides`, GUARDAR PUNTUACIÓN hace `insert` en `scores` con estado "guardando", error con reintento y "PUNTUACIÓN GUARDADA" al terminar; para los otros 8 juegos el modal no muestra GUARDAR PUNTUACIÓN. Quitar `saveScore` y `SCORES_KEY`. Verificar: jugar una partida, guardar y comprobar la fila con `execute_sql`.
6. Actualizar `CLAUDE.md` (la mención de `av_scores`) y revisar el responsive a 375 px del salón con podio y 12 filas. Verificar: `npm run lint` y `npm run build` pasan.

## Criterios de aceptación

- [x] `npm run lint` y `npm run build` terminan sin errores.
- [x] `list_tables` muestra `games` y `scores` con RLS activa, y `get_advisors` (security) no reporta tablas sin RLS.
- [x] `select id from games` devuelve exactamente una fila: `asteroides`.
- [x] Con la llave publicable, un `insert` en `scores` válido funciona; `update` y `delete` sobre `scores` y `insert` en `games` son rechazados.
- [x] Un `insert` con `score = -1`, `score = 1000001`, `player_name` vacío, `player_name` de 21 caracteres o `game_id` inexistente falla.
- [x] Con `scores` vacía, `/salon` responde 200 con una sola tab ASTEROIDES y un estado vacío; no hay podio ni filas inventadas.
- [x] Tras guardar 3 puntuaciones distintas, `/salon` muestra el podio y la tabla ordenados de mayor a menor, con nombre, puntuación y fecha `dd/mm/aaaa` correctos.
- [x] Dos puntuaciones iguales se ordenan con la más antigua primero.
- [x] La tabla del salón muestra como máximo 12 filas y el detalle como máximo 10.
- [x] `/juegos/asteroides` muestra el leaderboard real y "Partidas" igual al número de filas de `scores` y "Mejor global" igual a su `max(score)` (0 y 0 si está vacía).
- [x] `/juegos/rocas` y el resto de juegos simulados responden 200, conservan `plays` y `best` mock y muestran el leaderboard vacío, sin datos inventados.
- [x] En `/juegos/asteroides/jugar`, GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'asteroides'`, el nombre y la puntuación del modal, y muestra "PUNTUACIÓN GUARDADA".
- [x] Si falla la inserción (por ejemplo, sin red), el modal muestra un mensaje de error y permite reintentar sin perder el nombre ni la puntuación.
- [x] El botón GUARDAR PUNTUACIÓN no se puede pulsar dos veces mientras se guarda (una sola fila por clic).
- [x] En `/juegos/caida/jugar` (y los demás simulados) el modal FIN DEL JUEGO no ofrece GUARDAR PUNTUACIÓN.
- [x] `localStorage["av_scores"]` no se crea ni se modifica al guardar; `av_user` conserva su comportamiento.
- [x] `grep -r "seededScores\|av_scores" app` no devuelve resultados.
- [x] `grep -r "service_role" app` no devuelve resultados.
- [x] `/`, `/biblioteca`, `/auth` y `/acerca-de` responden 200 y su contenido no cambia respecto a SPEC 05.
- [x] El salón a 375 px no tiene scroll horizontal.
- [x] La consola del navegador no muestra errores ni warnings de hidratación en `/salon`, `/juegos/asteroides` y `/juegos/asteroides/jugar`.
- [x] `CLAUDE.md` ya no describe `av_scores` como en uso.

## Decisiones tomadas y descartadas

- **Sí:** tabla `games` con solo `asteroides`, como referencia de las puntuaciones. Decisión del usuario: la tabla mantiene los juegos que realmente existen. **No:** sembrar los 9 juegos; los 8 simulados no tienen puntuación real.
- **Sí:** `games.ts` sigue siendo el catálogo de la UI. La tabla es la fuente del leaderboard, no del catálogo. **No:** mover biblioteca y home a la base de datos; cambia todas las pantallas y no se pidió.
- **Sí:** autor como nombre libre, sin autenticación. Decisión del usuario. **No:** esperar a la spec de auth, que bloquearía esta; **No:** `signInAnonymously`, que toca auth sin necesidad.
- **Sí:** RLS con `select`/`insert` abiertos y `CHECK` de rango en `score` y largo en `player_name`. Decisión del usuario: sin auth no hay forma de restringir más. **No:** Route Handler con rate limit; infraestructura que no se pidió. **No:** RLS sin límites; admite basura.
- **Sí:** riesgo aceptado: cualquiera puede insertar una puntuación falsa con la llave publicable. Se resuelve en una spec posterior con auth o validación en servidor.
- **Sí:** el salón muestra solo los juegos de `games` (1 tab). Decisión del usuario. **No:** mantener 9 tabs con mock; mezclaría datos reales y falsos.
- **Sí:** el modal solo guarda para `asteroides`; los 8 simulados no ofrecen GUARDAR. Una puntuación simulada no merece estar en una base de datos real. **No:** guardar puntuaciones de juegos que no están en `games`; la FK lo rechazaría.
- **Sí:** guardar solo en Supabase y retirar `av_scores`. Decisión del usuario. Un único destino evita datos divergentes. **No:** guardar en ambos; **No:** migrar lo que ya haya en `av_scores`; son datos de prueba.
- **Sí:** `plays` y `best` reales solo en el detalle de `asteroides`; las tarjetas siguen con mock. Decisión del usuario. **No:** hacer dinámicas las tarjetas de biblioteca y home; más lecturas y complejidad con `cacheComponents`.
- **Sí:** el detalle de los juegos simulados muestra el leaderboard vacío, no datos inventados. **No:** conservar `seededScores`; mantener números falsos junto a números reales confunde.
- **Sí:** quitar "TU MEJOR MARCA" del salón. Sin identidad real no hay forma honesta de calcularla. **No:** buscar por `user.name` de la sesión mock; cualquiera puede escribir cualquier nombre.
- **Sí:** lecturas con el cliente de servidor, dinámicas y sin caché; escritura con el cliente de navegador. Cumple SPEC 04 (cliente por petición) y deja el ranking siempre fresco. **No:** `use cache` para el ranking; mostraría datos viejos tras guardar. **No:** lecturas desde componentes client; duplican el cliente y exponen consultas.
- **Sí:** `rank` calculado al leer y desempate por `created_at`. **No:** columna `rank`; se desactualiza.
- **Sí:** migración versionada en `supabase/migrations/` y aplicada con el MCP. Deja el esquema en el repo y reproducible. (SPEC 04 la dejó fuera porque no había esquema.) **No:** crear tablas solo desde el panel; sin rastro en git.
- **Sí:** `id text` en `games`, igual que `games.ts`. Evita mapear identificadores. **No:** `uuid` en `games`; obliga a traducir ids.
- **Sí:** sin tipos `Database` generados. Dos tablas pequeñas se tipan a mano en `scores.ts`. **No:** `generate_typescript_types` ahora; se evalúa cuando crezca el esquema.

## Riesgos identificados

| Riesgo                                                                           | Mitigación                                                                                                                            |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Cualquiera puede insertar puntuaciones falsas con la llave publicable            | Riesgo aceptado y documentado. `CHECK` limita rango y largo; anti-trampa va en una spec con auth o validación en servidor.            |
| Spam o nombres ofensivos en un leaderboard público                               | Sin moderación en esta spec; como `delete` no está permitido por RLS, se limpia con migración o desde el panel de Supabase.           |
| `cookies()` en páginas con `cacheComponents` rompe el build si no hay `Suspense` | Leer la guía antes del paso 3; cada lectura vive dentro de `<Suspense>` con un fallback.                                              |
| Hydration mismatch al formatear fechas con la zona horaria del navegador         | Formatear en servidor (`getTopScores` devuelve `date` ya como texto) con zona horaria fija.                                           |
| Doble clic crea filas duplicadas                                                 | Estado "guardando" que deshabilita el botón; criterio de aceptación explícito.                                                        |
| Fallo de red o de Supabase al guardar pierde la puntuación                       | El modal conserva nombre y puntuación y permite reintentar; no se guarda nada en `localStorage`.                                      |
| Fallo de Supabase al leer deja el salón o el detalle sin datos                   | Las lecturas capturan el error y la página muestra un mensaje de "no se pudo cargar" en lugar de romper; no se muestran datos falsos. |
| Quitar `seededScores` deja imports rotos                                         | `grep -r "seededScores" app` como criterio de aceptación y `npm run build` en el paso 4.                                              |
| Rol `anon` sin `grant` explícito en tablas nuevas                                | La migración incluye `grant select` (y `insert` en `scores`) a `anon` y `authenticated`; criterio de aceptación de `insert`.          |

## Lo que **no** está en esta spec

- Autenticación real, `user_id` en `scores` y sustitución de `av_user`.
- Pasar el catálogo completo o las tarjetas de biblioteca y home a la base de datos.
- Puntuaciones reales para los otros 8 juegos.
- Anti-trampa, rate limit y moderación.
- Tipos `Database` generados, Realtime y paginación.
- Migración de datos de `av_scores`.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
