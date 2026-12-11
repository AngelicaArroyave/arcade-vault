# SPEC 12 — Rendimiento de los juegos reales en móvil

> **Status:** Aprobado
> **Depends on:** SPEC 05, SPEC 07, SPEC 08, SPEC 09, SPEC 10, SPEC 11, `specs/game-jam/frogger/01-frogger-core.md` (Frogger implementado)
> **Date:** 2026-12-10
> **Objective:** Medir y corregir la pérdida de rendimiento en móvil de los 5 juegos reales (`frogger`, `asteroides`, `tetris`, `arkanoid`, `snake`) con optimizaciones técnicas que no cambian el aspecto, hasta cumplir métricas objetivo en el panel Performance.

---

## Por qué existe esta spec

Se reporta lag en Frogger "y posiblemente en los demás", en móvil (táctil). No hay mediciones: lo que sigue son **hipótesis de lectura de código**, no causas confirmadas. La spec es **medición primero**: ningún arreglo entra sin evidencia de que cuesta tiempo de frame.

Hipótesis a validar:

- **Capa compartida (afecta a los 5 juegos):**
  - `.av-bg::before` anima `background-position` (`gridscroll`, infinito) sobre una capa fija de ~70 % de pantalla con `transform: perspective … rotateX(60deg)` y `mask-image`. Animar `background-position` no es compositor-only: repinta la capa cada frame.
  - `.av-bg::after` (scanlines) usa `mix-blend-mode: overlay` sobre una capa `position: fixed`. `.crt-screen::after` usa `mix-blend-mode: multiply` encima del canvas. Los blend modes obligan a recomponer con lo que hay debajo (el canvas animado) en cada frame.
  - `.av-noise` es una capa fija a pantalla completa con filtro SVG `feTurbulence`.
  - `.crt` y `.crt-screen` llevan `box-shadow` grandes (incluye `inset 0 0 60px`) alrededor del canvas.
  - Gamepad MK-II (SPEC 11): `pulse-led` infinito, glows y `drop-shadow`.
  - El canvas se escala por CSS (`width: 100%`) desde 800×600 (Frogger 640×560 con `object-fit: contain`): en móvil el navegador reescala cada frame.
- **Motor de Frogger:**
  - `loop()` llama a `draw()` en cada frame también en pausa y en game over (`engine.ts`, fuera del `if (frozen())`), con el tablero estático.
  - `drawBoard`, `drawLanes` y `drawHud` redibujan el fondo y rectángulos/elipses/texto por frame, sin cachear el tablero estático en un canvas fuera de pantalla; `ctx.font` y `save()/restore()` por entidad.
- **Motores restantes:** por revisar en la medición (mismo patrón de bucle `requestAnimationFrame` sin congelar el dibujo en pausa; uso de `shadowBlur`, gradientes y `ctx.font` por frame).
- **React:** `game-player.tsx` re-renderiza por `onScore`/`onLives`/`onLevel` (a ≤ 60 Hz si el valor cambia en cada frame, p. ej. el ticker de tiempo o las puntuaciones continuas); `GameCanvas` no debe re-crear el motor.

## Alcance

**Dentro:**

- **Baseline medido** de los 5 juegos reales en móvil táctil: FPS, tiempo de frame (p95) y _long tasks_ con el panel Performance de Chrome (depuración remota de un Android real o emulación de dispositivo con _CPU throttling 4×_ como sustituto documentado). Resultados guardados en `references/performance-baseline.md` (tabla antes/después).
- **Corrección de causas comunes**, solo las que la medición confirme, en este orden de prioridad: (1) animaciones y blend modes de la capa de fondo/CRT mientras se juega; (2) trabajo por frame del motor compartido (`game-canvas.tsx`, bucle y dibujo en pausa); (3) re-renders de React durante la partida; (4) efectos del gamepad.
- **Corrección propia de Frogger** confirmada por la medición (p. ej. cachear en un `OffscreenCanvas`/canvas auxiliar el tablero y sus ondas/líneas, que solo cambian con la skin; no redibujar en pausa si nada cambió; evitar asignaciones por frame).
- **Corrección de los otros 4 motores** solo si el baseline muestra que no llegan a la métrica objetivo.
- Mismo aspecto visual: la tabla de decisiones fija qué se puede pausar o simplificar de forma imperceptible.
- Verificación final con las mismas pruebas del baseline.

