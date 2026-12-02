# SPEC 05 — Juego Asteroides jugable en el reproductor

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-12-02
> **Objective:** Portar a TypeScript el juego de canvas `references/started-games/02-asteroids` como el juego real `asteroides` del catálogo, integrado en el reproductor de Next.js (HUD del canvas y de React, pausa, modal de fin y guardado de puntuación).

---

## Por qué existe esta spec

SPEC 01 dejó el reproductor con un puntaje simulado y ningún juego real. `references/started-games/02-asteroids` es un juego completo en JavaScript plano (`game.js`, 510 líneas, variables globales y un `ctx` global, sin bundler). No se puede copiar tal cual: en Next.js el canvas vive dentro de un componente client, el HUD lo pinta React, la pausa y el fin de partida los controla el reproductor y el motor debe limpiarse al desmontar (StrictMode monta y desmonta los efectos dos veces en desarrollo).

El catálogo ya tiene `rocas` (SHOOTER, portada `cover-rocas`), un juego distinto y simulado. `asteroides` es una entrada nueva; `rocas` no se toca.

## Alcance

**Dentro:**

- Nueva entrada `asteroides` en `GAMES` (`app/_data/games.ts`), en la posición 9.ª, y portada `cover-asteroides` en `app/globals.css`.
- Motor del juego portado a TypeScript en `app/_games/asteroids/`, con la lógica y los valores de gameplay idénticos a `game.js`: nave con rotación, empuje e inercia, disparo con cooldown, asteroides de tamaño 3/2/1 que se parten, partículas, power-up `3x` (disparo triple), vidas con invencibilidad al reaparecer, niveles y envolvimiento toroidal.
- API del motor `createAsteroidsGame(canvas, callbacks)` que devuelve `{ setPaused, restart, destroy }`.
- Componente client `AsteroidsCanvas` que monta el motor con `useEffect` y lo destruye al desmontar.
- Integración en `GamePlayer` solo para `game.id === "asteroides"`:
  - Puntuación, vidas y nivel del HUD de React vienen del motor por callback.
  - PAUSA y FIN del HUD controlan el motor; "EN PAUSA" reutiliza el overlay existente.
  - Al quedarse sin vidas, el canvas muestra el overlay GAME OVER ~2 s y luego se abre el modal FIN DEL JUEGO existente (guardar en `av_scores`, JUGAR DE NUEVO, VOLVER AL VAULT).
- El HUD original del canvas se conserva íntegro (SCORE, NIVEL, iconos de vida y contador `3x`). El motor además notifica a React y el HUD de la plataforma muestra los mismos valores: ambos HUD conviven.
- Canvas con resolución interna 800×600 escalado por CSS al ancho de `crt-screen` (4:3).
- Teclas: `←` `→` rotan, `↑` propulsa, `Espacio` dispara. Línea de ayuda con los controles bajo la pantalla CRT, solo para este juego.
- Pausa automática cuando la pestaña pierde visibilidad.

**Fuera de alcance (specs futuras):**

- Sustituir la simulación de los otros 8 juegos, incluido `rocas`.
- Controles táctiles o gamepad.
- Sonido y música.
- OVNIs, otros power-ups, vidas extra o cualquier mecánica que `game.js` no tenga.
- Leaderboard real: `av_scores` sigue siendo solo escritura (decisión de SPEC 01).
- Backend, Supabase y tablas de puntuaciones.
- Reinicio con `Espacio` desde el overlay: el reinicio es JUGAR DE NUEVO del modal.
- Cambios al HUD React para otros juegos, al tema base o a las demás pantallas.
- Tests automatizados.

## Rutas

Sin rutas nuevas. `/juegos/[id]` y `/juegos/[id]/jugar` ya usan `generateStaticParams` sobre `GAMES`, así que `/juegos/asteroides` y `/juegos/asteroides/jugar` aparecen al añadir la entrada.

## Modelo de datos

Entrada nueva en el catálogo (tipo `Game` de SPEC 01, sin cambios al tipo):

