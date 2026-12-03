---
name: add-game
description: Diseña la spec de un juego jugable con leaderboard en Supabase integrado en la plataforma Arcade Vault, portado desde references/started-games/ o creado desde cero. Úsalo antes de escribir código de un juego nuevo.
disable-model-invocation: true
argument-hint: "<carpeta de references/started-games> | <descripción del juego>"
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(date:*), Bash(wc:*)
---

# /add-game — Diseñador de specs de juegos

## Contexto de sesión

Fecha de hoy (úsala en la cabecera de la spec, nunca la adivines):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ no existe"`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "No hay references/started-games/"`

Juegos ya portados y registro genérico (si `registry.ts` no aparece, falta el registro):
!`ls app/_games/ 2>/dev/null || echo "No hay app/_games/"`

---

Esta skill produce **una spec** para añadir un juego real (con motor en canvas, HUD, pausa, fin de partida y leaderboard en Supabase) a la plataforma. **No escribes código.** Tu trabajo es analizar el origen, preguntar lo que no esté definido y guardar `specs/NN-juego-<id>.md`. La implementación la hace después `/spec-impl`.

La referencia de cómo queda un juego integrado son `specs/05-juego-asteroides.md` (motor + reproductor) y `specs/06-leaderboard-y-tabla-juegos.md` (Supabase). El contrato técnico que toda spec debe cumplir está en `contrato.md` (mismo directorio que esta skill). La estructura de la spec está en `template.md`.

Responde en el idioma del prompt inicial. Las specs del repo están en español: la spec generada va en español, con los mismos estados y encabezados que `05` y `06`.

## Flujo

Sigue las cuatro fases en orden. **No te saltes la Fase 3**: las preguntas son el valor de la skill.

### Fase 1 — Contexto del proyecto

1. Lee `CLAUDE.md` (o `AGENTS.md` / `README.md` si no existe).
2. Lee `specs/05-juego-asteroides.md`, `specs/06-leaderboard-y-tabla-juegos.md` y las dos specs más recientes del listado, para copiar convenciones y vocabulario.
3. Lee `contrato.md` y `template.md`.
4. Lee `app/_data/games.ts`: ids ya usados, posición de cada juego y el `slice(0, 6)` del home.
5. Comprueba si existe `app/_games/registry.ts`. Si **no existe**, la spec incluirá el paso de generalización descrito en `contrato.md`.
6. Si `$ARGUMENTS` está vacío, pide una descripción de una sola frase. Si no cabe en una frase, propón dividirlo.

### Fase 2 — Analizar el origen

**Modo port**: `$ARGUMENTS` coincide con una carpeta de `references/started-games/`.

- Lee todos sus `.js`, `index.html`, `README.md`, `CLAUDE.md` y el listado de `assets/`. Usa `wc -l` para medir.
- Haz un inventario y llévalo a la spec:
  - constantes y valores de gameplay
  - entidades o clases
  - máquina de estados
  - teclas y entrada (teclado, ratón)
  - HUD y overlays del canvas
  - globals que hay que meter en una closure
  - assets, sprites y sonidos
  - tamaño del canvas y relación de aspecto
  - puntuación máxima alcanzable
- Marca los **conflictos con la plataforma** y pregunta por cada uno:
  - teclas propias de pausa o reinicio (p. ej. `P`/`Esc`, `Espacio` para reiniciar)
  - pantalla de victoria o fin de juego distinto de "sin vidas"
  - selectores de nivel o menús propios
  - sonido
  - canvas que no es 4:3 (`crt-screen` es 4:3)
  - juego sin vidas o sin niveles (los callbacks `onLives` y `onLevel` necesitan decisión)
- La lógica y los valores de gameplay se portan **sin cambios**. No añadas mecánicas que el original no tenga.

**Modo nuevo**: sin carpeta de referencia. Pregunta por mecánica, controles, puntuación, vidas o condición de fin, y niveles. Debe ser un juego original; no reproduzcas un juego comercial concreto (nombre, personajes, arte o niveles).

Nunca modifiques ni importes `references/` desde `app/`.

### Fase 3 — Preguntas en bloques de 3 a 5

Usa `AskUserQuestion` en bloques de 3 a 5. Recomendación primero, con su motivo. Si una respuesta abre otra feature grande, propón otra spec y pregunta si queda fuera.

Cubre siempre:

1. **Catálogo.** `id` (kebab-case, único), `title`, `cat`, `color`, portada `cover-<id>`. ¿Entrada nueva o sustituye a un juego simulado? Por defecto entrada nueva, al final de `GAMES`, para no cambiar el home.
2. **HUD.** ¿Se conserva el HUD del canvas y además se notifica a React (como en 05)? Por defecto sí.
3. **Fin de partida.** Overlay en el canvas ~2 s y luego el modal FIN DEL JUEGO. ¿Cómo se trata una victoria? El reinicio propio del juego se elimina; solo queda JUGAR DE NUEVO.
4. **Teclas.** Controles finales y texto de la línea de ayuda. Las teclas de pausa propias se eliminan o se asignan a la pausa de la plataforma.
5. **Assets y sonido.** Dentro o fuera de alcance. Si entran, van a `public/games/<id>/`.
6. **Aspecto del canvas.** Resolución interna, y cómo encaja en `crt-screen` si no es 4:3.
7. **Puntuación.** ¿Puede superar 1.000.000 (`CHECK` de `scores`)? Si sí, decidir el tope.
8. **Cierre.** ¿Alguna decisión ya tomada que no se deba reabrir?

**Cuándo parar:** cuando puedas responder, sin suponer nada: qué archivos aparecen o cambian, cuál es el primer paso y cuál el último, y cómo se verifica.

Si el usuario quiere saltarse las preguntas, avísale del coste y, si insiste, anótalo en "Decisiones" ("Definición rápida sin aclaraciones detalladas").

### Fase 4 — Escribir y guardar

1. Número: el mayor de `specs/` + 1, con dos dígitos. Slug: `juego-<id>`.
2. Rellena la estructura de `template.md`. Incluye los criterios de aceptación y riesgos base de ese archivo, con `<id>` sustituido, más los específicos del juego.
3. Si falta `app/_games/registry.ts`, el **Paso 1 del plan** es la generalización de `contrato.md`, y la spec lista los archivos que cambian por ello.
4. Incluye en el plan la migración que siembra la fila en `games` y su aplicación con `apply_migration`.
5. Cabecera: estado `Borrador`, `Depends on` con las specs reales de las que depende (comprueba que existen en `specs/`), fecha del contexto de sesión.
6. Escribe el archivo directamente en `specs/NN-juego-<id>.md`. No pidas permiso salvo que ya exista.
7. Si no existe `specs/.spec-config.yml`, no lo crees: lo gestiona `/spec`.
8. Confirma al usuario: ruta del archivo, que está en `Borrador` y que debe cambiarlo a `Aprobado` tras leerla, y el siguiente paso `/spec-impl NN-juego-<id>`. **Para ahí.**

## Reglas duras

- No escribas código ni modifiques archivos fuera de `specs/`.
- No implementes la spec ni propongas hacerlo tras guardarla.
- No inventes decisiones: pregunta.
- No añadas mecánicas, power-ups ni sonidos que el original no tenga.
- Fuera de alcance por defecto, salvo que el usuario diga otra cosa: controles táctiles, gamepad, autenticación, anti-trampa, tipos `Database` generados, tests y reemplazar juegos simulados.
- Sin TODOs en la spec: una decisión pendiente se decide o se anota con su motivo.
- Los criterios de aceptación son booleanos y verificables.
- Tono directo; preguntas numeradas y concretas.