**Fuera de alcance (specs futuras):**

- Modo de calidad configurable (interruptor alto/bajo) o UI nueva.
- Quitar o rediseñar efectos CRT/neón de forma visible (flicker, scanlines, viñeta, fondo en perspectiva).
- Reescribir motores a WebGL/WebGPU o a Workers con `OffscreenCanvas` transferido.
- Cambios de reglas, velocidades, balance, controles táctiles (SPEC 10/11) o del contrato `GameEngine`/`registry.ts`.
- Rendimiento fuera de `/juegos/[id]/jugar` (home, biblioteca, salón, etc.) y de los juegos simulados.
- Rendimiento de Supabase / red / bundle (el síntoma es de FPS, no de carga).
- Tests automatizados y monitorización en producción (Web Vitals, RUM).

## Rutas

Sin rutas nuevas. Cambia el comportamiento interno de `/juegos/[id]/jugar`.

## Modelo de datos

Sin datos nuevos: ni Supabase, ni `localStorage`, ni tipos públicos. No cambian `GameEngine`, `GameCallbacks` ni `REAL_GAMES`.

Único artefacto nuevo: un documento de medición (`references/performance-baseline.md`) con esta tabla por juego y por escenario:

| Juego | Escenario | FPS medio | Frame p95 (ms) | Long tasks > 50 ms (5 s) | Antes/Después |
| ----- | --------- | --------- | -------------- | ------------------------ | ------------- |

Escenarios fijos para cada juego: **A** jugando 30 s con entrada táctil continua; **B** en pausa 10 s. (B detecta dibujo innecesario con el juego congelado.)

## Archivos que aparecen o cambian

```
references/performance-baseline.md       (nuevo: baseline y resultado final, tabla antes/después)
app/globals.css                          (puede cambiar: capa de fondo/CRT/gamepad durante el juego, solo con medición que lo respalde)
app/_components/game-canvas.tsx          (puede cambiar: trabajo común del bucle/pausa)
app/_components/game-player.tsx          (puede cambiar: re-renders por callbacks)
app/_games/frogger/engine.ts             (puede cambiar: bucle y dibujo en pausa)
app/_games/frogger/entities.ts           (puede cambiar: caché del tablero estático, menos trabajo por frame)
app/_games/{asteroids,tetris,arkanoid,snake}/*   (solo si el baseline lo exige)
```

No cambian: `app/_games/types.ts`, `registry.ts`, `touch-controls.tsx` (salvo que la medición apunte al gamepad), `app/_data/*`, `app/_lib/*`, migraciones de Supabase. `references/` solo recibe el documento de medición; nada de `references/` se importa en `app/`.

## Plan de implementación

Antes del paso 1, leer `node_modules/next/dist/docs/01-app/` (guía de Client Components) y aplicar la skill `frontend-design` solo para comprobar que ningún cambio altera el aspecto neón/CRT.