```ts
// app/_data/games.ts  (al final de GAMES)
{
  id: "asteroides",
  title: "ASTEROIDES",
  short: "Rota, propulsa y dispara en gravedad cero.",
  long: "Pilota una nave triangular en un campo de asteroides sin bordes. Dispara para partir las rocas grandes en medianas y las medianas en pequeñas. Recoge el power-up 3x para disparar en abanico. Flechas para rotar y propulsar, Espacio para disparar.",
  cat: "SHOOTER",
  cover: "cover-asteroides",
  color: "cyan",
  best: 18600,        // mock, como el resto del catálogo
  plays: "3.1K",      // mock
}
```

Contrato del motor (firmas; la implementación se escribe en el plan):

```ts
// app/_games/asteroids/engine.ts
export type AsteroidsCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void; // ~2 s después de perder la última vida
};

export type AsteroidsGame = {
  setPaused: (paused: boolean) => void; // pausa del reproductor (PAUSA / FIN / modal)
  restart: () => void; // equivale a initGame()
  destroy: () => void; // cancela rAF y quita listeners
};

export function createAsteroidsGame(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsGame;
```

Estado interno (equivalente al de `game.js`, ahora dentro de la closure de `createAsteroidsGame`, no global): `ship`, `bullets`, `asteroids`, `particles`, `powerUps`, `score`, `lives`, `level`, `state` (`"playing" | "dead" | "gameover"`), `deadTimer`, `powerUpSpawned`, `killsSinceSpawn`, más `gameOverTimer` (nuevo, 2 s) y dos banderas de pausa (`userPaused`, `hidden`) cuyo OR congela el bucle.

Constantes que no cambian respecto a `game.js`: canvas 800×600; `RADII = [0,16,30,50]`, `SPEEDS = [0,85,55,32]`, `POINTS = [0,100,50,20]` (índice = tamaño); `POWERUP_DROP_CHANCE = 0.15`, `POWERUP_DURATION = 5`, `POWERUP_TTL = 12`, `TRIPLE_SPREAD = 0.18`; bala: velocidad 520, vida 1.1 s; nave: radio 12, rotación 3.5 rad/s, empuje 260, fricción 0.987, cooldown 0.2 s, invencibilidad 3 s; colisión nave-asteroide con `radius * 0.82`; `dt` limitado a 50 ms; 3 vidas; 4 asteroides en el nivel 1 y `3 + level` en los siguientes; zona segura de 130 px al generar.

Convenciones:

- Las clases (`Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`) reciben el `CanvasRenderingContext2D` y el estado de teclas que necesiten por parámetro o constructor; no hay `ctx` ni `keys` globales.
- El motor solo se instancia dentro de `useEffect`. Ningún `Math.random` ni acceso a `window` ocurre durante el render (evita hydration mismatch).
- Los callbacks se emiten solo cuando el valor cambia, no en cada frame.
- Las teclas de juego (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `Space`) llaman a `preventDefault` en `keydown` y `keyup`, salvo que el evento venga de un `INPUT` o `TEXTAREA` (el campo de nombre del modal debe aceptar espacios).
- Al pausar se vacían `keys` y `justPressed`, para que no queden teclas "pegadas" al reanudar.
- Al reanudar se reinicia `lastTime`, para que el primer `dt` no salte.
- Estética del canvas: la del original (fondo negro, trazos blancos, power-up cian). No se adapta a la paleta neón.
- Claves de `localStorage`: sin cambios (`av_user`, `av_scores` con `game: "asteroides"`).

## Archivos que aparecen o cambian

```
app/_data/games.ts                        (cambia: + entrada "asteroides")
app/globals.css                           (cambia: + .cover-asteroides)
app/_games/asteroids/constants.ts         (nuevo: W, H, RADII, SPEEDS, POINTS, power-up)
app/_games/asteroids/utils.ts             (nuevo: wrap, dist, rand, randInt)
app/_games/asteroids/entities.ts          (nuevo: Bullet, Asteroid, PowerUp, Ship, Particle)
app/_games/asteroids/engine.ts            (nuevo: createAsteroidsGame, entrada, bucle, HUD, overlay)
app/_components/asteroids-canvas.tsx      (nuevo, client: monta/destruye el motor)
app/_components/game-player.tsx           (cambia: rama para "asteroides")
```

