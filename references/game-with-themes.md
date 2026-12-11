# Juegos con Skins — Estado de cobertura

Registro de qué juegos tienen implementado el sistema de 3 skins (classic, neon, retro).
Actualizado por el agente `@skin-designer`.

| Juego      | classic | neon | retro | setSkin | Fecha | Notas |
| ---------- | ------- | ---- | ----- | ------- | ----- | ----- |
| asteroides | ✅      | ✅   | ✅    | ✅      | 2026-12-07 | Canvas programático, sin limitaciones. Infra compartida creada (`skins.ts`, `setSkin` no-op en tetris/arkanoid/snake). |
| tetris     | ✅      | ✅   | ✅    | ✅      | 2026-12-11 | Canvas programático, solo colores (sin `shadowBlur` ni `ctx.filter`). `tetris/skins.ts` define tablero, cuadrícula, etiquetas, 8 piezas y brillo del bloque; classic conserva la paleta original. `setSkin` pone `frozenDrawn = false` para redibujar en pausa y game over (SPEC 12). |
| arkanoid   | ✅      | ✅   | ✅    | ✅      | 2026-12-07 | Spritesheet: no se recolorean sprites. Skin aplica a fondo, HUD, overlays y botones de pausa; sprites (bloques, paleta, pelota) usan `ctx.filter` (neon: saturate/brightness; retro: sepia/hue-rotate). Classic = `none`. |
| snake      | ✅      | ✅   | ✅    | ✅      | 2026-12-07 | Frutas son sprites (no recoloreables): skins cambian tablero, serpiente, ojos, HUD y overlays; las frutas usan `ctx.filter` (neon: saturate/brightness, retro: sepia). |
| frogger    | ✅      | ✅   | ✅    | ✅      | 2026-12-10 | Canvas programático (sin sprites), sin limitaciones. Incluye colores de barra de tiempo, parabrisas y ruedas por skin. |
