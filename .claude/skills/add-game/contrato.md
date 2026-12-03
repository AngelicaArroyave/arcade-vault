# Contrato técnico de un juego en Arcade Vault

Lo que toda spec de `/add-game` debe exigir. Sale de lo implementado en SPEC 05 (motor y reproductor) y SPEC 06 (leaderboard). `<id>` es el id del catálogo (kebab-case); `<Nombre>` es su versión PascalCase.

## 1. Motor

Archivo: `app/_games/<id>/engine.ts`. Módulos de apoyo, como en `app/_games/asteroids/`: `constants.ts`, `utils.ts`, `entities.ts`.

```ts
export function create<Nombre>Game(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

Tipos genéricos en `app/_games/types.ts`:

```ts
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
```

Reglas del motor (todas verificables en `app/_games/asteroids/engine.ts`):

- Estado dentro de la closure. Sin globals, sin `ctx` ni `keys` globales. Las clases reciben `ctx` y `keys` por parámetro.
- El motor solo se instancia dentro de `useEffect`. Sin `Math.random` ni `window` durante el render.
- `preventDefault` en `keydown` y `keyup` de las teclas de juego, salvo si el evento viene de `INPUT` o `TEXTAREA`.
- Pausa = `userPaused || hidden`. `visibilitychange` activa `hidden`.
- Al pausar y en `blur` de la ventana se vacían `keys` y `justPressed`.
- Al reanudar se reinicia `lastTime`. `dt` con tope de 50 ms.
- Los callbacks se emiten solo cuando el valor cambia.
- `restart()` emite los valores iniciales (`onScore(0)`, `onLives(n)`, `onLevel(1)`).
- Fin de partida: overlay en el canvas ~2 s y luego `onGameOver(finalScore)`. El overlay no reinicia con ninguna tecla.
- `destroy()` cancela `requestAnimationFrame` y quita todos los listeners. StrictMode monta dos veces: no debe quedar un segundo bucle.
- Valores de gameplay idénticos al original en modo port.
- Juego sin vidas o sin niveles: la spec decide qué emiten `onLives` y `onLevel` y qué muestra el HUD de React.

## 2. Registro, canvas y reproductor

Archivos compartidos, **creados una sola vez** por el primer juego nuevo:

- `app/_games/types.ts`: los tipos de arriba.
- `app/_games/registry.ts`:

  ```ts
  export const REAL_GAMES: Record<
    string,
    {
      create: (c: HTMLCanvasElement, cb: GameCallbacks) => GameEngine;
      width: number;
      height: number;
      controls: string; // línea de ayuda bajo la pantalla CRT
    }
  >;
  ```

- `app/_components/game-canvas.tsx` (client): generaliza `asteroids-canvas.tsx`. Recibe `create`, `width`, `height`, `paused`, `restartToken` y los callbacks. Mantiene los refs de callbacks, crea el motor en `useEffect` con cleanup, y pasa `paused` y `restartToken` al motor. Estilo del canvas: `width: 100%; height: 100%; display: block`.

Cambios en componentes existentes:

- `app/_components/game-player.tsx`: `const real = REAL_GAMES[game.id]` sustituye a `isAsteroids`.
  - `real` existe: renderiza `GameCanvas` dentro de `crt-screen`, no arranca el `setInterval` simulado, toma puntuación, vidas y nivel de los callbacks, muestra `real.controls` y ofrece GUARDAR PUNTUACIÓN.
  - `real` no existe: comportamiento actual (simulado, sin GUARDAR).
- `app/juegos/[id]/page.tsx`: `REAL_GAME_ID` se sustituye por `game.id in REAL_GAMES`.
- Un juego añadido solo toca su carpeta, el registro, `games.ts`, `globals.css` y la migración.

### Paso de generalización (solo si no existe `registry.ts`)

Va como **Paso 1** del plan del primer juego nuevo:

1. Crear `types.ts`, `registry.ts` y `game-canvas.tsx`.
2. Hacer que `app/_games/asteroids/engine.ts` use los tipos genéricos y registrar `asteroides`.
3. Cambiar `game-player.tsx` y `juegos/[id]/page.tsx` al registro.
4. Borrar `app/_components/asteroids-canvas.tsx`.

Criterio de aceptación del paso: asteroides se juega, se pausa, termina y guarda igual que antes; `grep -r "isAsteroids\|REAL_GAME_ID\|AsteroidsCanvas" app` no devuelve nada; los juegos simulados no cambian.

## 3. Catálogo

- `app/_data/games.ts`: entrada nueva con el tipo `Game` existente, **al final** de `GAMES` (el home usa `slice(0, 6)`). `best` y `plays` son mock, como en el resto de tarjetas.
- `app/globals.css`: `.cover-<id>`, en la línea de `.cover-asteroides`.

## 4. Supabase

- Migración `supabase/migrations/<timestamp>_seed_<id>.sql`:

  ```sql
  insert into public.games (id, title) values ('<id>', '<TITULO>');
  ```

  Se aplica con `apply_migration`. No cambia esquema, RLS ni grants.

- Tabla `scores`: `score` entre 0 y 1.000.000, `player_name` de 1 a 20 caracteres, FK a `games(id)`.
- Lecturas en `app/_lib/scores.ts` (solo servidor, sin cambios). Escritura con el cliente de navegador en `game-player.tsx`. El salón muestra una tab por fila de `games` (usa `getHallGames()`).
- Nunca `service_role`. Nunca `av_scores`. El autor es un nombre libre, sin autenticación.
- Verificación con el MCP: `list_tables`, `execute_sql` (la fila del juego en `games`, la fila insertada en `scores`) y `get_advisors` (security).

## 5. Estética y layout

- Canvas con resolución interna fija y escalado por CSS al ancho de `crt-screen` (4:3). Si el juego no es 4:3, la spec elige letterbox dentro de la pantalla CRT o un cambio de aspecto solo para ese juego.
- Estética del juego original (no se repinta con la paleta neón). El CRT aporta el carácter retro.
- Se conserva el HUD del canvas y además se notifica a React, salvo decisión contraria registrada en la spec.
- Línea de controles bajo la pantalla CRT, estilo `mono` como la de asteroides.
- A 375 px: sin scroll horizontal.

## 6. Assets y sonido

Fuera de alcance por defecto. Si entran, los archivos van a `public/games/<id>/` y se copian desde `references/`; `app/` nunca importa de `references/`.