`references/started-games/02-asteroids/` no se modifica ni se importa. `app/juegos/[id]/jugar/page.tsx` no cambia.

## Plan de implementación

Antes del paso 1, leer en `node_modules/next/dist/docs/01-app/` la guía de Client Components y la de `cacheComponents` (el reproductor ya es una página server + componente client; no se espera impacto, pero la versión difiere de la memorizada).

1. Añadir la entrada `asteroides` a `GAMES` y `.cover-asteroides` a `globals.css` (portada: nave `▲` y 2–3 asteroides circulares, en la línea de `cover-rocas`). Verificar: `npm run build` pasa; `/biblioteca` muestra 9 tarjetas, `/juegos/asteroides` renderiza con portada; `/juegos/asteroides/jugar` sigue con la simulación.
2. Crear `app/_games/asteroids/constants.ts` y `utils.ts` portando constantes y helpers de `game.js`. Verificar: `npm run build` sin errores de tipos.
3. Crear `app/_games/asteroids/entities.ts` con las 5 clases tipadas, sin globales. Verificar: `npm run lint` y `npm run build` pasan.
4. Crear `app/_games/asteroids/engine.ts`: estado en closure, entrada de teclado con `preventDefault`, `update`, `draw` (HUD original completo y overlay GAME OVER, como en `game.js`), bucle con `requestAnimationFrame`, `gameOverTimer` de 2 s, `setPaused`, `restart`, pausa por `visibilitychange`, `destroy` y callbacks. Verificar: `npm run build` pasa.
5. Crear `app/_components/asteroids-canvas.tsx` (`<canvas width=800 height=600>` con `width: 100%; height: 100%; display: block`, motor en `useEffect` con cleanup) y editar `game-player.tsx`: para `asteroides`, renderizar el canvas dentro de `crt-screen` en lugar de `game-arena`, desactivar el `setInterval` simulado y alimentar `score`, `lives` y `level` desde los callbacks; `paused || over` se pasa a `setPaused`; `restart` llama también a `restart()` del motor; `onGameOver` ejecuta `setOver(true)`. Los otros 8 juegos mantienen exactamente el comportamiento actual. Verificar: `/juegos/asteroides/jugar` es jugable de principio a fin, y `/juegos/caida/jugar` sigue simulado.
6. Añadir la línea de controles bajo la pantalla CRT solo para `asteroides` (`← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR`, estilo `mono` de la ayuda del reproductor) y revisar el responsive a 375 px (canvas escalado, sin scroll horizontal; el salón con 9 tabs sigue usable). Corregir en `globals.css` solo si hay fallos visibles. Verificar: `npm run lint` y `npm run build` pasan.

## Criterios de aceptación

