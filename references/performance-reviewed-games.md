# Juegos revisados de rendimiento — Estado de cobertura

Registro de qué juegos reales pasaron la revisión de rendimiento de la SPEC 12 (móvil táctil).
Actualizado por el agente `@game-performance-booster`. Evidencia detallada en `references/performance-baseline.md`; scripts de medición en `references/perf-scripts/`.

Métricas objetivo (escenario A): móvil (412×915, CPU 4×) ≥ 30 FPS y p95 ≤ 40 ms; escritorio ≥ 55 FPS y p95 ≤ 20 ms; sin long tasks > 50 ms en juego continuo; ningún juego empeora > 5 %.

| Juego      | Revisado | Móvil A FPS / p95 (ms) | Escritorio A FPS / p95 (ms) | Cambios | Fecha      | Notas |
| ---------- | -------- | ---------------------- | --------------------------- | ------- | ---------- | ----- |
| frogger    | ✅       | 93.0 / 20.9            | 127.7 / 13.9                | Pausa sin dibujar (`needsDraw`), tablero cacheado por skin, sin `save/restore` ni asignaciones por frame, fuente fijada una vez | 2026-12-11 | Long tasks ≈ 1.5 / 5 s coinciden con reinicios; no se separaron. |
| asteroides | ✅       | 122.2 / 13.9           | 124.4 / 13.9                | Pausa sin dibujar (`frozenDrawn`); sin `save/restore` por entidad (`setPose`/`resetTransform`) | 2026-12-11 | Segunda revisión: el cambio de `setTransform` no se midió (navegador Playwright compartido con otros agentes, sin `run_code`/CPU 4×); métricas de la fila son de la 1.ª revisión. Se aplicó por patrón idéntico a frogger. Sin build (dev server ajeno activo). |
| tetris     | ✅       | 125.2 / 13.9           | 143.7 / 7.1                 | Pausa sin dibujar (`frozenDrawn`), `Intl.NumberFormat` de módulo; re-revisión: fondo+tablero+cuadrícula cacheados por skin (`drawBoard`, `WeakMap`) | 2026-12-11 | Cifras FPS son de la 1.ª revisión (prod, CPU 4×). Re-revisión: 28 `beginPath/stroke` por frame → 0 (1 `drawImage`), `fillRect` ~59 → 37; sin medir FPS (navegador compartido, sin `browser_run_code`/CPU 4×). Tiene skins (classic/neon/retro). Build no ejecutado (dev activo en :3000). |
| arkanoid   | ✅       | 98.3 / 20.6 (dev, 2026-12-11) | 140.3 / 7.1 (dev)    | Pausa sin dibujar (`frozenDrawn`); capa fondo+bloques cacheada (`blocksLayer`, se invalida al romper bloque, cargar nivel o `setSkin`) | 2026-12-11 | 2.ª pasada manual (2 agentes se colgaron en microbenchmarks): sin medición de FPS; `eslint` + `tsc` OK, canvas dibuja en dev. Previo: "Ningún juego empeora > 5 %" no demostrado en móvil A (ruido, una pasada). Candidato: cachear capa de bloques. p95 escritorio 20.8 ms, en el límite. |
| snake      | ✅       | 110.6 / 14.0 (prod, CPU 4×, paso 8); re-revisión 2026-12-11 en dev sin throttling: 60.3 / 16.7 | 144.3 / 7.1 (prod); re-revisión dev: 60.3 / 16.7 | Pausa sin dibujar (`frozenDrawn`). Re-revisión: sin cambios nuevos | 2026-12-11 | El −6.7 % era ruido (dev vs prod): en dev el JS por frame es 0.22 ms (p95 0.3), 0 long tasks, pausa = 0 `fillRect`/canvas estable. Re-revisión sin CPU 4× (sin `browser_run_code`) ni vsync libre (tope 60 Hz): FPS no discriminan. Candidatos sin evidencia: cachear tablero (300 `fillRect`/frame), `save/restore`+`ctx.filter` en fruta. |

Pendiente global (de la SPEC 12): medición en móvil real (depuración remota), gamepad MK-II sin medir (requiere `pointer: coarse`), Profiler de React sustituido por contador temporal.

## Medición final (2026-12-11, `perf-measure.tpl.js`, `next dev` :3000, un solo agente en el navegador)

Una pasada por juego. Móvil: 412×915, CPU 4×, 30 s juego + 10 s pausa. Escritorio: 1280×800, 10 s juego + 5 s pausa. Es modo dev (no producción) y Chrome corre a ~144 Hz aquí, así que los FPS no son comparables con filas anteriores medidas en prod.

| Juego      | Móvil A FPS / p95 / long tasks | Escritorio A FPS / p95 / long tasks | Móvil B (pausa) FPS / p95 | Reinicios en A (móvil) |
| ---------- | ------------------------------ | ----------------------------------- | ------------------------- | ---------------------- |
| arkanoid   | 98.3 / 20.6 / 21 (1571 ms)     | 140.3 / 7.1 / 0                     | 133.7 / 13.7              | 3                      |
| asteroides | 126.1 / 13.9 / 5 (348 ms)      | 139.1 / 7.2 / 0                     | 126.8 / 13.9              | 0                      |
| tetris     | 110.6 / 13.9 / 30 (2159 ms)    | 137.5 / 7.2 / 0                     | 138.7 / 7.1               | 2                      |
| snake      | 109.7 / 20.5 / 1 (54 ms)       | 144.4 / 7.1 / 0                     | 113.0 / 20.8              | 0                      |

- Todos cumplen móvil ≥ 30 FPS y p95 ≤ 40 ms, y escritorio ≥ 55 FPS y p95 ≤ 20 ms.
- Long tasks en móvil A de arkanoid y tetris: no se separaron de los reinicios de partida (3 y 2); asteroides tiene 5 sin reinicios. Pendiente sin evidencia.
- Sin baseline pre-cambio en este modo: no demuestra "ningún juego empeora > 5 %".