1. **Baseline.** Medir los 5 juegos en los escenarios A y B (móvil real por depuración remota; si no hay, emulación táctil con CPU 4×). Guardar la tabla en `references/performance-baseline.md` y anotar las 3 mayores partidas de tiempo del _flame chart_ de cada juego (Scripting / Rendering / Painting / Compositing). Verificar: tabla completa, sin cambios de código.
2. **Aislar la capa de página.** Repetir A con overrides temporales en DevTools (sin commit): desactivar `.av-bg::before` animación, luego `mix-blend-mode`, luego `.av-noise`, luego sombras del CRT. Anotar cuánto recupera cada uno. Verificar: el documento indica qué cambios de CSS pagan y cuáles no.
3. **Capa de página.** Aplicar solo los cambios de CSS que el paso 2 justificó, sin cambio visible: p. ej. animar con `transform` (compositor) en vez de `background-position`, `will-change`/capa propia para el canvas, pausar la animación de fondo mientras `.crt` está presente (clase en el reproductor), `contain` sobre `.crt`. Verificar: capturas antes/después equivalentes a 375×667 y 412×915; FPS del escenario A no empeora.
4. **Bucle y pausa compartidos.** Si el escenario B muestra trabajo con el juego congelado, dejar de dibujar cuando no hay cambios (pausa/game over) en Frogger y, si aplica, en el resto, sin cambiar el contrato `GameEngine`. Verificar: B baja a ~0 de scripting por frame; al reanudar y al cambiar de skin en pausa el canvas se actualiza.
5. **Frogger.** Cachear el tablero estático por skin en un canvas auxiliar y componer con `drawImage`; reducir asignaciones y `save()/restore()` por frame; fijar `ctx.font` una sola vez. Verificar: FPS y p95 mejoran frente al baseline; aspecto idéntico en las 5 skins (classic, neon, retro…) y cambio de skin en caliente sigue funcionando.
6. **React durante la partida.** Comprobar con el Profiler que `onScore/onLives/onLevel` no provocan re-renders por frame ni recrean `GameCanvas`; ajustar solo si se confirma. Regla de diseño: mantener `useState` al mínimo; el estado que no se pinta en el DOM (valores de bucle, banderas de pausa/skin, callbacks, temporizadores, estado de teclas) va en `useRef`, y lo que sí se muestra (puntuación, vidas, nivel) se actualiza solo cuando el valor cambia y, si es posible, escribiendo directamente en el nodo del HUD vía ref en lugar de re-renderizar el árbol. `memo` solo como último recurso. Verificar: sin re-renders del árbol del reproductor mientras no cambian los valores; el número de `useState` en `game-player.tsx`, `game-canvas.tsx` y `touch-controls.tsx` no aumenta y se reduce donde el estado no afecta al render.
7. **Otros motores.** Para cada juego que no cumpla la métrica tras los pasos 3–6, corregir sus hotspots medidos (sombras `shadowBlur`, gradientes por frame, `ctx.font`, etc.). Verificar: el juego cumple la métrica y su jugabilidad no cambia.
8. **Medición final.** Repetir A y B en los 5 juegos, completar la columna "Después" y las comprobaciones de regresión. Este paso no es "probar todo": son los criterios.

## Criterios de aceptación

Base:

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores ni warnings de hidratación en `/juegos/<id>/jugar` de los 5 juegos reales.
- [ ] `grep -r "references/" app`, `grep -r "av_scores" app` y `grep -r "service_role" app` no devuelven resultados.
- [ ] El diff no toca `types.ts`, `registry.ts`, la lógica `press/release/fire/KEYS` de `touch-controls.tsx`, reglas ni velocidades de juego.

Medición:

- [ ] `references/performance-baseline.md` existe con baseline "Antes" y resultado "Después" de los 5 juegos en los escenarios A y B, indicando dispositivo/emulación y versión del navegador.
- [ ] Cada cambio de CSS o motor está respaldado en el documento por la medición que lo justificó; no hay optimizaciones "a ciegas".

Métricas objetivo (escenario A, móvil de gama media o emulación con CPU 4×):

- [ ] Los 5 juegos mantienen ≥ 30 FPS medios y frame p95 ≤ 40 ms.
- [ ] Sin _long tasks_ > 50 ms en 5 s de juego continuo, tras el primer frame.
- [ ] En escritorio (misma prueba sin throttling): ≥ 55 FPS y p95 ≤ 20 ms en los 5 juegos.
- [ ] Ningún juego empeora más de 5 % en FPS o p95 frente a su baseline.

Re-renders:

- [ ] Con el Profiler de React, durante 10 s de juego continuo el reproductor no se re-renderiza por frame; solo cuando cambian puntuación, vidas, nivel, pausa o game over.
- [ ] No se añaden `useState` nuevos; el estado que no alimenta el JSX usa `useRef`. Cualquier `useState` que se conserve en el flujo de juego está justificado en el documento de baseline.
- [ ] Sin `Math.random`/`window`/`document` durante el render ni errores de hidratación tras pasar estado a refs.

Pausa:

- [ ] Escenario B (pausa 10 s): sin trabajo de dibujo repetido innecesario; el uso de CPU del hilo principal baja frente al baseline en Frogger.
- [ ] Reanudar tras pausa o cambio de pestaña no salta ni tartamudea; el cambio de skin con el juego en pausa actualiza el canvas.

Regresión:

