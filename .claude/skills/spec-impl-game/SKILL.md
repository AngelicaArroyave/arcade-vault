---
name: spec-impl-game
description: Implementa una spec aprobada de un juego (NN-juego-<id>) siguiendo exactamente el flujo de /spec-impl y, al terminar y verificar los criterios, lanza en secuencia (nunca en paralelo) los agentes @skin-designer, luego @mobile-porter y por último @game-performance-booster para ese juego.
disable-model-invocation: true
argument-hint: <NN-juego-id>
allowed-tools: Read, Glob, Grep, Edit, Write, Agent, AskUserQuestion, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(git add:*), Bash(git commit:*), Bash(git show:*), Bash(cat:*), Bash(ls:*), Bash(npm:*)
---

# /spec-impl-game — Implementador de specs de juegos + skins + móvil + rendimiento

Variante de `/spec-impl` para specs de juegos (`specs/NN-juego-<id>.md`, generadas con `/add-game`). Implementa la spec con el mismo flujo y, al terminar, encadena `@skin-designer`, después `@mobile-porter` y por último `@game-performance-booster`.

Responde siempre en español.

## Contexto de sesión

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ no existe"`

Config del flujo:
!`cat specs/.spec-config.yml 2>/dev/null || echo "Sin archivo de config — por defecto: AutoCreateBranch: true, AutoCommitSteps: false"`

---

## Instrucciones

Argumento recibido: `$ARGUMENTS`

### Fase 0 — Validar que es una spec de juego

1. Resuelve el archivo en `specs/` como en la Fase 1 de `/spec-impl` (nombre completo, solo número o solo slug). Si `$ARGUMENTS` está vacío, lista las specs y pide el nombre exacto; detente.
2. Debe ser una spec de juego: slug `juego-<id>`, o bien la spec registra un juego en `REAL_GAMES` (`app/_games/registry.ts`). Si no lo es, detente e indica usar `/spec-impl`.
3. Extrae el `<game-id>` (del slug o de la spec). Guárdalo: lo usarás en las Fases 6 y 7.

### Fases 1–4 — Delegar en /spec-impl

`/spec-impl` no se puede invocar con la herramienta Skill (tiene `disable-model-invocation`). Lee `.claude/skills/spec-impl/SKILL.md` y sigue sus **Fases 1 a 4 exactamente** (identificar spec, validar estado "Aprobado", rama `spec-NN-slug`, resumen de la spec, implementación paso a paso con pausas de revisión, flags `AutoCreateBranch` / `AutoCommitSteps`, reglas de ambigüedad y fuera de alcance). Usa `$ARGUMENTS` como argumento y el contexto de sesión de arriba. No dupliques ni reinterpretes sus reglas: `spec-impl` es la fuente de verdad.

Si `spec-impl` se detiene (estado no aprobado, spec no encontrada, cambios sin commitear sin confirmación, espera de respuesta), este comando también se detiene. **No avances a la Fase 5** hasta completar el último paso del plan.

### Fase 5 — Verificar criterios de aceptación

Tras el último paso:

1. Recorre los criterios de aceptación de la spec uno a uno: `npm run lint`, `npm run build`, Playwright cuando aplique.
2. Confirma que `<game-id>` está en `REAL_GAMES` de `app/_games/registry.ts`.
3. Muestra el checklist con ✅/❌.
4. Si **algún criterio falla**, detente: explica qué falla y **no lances los agentes**.

### Fase 6 — @skin-designer

Solo si la Fase 5 pasó. Lanza **un solo** agente con la herramienta `Agent`, `subagent_type: "skin-designer"`, con un prompt como:

```
<game-id>
Implementa las 3 skins (classic, neon, retro) para este juego. No puedes preguntar al usuario: si encuentras algo que requiere confirmación (p. ej. skins ya existentes), no continúes y repórtalo.
```

Espera su resultado. Resúmelo al usuario. Si falla o queda bloqueado, **detente y no lances `@mobile-porter`**.

### Fase 7 — @mobile-porter

Solo si la Fase 6 terminó bien (**secuencial, nunca en paralelo**). Lanza **un solo** agente con `Agent`, `subagent_type: "mobile-porter"`, con un prompt como:

```
<game-id>
Porta este juego a móvil siguiendo la SPEC 10. No puedes preguntar al usuario: si algo requiere confirmación, no continúes y repórtalo. El dev server debería estar en http://localhost:3000; si no corre, indícalo en tu reporte.
```

Espera su resultado y resúmelo, incluyendo el checklist de la SPEC 10 y la validación táctil manual que el agente pida al usuario.

### Fase 8 — @game-performance-booster

Solo si la Fase 7 terminó bien (**secuencial, nunca en paralelo**). Lanza **un solo** agente con `Agent`, `subagent_type: "game-performance-booster"`, con un prompt como:

```
<game-id>
Audita y corrige el rendimiento de este juego siguiendo la SPEC 12. No puedes preguntar al usuario: lo que requiera confirmación (CSS compartido, game-canvas.tsx, game-player.tsx, quitar o simplificar efectos visibles) no lo apliques y repórtalo. Servidor: http://localhost:3000 si corre; si no, indícalo en tu reporte. Si Playwright no está disponible, haz solo la auditoría estática y marca todo como "sin medir".
```

Espera su resultado y resúmelo: tabla de hallazgos, cambios aplicados, medición antes/después y lo que quedó sin verificar o pendiente de confirmación del usuario. Si falla o queda bloqueado, informa y continúa a la Fase 9 señalándolo.

### Fase 9 — Cierre

Presenta:

- Spec implementada y criterios verificados.
- Skins: cobertura en `references/game-with-themes.md`.
- Móvil: cobertura en `references/mobile-ported-games.md`.
- Rendimiento: cobertura en `references/performance-reviewed-games.md`.

Recuerda al usuario: cambiar el estado de la spec a `Implementado` y hacer el commit final antes de mergear. Respeta `AutoCommitSteps`: no commitees si el usuario no lo pide.

---

## Reglas

- Los agentes se lanzan **uno después del otro**: `@skin-designer` primero, `@mobile-porter` después y `@game-performance-booster` al final. Nunca en paralelo.
- Nunca hagas push.
- No modifiques `.claude/skills/spec-impl/SKILL.md` ni las definiciones de los agentes.
- Lo que no está en la spec va a otra spec; los agentes solo tocan lo que su definición permite.
