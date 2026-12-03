# Plantilla de spec de juego

Referencia que consulta `/add-game`. **No se copia literal**: es la forma que debe respetar la spec. Sustituye `<id>`, `<Nombre>`, `<TITULO>` y `NN`. Las secciones y los estados siguen `specs/05-juego-asteroides.md` y `specs/06-leaderboard-y-tabla-juegos.md`. El contrato técnico está en `contrato.md`.

---

## Cabecera

```markdown
# SPEC NN — Juego <Nombre> jugable con leaderboard

> **Status:** Borrador
> **Depends on:** SPEC 01, SPEC 04, SPEC 05, SPEC 06
> **Date:** YYYY-MM-DD
> **Objective:** Una sola frase: portar/crear el juego `<id>`, integrarlo en el reproductor y guardar su puntuación en Supabase.
```

Estados válidos: `Borrador`, `En revisión`, `Aprobado`, `Implementado`, `Obsoleto`. Estado inicial: `Borrador`.

## Por qué existe esta spec

Qué juego es, de dónde sale (`references/started-games/<carpeta>` o diseño nuevo), qué no se puede copiar tal cual (globals, `ctx`, teclas propias, reinicio propio) y qué ya resuelven SPEC 05 y 06. Si falta el registro genérico, explica por qué el Paso 1 lo crea.

## Alcance

**Dentro:**

- Entrada `<id>` en `GAMES` (posición al final) y portada `cover-<id>`.
- Motor en `app/_games/<id>/` con la lógica y los valores del original (modo port).
- Integración en el reproductor: HUD, pausa, overlay de fin y modal.
- Migración que siembra `<id>` en `games`; GUARDAR PUNTUACIÓN inserta en `scores`.
- (Solo si falta el registro) generalización del reproductor y migración de asteroides al registro.

**Fuera de alcance (specs futuras):**

- Controles táctiles y gamepad.
- Sonido y música (salvo decisión contraria).
- Mecánicas que el original no tenga.
- Autenticación, anti-trampa, tipos `Database`, tests.
- Cualquier otro juego simulado.

## Rutas

Sin rutas nuevas: `generateStaticParams` sobre `GAMES` crea `/juegos/<id>` y `/juegos/<id>/jugar`.

## Modelo de datos

Incluye, con valores reales:

1. Entrada nueva de `GAMES` (`id`, `title`, `short`, `long`, `cat`, `cover`, `color`, `best`, `plays`).
2. Migración `seed_<id>` con el `insert` en `games`.
3. Firma `create<Nombre>Game(canvas, callbacks): GameEngine` y la entrada del registro.
4. Estado interno del motor (nombres) y **constantes que no cambian** respecto al original.
5. Convenciones (las de `contrato.md` que aplican y las propias del juego).

## Archivos que aparecen o cambian

Lista en bloque de código con (nuevo) o (cambia). Siempre:

```
app/_data/games.ts                          (cambia: + entrada "<id>")
app/globals.css                             (cambia: + .cover-<id>)
app/_games/<id>/constants.ts                (nuevo)
app/_games/<id>/utils.ts                    (nuevo)
app/_games/<id>/entities.ts                 (nuevo)
app/_games/<id>/engine.ts                   (nuevo)
app/_games/registry.ts                      (cambia o nuevo: + <id>)
supabase/migrations/<timestamp>_seed_<id>.sql (nuevo)
```

Si falta el registro, añade: `app/_games/types.ts` (nuevo), `app/_components/game-canvas.tsx` (nuevo), `app/_components/game-player.tsx` (cambia), `app/juegos/[id]/page.tsx` (cambia), `app/_components/asteroids-canvas.tsx` (se elimina), `app/_games/asteroids/engine.ts` (cambia: tipos genéricos).

## Plan de implementación

Primera línea: leer las guías de `node_modules/next/dist/docs/01-app/` que apliquen y `search_docs` de Supabase si toca.

Cada paso deja el sistema funcional y tiene su verificación.

1. (Solo si falta el registro) Generalizar la integración (ver `contrato.md`). Verificar: asteroides igual que antes; `npm run lint` y `npm run build` pasan.
2. Entrada en `GAMES`, `.cover-<id>` y migración `seed_<id>` aplicada con `apply_migration`. Verificar: `/biblioteca` cuenta una tarjeta más, `/juegos/<id>` renderiza, `select id from games` incluye `<id>`.
3. `constants.ts` y `utils.ts`.
4. `entities.ts`, sin globals.
5. `engine.ts`: entrada, `update`, `draw` (HUD y overlay), bucle, pausa, `restart`, `destroy`, callbacks.
6. Registro de `<id>` y revisión del reproductor: controles, GUARDAR, responsive a 375 px.