- [x] `npm run lint` y `npm run build` terminan sin errores.
- [x] `/biblioteca` muestra 9 tarjetas; buscar "aster" deja 1 (ASTEROIDES); elegir SHOOTER deja 3 (INVASORES, ROCAS, ASTEROIDES).
- [x] `/juegos/asteroides` y `/juegos/asteroides/jugar` responden 200; `/juegos/rocas/jugar` y los otros 7 juegos siguen mostrando el puntaje simulado.
- [x] El salón muestra 9 tabs y la de ASTEROIDES muestra podio y 12 filas.
- [x] El home (`/`) muestra los mismos 6 juegos de antes en la vista previa.
- [x] En `/juegos/asteroides/jugar` aparece el canvas con la nave en el centro, 4 asteroides grandes y puntaje 0, 3 vidas y nivel 1 en su HUD, y 0, 3 vidas y 01 en el HUD de React.
- [x] `←` y `→` rotan la nave, `↑` la propulsa con inercia y `Espacio` dispara; la página no hace scroll al pulsar flechas ni espacio.
- [x] Destruir un asteroide grande suma 20, uno mediano 50 y uno pequeño 100 al HUD, y un grande se parte en 2 medianos.
- [x] Chocar con un asteroide (sin invencibilidad) resta una vida en el HUD y la nave reaparece a los ~2 s parpadeando durante 3 s.
- [x] Al destruir todos los asteroides el nivel del HUD sube a 02 y aparecen 5 asteroides.
- [x] Recoger el power-up `3x` hace que cada disparo salga en 3 balas y el canvas muestra `3x` con segundos restantes (hasta 0 a los 5 s); el contador desaparece al expirar.
- [x] El canvas dibuja SCORE, NIVEL e iconos de vida, y sus valores coinciden en todo momento con Puntuación, Nivel y Vidas del HUD de React.
- [x] PAUSA congela nave, asteroides y balas y muestra "EN PAUSA"; REANUDAR continúa sin salto brusco ni teclas pegadas.
- [x] Cambiar de pestaña pausa el motor y volver no provoca un salto de movimiento.
- [x] Al perder la última vida el canvas muestra "GAME OVER" con el puntaje y ~2 s después se abre el modal FIN DEL JUEGO con la puntuación final.
- [x] `Espacio` en el overlay GAME OVER no reinicia la partida.
- [x] FIN abre el modal con el puntaje actual y detiene el juego; escribir espacios en el campo de nombre del modal funciona.
- [x] GUARDAR PUNTUACIÓN añade una entrada con `game: "asteroides"` a `localStorage["av_scores"]` y muestra "PUNTUACIÓN GUARDADA".
- [x] JUGAR DE NUEVO reinicia puntaje 0, 3 vidas, nivel 01 y un campo nuevo de 4 asteroides; VOLVER AL VAULT navega a `/biblioteca`.
- [x] Salir de la pantalla de juego (SALIR) y volver no duplica el juego: la velocidad del bucle y la cantidad de disparos por pulsación son las de una sola instancia (el cleanup quita el bucle y los listeners).
- [x] La consola del navegador no muestra errores ni warnings de hidratación en `/juegos/asteroides/jugar`.
- [x] A 375 px de ancho el canvas ocupa el ancho de la pantalla CRT sin scroll horizontal.
- [x] La línea de controles aparece solo en `/juegos/asteroides/jugar`.
- [x] `grep -r "references/started-games" app` no devuelve resultados.

## Decisiones tomadas y descartadas