- [ ] Aspecto visual sin cambios perceptibles: capturas antes/después equivalentes (fondo en perspectiva, scanlines, viñeta, flicker y gamepad MK-II presentes) a 375×667, 412×915 y escritorio.
- [ ] Frogger: las 3 skins se ven igual que antes y se pueden cambiar en caliente.
- [ ] Asteroides, Tetris, Snake y Arkanoid conservan controles, puntuación, vidas, nivel, pausa, game over y JUGAR DE NUEVO.
- [ ] Los controles táctiles de SPEC 10/11 responden igual (multitoque, auto-repetición, liberación de teclas).

## Decisiones tomadas y descartadas

- **Sí:** medir antes de optimizar. **No:** aplicar optimizaciones "conocidas" sin baseline; el usuario no sabe dónde está el cuello de botella y el CSS compartido y el motor pueden ser la causa.
- **Sí:** alcance de los 5 juegos reales: baseline en todos, arreglos comunes y de Frogger, y de los demás solo si el baseline lo exige. **No:** solo Frogger; el usuario sospecha que afecta a los otros y la capa CSS es común.
- **Sí:** el síntoma a atacar es móvil táctil. El escritorio entra solo como regresión (no debe empeorar).
- **Sí:** optimización técnica sin cambio visible. **No:** modo de calidad configurable (añade UI y estado) ni quitar efectos CRT. Si la medición demuestra que sin sacrificar un efecto no se llega a la métrica, se detiene y se reabre esta decisión con el usuario en lugar de quitarlo.
- **Sí:** métricas objetivo con el panel Performance (30 FPS / p95 40 ms en móvil; 55 FPS / p95 20 ms en escritorio). Los umbrales son de partida y se pueden ajustar tras ver el baseline.
- **Sí:** documento de baseline en `references/` para dejar evidencia antes/después. **No:** instrumentar la app con un contador de FPS permanente.
- **Sí:** `useState` al mínimo y `useRef` para todo lo que no se pinta en el DOM (decisión del usuario). **No:** `useState` para valores del bucle, banderas de pausa/skin o callbacks; provocan re-renders sin cambio visible. Coste aceptado: el HUD puede actualizarse imperativamente vía ref, lo que exige cuidar la hidratación y no desincronizar el valor mostrado.
- **Sí:** no cambiar el contrato `GameEngine`; el ahorro en pausa se hace dentro del motor. **No:** nuevo método en el contrato (tocaría los 5 motores).
- **Sí:** Playwright MCP solo como apoyo (capturas y consola); no emula `pointer: coarse` de forma fiable ni da métricas fiables de móvil.

## Riesgos identificados

| Riesgo                                                                                      | Mitigación                                                                                                       |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| No hay móvil real a mano y la emulación con CPU 4× no reproduce el cuello de botella de GPU | Documentar la limitación en el baseline; priorizar cambios que reducen trabajo de pintado/composición en general |
| El cuello de botella está en la GPU/compositor, no en JS, y las métricas de JS lo ocultan   | Leer también Rendering/Painting/Layers en el panel; el paso 2 aísla la capa de página                            |
| Pausar o simplificar el fondo cambia el aspecto percibido                                   | Criterio de regresión visual con capturas; ante duda, se detiene y se pregunta                                   |
| Cachear el tablero en canvas auxiliar rompe el cambio de skin en caliente o el escalado     | Invalidar la caché al cambiar de skin; criterio de regresión por skin                                            |
| Dejar de dibujar en pausa deja el canvas desactualizado (skin, tamaño, game over)           | Dibujar un frame al pausar, al reanudar, al cambiar de skin y al reiniciar                                       |
| Los umbrales de FPS no son alcanzables en móviles muy antiguos                              | Se miden en gama media o con CPU 4×; el baseline documenta el dispositivo                                        |
| Optimizar a ciegas empeora otro juego                                                       | Criterio "ningún juego empeora más de 5 %"; medición final en los 5                                              |

## Lo que **no** está en esta spec

- Modo de calidad configurable o selector de efectos.
- Eliminar o rediseñar efectos CRT/neón de forma visible.
- WebGL/WebGPU, Workers u OffscreenCanvas transferido al hilo secundario.
- Cambios de reglas, balance, controles táctiles o contrato de motores.
- Rendimiento de otras páginas, red, Supabase o bundle.
- Monitorización en producción y tests automatizados.

Cada uno, si llega, va en su propia spec.