El último paso no es "probar todo": eso son los criterios.

## Criterios de aceptación

Base (sustituye `<id>`; quita los que no apliquen y dilo en Decisiones):

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] `/biblioteca` muestra una tarjeta más; buscar el título deja 1; filtrar por su categoría incluye el juego.
- [ ] `/juegos/<id>` y `/juegos/<id>/jugar` responden 200; los juegos simulados siguen mostrando el puntaje simulado y sin GUARDAR.
- [ ] El home (`/`) muestra los mismos 6 juegos de antes.
- [ ] Al entrar a `/juegos/<id>/jugar` el canvas muestra el estado inicial del original y ambos HUD coinciden (puntuación, vidas, nivel).
- [ ] Las teclas de juego funcionan y la página no hace scroll al pulsarlas.
- [ ] PAUSA congela el juego y muestra "EN PAUSA"; REANUDAR continúa sin salto ni teclas pegadas.
- [ ] Cambiar de pestaña pausa el motor y volver no provoca un salto.
- [ ] Al terminar la partida el canvas muestra su overlay ~2 s y luego se abre el modal FIN DEL JUEGO con la puntuación final.
- [ ] Ninguna tecla reinicia desde el overlay de fin.
- [ ] FIN abre el modal con el puntaje actual y detiene el juego; escribir espacios en el campo de nombre funciona.
- [ ] GUARDAR PUNTUACIÓN inserta una fila con `game_id = '<id>'`, el nombre y la puntuación, y muestra "PUNTUACIÓN GUARDADA".
- [ ] Si la inserción falla, el modal muestra error y permite reintentar sin perder nombre ni puntuación; el botón no se pulsa dos veces mientras guarda.
- [ ] JUGAR DE NUEVO reinicia al estado inicial; VOLVER AL VAULT navega a `/biblioteca`.
- [ ] El salón muestra una tab más para `<id>` (vacía o con podio y filas) y `/juegos/<id>` muestra el leaderboard y "Partidas" y "Mejor global" reales.
- [ ] Salir con SALIR y volver no duplica el bucle ni los disparos o acciones por pulsación.
- [ ] La consola no muestra errores ni warnings de hidratación en `/juegos/<id>/jugar`.
- [ ] A 375 px el canvas ocupa el ancho de la pantalla CRT sin scroll horizontal.
- [ ] `grep -r "references/started-games" app`, `grep -r "av_scores" app` y `grep -r "service_role" app` no devuelven resultados.
- [ ] `get_advisors` (security) no reporta tablas sin RLS.

Añade criterios propios del juego: cada regla de puntuación, vidas, niveles, power-ups o colisiones del original, con números concretos.

## Decisiones tomadas y descartadas

Formato **Sí:** / **No:** con motivo breve. Registra siempre:

- Entrada nueva en el catálogo frente a sustituir un juego simulado.
- Qué pasa con el HUD, el fin de partida, las teclas propias y el reinicio.
- Sonido y assets dentro o fuera.
- Aspecto del canvas.
- Tope de puntuación frente al `CHECK`.
- Riesgo aceptado: cualquiera puede insertar una puntuación falsa con la llave publicable.

## Riesgos identificados

| Riesgo                                                               | Mitigación                                                                             |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| StrictMode ejecuta el efecto dos veces y deja dos bucles o listeners | `destroy` cancela rAF y quita listeners; criterio de no duplicación                    |
| Hydration mismatch por `Math.random` o `window` en render            | El motor solo corre en `useEffect`; el render devuelve solo el `<canvas>`              |
| `Espacio` activa el botón enfocado además de la acción del juego     | `preventDefault` en `keydown` y `keyup`; si persiste, desenfocar el botón tras el clic |
| Teclas pegadas al pausar o cambiar de pestaña                        | Vaciar `keys` y `justPressed`; escuchar `blur`                                         |
| Salto de `dt` al reanudar                                            | Reiniciar `lastTime`; `dt` con tope de 50 ms                                           |
| Canvas no 4:3 se deforma o deja bandas                               | Decisión de aspecto en la spec; verificar a 375 px                                     |
| Puntuación falsa con la llave publicable                             | Aceptado; `CHECK` limita rango y largo; anti-trampa en spec con auth                   |

Añade los riesgos propios del juego (assets pesados, física sensible a `dt`, etc.).

## Lo que **no** está en esta spec

Repite la lista de fuera de alcance. Cada uno, si llega, va en su propia spec.

---

## Reglas del documento

- Una idea por frase. Nombres concretos de archivo, clave o constante.
- Sin TODOs: una decisión pendiente se decide o se anota con su motivo.
- Sin funciones completas: solo firmas y estructuras de datos.
- Markdown estándar, que renderice en GitHub.