- **Sí:** `asteroides` como entrada nueva del catálogo; `rocas` se queda simulado. Decisión del usuario: no son el mismo juego, aunque se parezcan. **No:** reemplazar `rocas`; **No:** reutilizar su id.
- **Sí:** entrada al final de `GAMES` con portada propia `cover-asteroides`. No altera los 6 juegos de la vista previa del home (`slice(0, 6)`). **No:** `cover-rocas` reutilizada; dos tarjetas con la misma portada. **No:** insertarla junto a `rocas`; cambia el home.
- **Sí:** se conserva el HUD del canvas y además el motor notifica a React por callbacks, así el HUD de la plataforma también muestra puntuación, vidas y nivel. Decisión del usuario (corrige la anterior): el juego mantiene su HUD original y la plataforma sigue consistente con los otros juegos. Ambos coexisten aunque duplican información. **No:** quitar el HUD del canvas. **No:** estado de React por frame; re-render a 60 fps.
- **Sí:** el contador `3x` solo existe en el canvas; el HUD de React no tiene campo para el power-up activo y no se añade.
- **Sí:** overlay GAME OVER en el canvas ~2 s y luego el modal automático. Decisión del usuario. Conserva el feedback del juego original y el flujo de guardado de la plataforma. **No:** modal inmediato; el overlay apenas se vería. **No:** esperar `Espacio` para abrir el modal; el jugador puede seguir pulsando disparar al morir y abrirlo sin querer.
- **Sí:** el reinicio es JUGAR DE NUEVO del modal; se elimina el reinicio con `Espacio` del original. Un único camino de reinicio evita estados contradictorios con el modal abierto.
- **Sí:** portar a TypeScript en módulos, sin cambiar la lógica. Decisión del usuario; conserva el gameplay y se integra con ciclo de vida de React. **No:** `iframe` con `game.js`; sin HUD sincronizado ni guardado de puntaje. **No:** reescribir mecánicas; el gameplay se valida contra el original.
- **Sí:** estado dentro de la closure de `createAsteroidsGame` y limpieza en `destroy`. StrictMode monta dos veces; un motor global dejaría dos bucles. **No:** variables de módulo; sobreviven al desmontaje.
- **Sí:** `dt` con tope de 50 ms, reinicio de `lastTime` al reanudar y pausa por `visibilitychange`. Evita saltos al volver de otra pestaña (el original solo lo cubre con el tope).
- **Sí:** canvas 800×600 interno, escalado por CSS al 100 % de `crt-screen` (4:3). La lógica no cambia con el tamaño de pantalla. **No:** tamaño fijo; desborda a ≤ 768 px. **No:** controles táctiles; feature aparte.
- **Sí:** estética original (trazos blancos sobre negro). La pantalla CRT ya aporta el carácter retro. **No:** repintar con la paleta neón; cambia el aspecto y es opinable.
- **Sí:** `preventDefault` en teclas de juego, salvo desde `INPUT`/`TEXTAREA`. Evita scroll de página y permite escribir en el modal.
- **Sí:** línea de controles solo para este juego (no estaba en las respuestas, se añade por necesidad: sin ella el jugador no conoce las teclas). **No:** pantalla de instrucciones previa; fuera de alcance.
- **Sí:** valores mock `best: 18600` y `plays: "3.1K"`, como el resto del catálogo. No hay datos reales hasta que exista backend.
- **Sí:** SPEC 01 queda como está; sus criterios "8 tarjetas" y "8 tabs" pasan a 9 con esta spec y se verifican aquí. **No:** reabrir SPEC 01.

## Riesgos identificados

| Riesgo                                                                                      | Mitigación                                                                                                                |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| StrictMode ejecuta el efecto dos veces en dev y deja dos bucles o listeners duplicados      | `destroy` cancela `requestAnimationFrame` y quita todos los listeners; criterio de aceptación de no duplicación.          |
| Hydration mismatch por `Math.random` o `window` en render                                   | El motor solo corre dentro de `useEffect`; el render devuelve solo el `<canvas>` vacío.                                   |
| `Espacio` activa el botón enfocado (p. ej. PAUSA tras hacer clic) además de disparar        | `preventDefault` en `keydown` y `keyup` para las teclas de juego; si persiste, se desenfoca el botón tras el clic.        |
| Teclas pegadas al pausar, abrir el modal o cambiar de pestaña                               | Vaciar `keys` y `justPressed` al pausar; escuchar también `blur` de la ventana.                                           |
| Salto de `dt` al reanudar tras pausa o pestaña oculta                                       | Reiniciar `lastTime` al reanudar; `dt` con tope de 50 ms.                                                                 |
| Efectos del CRT (scanlines, viñeta) y el escalado por CSS vuelven borrosas las líneas finas | Aceptado: es el estilo CRT. Si resulta ilegible, subir `lineWidth` en una spec posterior; no se toca el tema.             |
| Sin controles táctiles el juego no se puede jugar en móvil                                  | Declarado fuera de alcance; el canvas escala y se ve, pero no responde a toque.                                           |
| Pérdida de sincronía entre el HUD de React y el motor (p. ej. nivel tras `restart`)         | `restart` emite `onScore(0)`, `onLives(3)` y `onLevel(1)` y el reproductor no calcula nada por su cuenta para este juego. |

## Lo que **no** está en esta spec

- Reemplazar la simulación de los otros 8 juegos (incluido `rocas`).
- Controles táctiles, gamepad, sonido y música.
- Mecánicas nuevas (OVNIs, otros power-ups, vidas extra).
- Leaderboards alimentados por `av_scores`, backend o Supabase.
- Reinicio con `Espacio` y pantalla de instrucciones previa.
- Cambios al tema base o a otras pantallas.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
