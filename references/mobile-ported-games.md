# Juegos portados a móvil — Estado de cobertura

Registro de qué juegos reales tienen controles táctiles (cruceta + A/B) y HUD compacto según la SPEC 10.
Actualizado por el agente `@mobile-porter`.

| Juego      | touch | Repetición | Puntero | HUD móvil | Fecha      | Notas |
| ---------- | ----- | ---------- | ------- | --------- | ---------- | ----- |
| asteroides | ✅    | ← → ↓      | —       | ✅        | 2026-12-07 | ←/→ rotar, ↑ propulsar, A disparar. |
| tetris     | ✅    | ← → ↓      | —       | ✅        | 2026-12-07 | ↑ y B rotan, A caída, ↓ baja. |
| arkanoid   | ✅    | ← →        | ✅      | ✅        | 2026-12-07 | `pointermove`/`pointerdown` en canvas. P/Esc y selector de nivel no accesibles en táctil. |
| snake      | ✅    | ← → ↓      | —       | ✅        | 2026-12-07 | 4 direcciones. |
| frogger    | ✅    | ← → ↓      | —       | ✅        | 2026-12-10 | 4 direcciones (un salto por keydown; mantener ← → ↓ repite saltos por la capa táctil). A/B sin uso. Canvas 640×560 con contain en CRT 4:3. Verificación táctil real pendiente. |
