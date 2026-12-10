# SPEC 10 — Controles táctiles para los juegos reales

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 07, SPEC 08, SPEC 09
> **Date:** 2026-12-07
> **Objective:** Hacer jugables en móvil los 4 juegos reales (`asteroides`, `tetris`, `arkanoid`, `snake`) con una cruceta y dos botones de acción superpuestos al canvas, el mismo esquema para todos, y un HUD compacto.

---

## Por qué existe esta spec

Los 4 juegos reales solo leen teclado (y ratón en Arkanoid). En un móvil el canvas escala y se ve, pero no responde: los specs 05, 07, 08 y 09 dejaron "controles táctiles" fuera de alcance. Además, en pantallas de 375–412 px el HUD del reproductor (jugador, puntuación, vidas, nivel, skin, PAUSA/FIN/SALIR) ocupa casi media pantalla y empuja el canvas fuera de vista (ver captura del usuario en Android, `192.168.50.34:3000`).

Hallazgos del código que condicionan el diseño:

- Los motores escuchan teclado en `window` (asteroides, tetris) o `document` (arkanoid, snake). Un `KeyboardEvent` lanzado en `document` con `bubbles: true` llega a ambos.
- Asteroides, tetris y snake leen `e.code`; **arkanoid lee `e.key`** (`ArrowLeft`/`ArrowRight`). El evento sintético debe llevar ambos campos.
- Asteroides usa estado de tecla (`keys[code]`, necesita `keydown` al pulsar y `keyup` al soltar). Tetris y snake actúan en cada `keydown` y **no tienen auto-repetición propia**: mantener pulsado solo funciona si la capa táctil repite el `keydown`.
- Arkanoid mueve la paleta con `mousemove` sobre el canvas; en táctil el navegador no emite `mousemove` al arrastrar.
- Todos los motores ignoran eventos cuyo `target` sea `INPUT` o `TEXTAREA`; el evento sintético se lanza en `document`, no se ve afectado.
- La pausa, el fin y el reinicio son de la plataforma (`game-player.tsx`); los motores no tienen teclas propias para ello (salvo `P`/`Escape` de Arkanoid, que no se exponen en táctil).

## Alcance

**Dentro:**

- Componente nuevo `TouchControls` (`app/_components/touch-controls.tsx`), renderizado dentro de `.crt`, **debajo de `.crt-screen`** (no superpuesto, para no tapar el juego; cambio pedido por el usuario tras probar en iPhone), para los juegos de `REAL_GAMES`:
  - **Cruceta a la izquierda:** 4 botones (`↑`, `←`, `→`, `↓`) en disposición de cruz.
  - **Dos botones de acción a la derecha:** `A` (Espacio) y `B` (tecla `X`).
- Mismo esquema visual en los 4 juegos. Cada juego declara en el registro qué botones usa; los no usados se dibujan atenuados y no responden.
- Entrada por **teclas sintéticas**: pointer events sobre cada botón → `KeyboardEvent` (`keydown`/`keyup`) en `document` con `key` y `code`. Cero cambios en los motores de asteroides, tetris y snake.
- Multitoque: cada botón gestiona su propio `pointerId` (p. ej. rotar + disparar a la vez en asteroides).
- Auto-repetición de `keydown` solo en `←`, `→`, `↓` mientras se mantienen pulsados.
- Arkanoid: además de la cruceta, **arrastrar el dedo sobre el canvas** mueve la paleta (cambio en su `engine.ts`: `mousemove` pasa a `pointermove`, y `pointerdown` mueve la paleta también).
- Visibilidad solo en dispositivos táctiles, por CSS `@media (pointer: coarse)`; en escritorio no aparecen ni ocupan sitio.
- HUD compacto en pantallas estrechas (`max-width: 720px`): una sola fila con PUNTUACIÓN, VIDAS y NIVEL; se oculta JUGADOR; PAUSA, FIN, SALIR y el selector de skin en una fila de botones pequeños; menos padding en `.av-player` y `.crt`; el pie `.crt-bottom` cabe en una línea.
- La línea de ayuda de teclado (`real.controls`) se oculta en táctil.
- `touch-action: none` en el canvas de los juegos reales para que el arrastre (Arkanoid) y los toques no desplacen ni hagan zoom en la página.
- Liberar todas las teclas sintéticas al pausar, al terminar la partida, al desmontar y al perder el foco (`blur`, `visibilitychange`, `pointercancel`).

**Fuera de alcance (specs futuras):**

- Gamepad físico.
- Gestos (swipe en Snake, tap para rotar en Tetris).
- Vibración háptica y sonido de botones.
- Exponer `P`/`Escape` y el selector de nivel de Arkanoid en táctil (el selector queda inaccesible en móvil; la pausa es el botón PAUSA de la plataforma).
- Controles configurables, reubicables o de tamaño ajustable por el jugador.
- Forzar o bloquear la orientación; modo pantalla completa.
- Cambios en los juegos simulados (no tienen entrada).
- Cambios de reglas, velocidades o balance para táctil.
- PWA / instalación, anti-trampa, tests automatizados.

## Rutas

Sin rutas nuevas. Cambia solo `/juegos/[id]/jugar`.

## Modelo de datos

Sin datos persistentes nuevos: ni Supabase ni `localStorage`. Sí hay tipos nuevos.

**1. Registro** (`app/_games/registry.ts`): campo `touch` en `RealGame`.

```ts
export type TouchButton = "up" | "down" | "left" | "right" | "a" | "b";

export type RealGame = {
  // ...campos existentes
  touch: Partial<Record<TouchButton, string>>; // botones activos → etiqueta accesible
};
```

Valores:

| Juego        | `touch`                                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| `asteroides` | `left: "ROTAR IZQUIERDA"`, `right: "ROTAR DERECHA"`, `up: "PROPULSAR"`, `a: "DISPARAR"`                         |
| `tetris`     | `left: "MOVER IZQUIERDA"`, `right: "MOVER DERECHA"`, `down: "BAJAR"`, `up: "ROTAR"`, `a: "CAÍDA"`, `b: "ROTAR"` |
| `arkanoid`   | `left: "PALETA IZQUIERDA"`, `right: "PALETA DERECHA"`                                                           |
| `snake`      | `up: "ARRIBA"`, `down: "ABAJO"`, `left: "IZQUIERDA"`, `right: "DERECHA"`                                        |

Un botón ausente de `touch` se dibuja atenuado (`opacity: 0.25`), con `disabled` y sin eventos.

**2. Mapa de teclas** (constante dentro de `touch-controls.tsx`, no exportada):

```ts
const KEYS: Record<
  TouchButton,
  { key: string; code: string; repeat: boolean }
> = {
  up: { key: "ArrowUp", code: "ArrowUp", repeat: false },
  down: { key: "ArrowDown", code: "ArrowDown", repeat: true },
  left: { key: "ArrowLeft", code: "ArrowLeft", repeat: true },
  right: { key: "ArrowRight", code: "ArrowRight", repeat: true },
  a: { key: " ", code: "Space", repeat: false },
  b: { key: "x", code: "KeyX", repeat: false },
};
```

`↑` no repite para que mantenerlo pulsado en Tetris no rote sin parar; en Asteroides y Snake no hace falta repetir.

**3. Componente.**

```tsx
// app/_components/touch-controls.tsx ("use client")
export function TouchControls({
  buttons, // RealGame["touch"]
  disabled, // paused || over
}: {
  buttons: RealGame["touch"];
  disabled: boolean;
}): JSX.Element;
```

Comportamiento:

- Cada botón es un `<button type="button" tabIndex={-1} aria-label={etiqueta}>`.
- `onPointerDown`: `preventDefault()` (evita foco y selección), `setPointerCapture`, `keydown` sintético, y si `repeat`, tras 220 ms un `setInterval` de 90 ms que repite el `keydown`.
- `onPointerUp` / `onPointerCancel` / `onLostPointerCapture`: cancela temporizadores y emite `keyup`. Un botón no emite `keyup` si no estaba pulsado.
- `onContextMenu`: `preventDefault()`. CSS: `user-select: none`, `-webkit-touch-callout: none`, `touch-action: none`.
- Un `useEffect` suelta todas las teclas pulsadas cuando `disabled` pasa a `true`, en `blur` de la ventana, en `visibilitychange` y al desmontar.
- Los eventos se crean con `new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true })` y se lanzan con `document.dispatchEvent`. El componente no usa `Math.random` ni `window`/`document` durante el render.

**4. Arkanoid** (`app/_games/arkanoid/engine.ts`): el listener `mousemove` del canvas pasa a `pointermove`; se añade `pointerdown` con la misma lógica de mover la paleta. `click` (selector de nivel con `ownPaused`) no cambia. El manejador acepta `MouseEvent` (un `PointerEvent` lo es), así que `pointerToCanvas` no cambia. `destroy()` quita ambos listeners nuevos.

## Archivos que aparecen o cambian

```
app/_components/touch-controls.tsx   (nuevo: cruceta + A/B, teclas sintéticas)
app/_components/game-player.tsx      (cambia: renderiza TouchControls en .crt-screen, clases para HUD compacto y línea de ayuda)
app/_games/registry.ts               (cambia: + tipo TouchButton y campo touch en los 4 juegos)
app/_games/arkanoid/engine.ts        (cambia: mousemove → pointermove, + pointerdown)
app/globals.css                      (cambia: estilos .touch-controls, HUD/CRT compactos, touch-action del canvas)
```

No cambian: `app/_games/asteroids/*`, `tetris/*`, `snake/*`, `app/_games/types.ts`, `app/_components/game-canvas.tsx`, `app/_data/*`, `app/_lib/*`, migraciones de Supabase. `references/` no se toca ni se importa.

## Plan de implementación

Antes del paso 1, leer en `node_modules/next/dist/docs/01-app/` la guía de Client Components (la versión de Next difiere de la memorizada).

1. **Registro.** Añadir `TouchButton` y el campo `touch` a `RealGame` con los valores de la tabla. Verificar: `npm run build` y `npm run lint` pasan; el reproductor no cambia.
2. **Componente.** Crear `touch-controls.tsx` y sus estilos en `globals.css` (`.touch-controls`, `.tc-dpad`, `.tc-actions`, `.tc-btn`; semitransparente, botones de 48 px, cruceta de ~144 px, esquina inferior izquierda y derecha con 12 px de margen; `display: none` salvo `@media (pointer: coarse)`). Aplicar `frontend-design` para el aspecto neón/CRT coherente con `btn`. Verificar: build y lint pasan.
3. **Integración.** En `game-player.tsx`, renderizar `<TouchControls buttons={real.touch} disabled={paused || over} />` dentro de `.crt`, justo debajo de `.crt-screen` y encima de `.crt-bottom`, solo si `real`; ocultar `real.controls` en táctil. Verificar: en escritorio no se ve nada nuevo; en modo táctil (DevTools "pointer: coarse" o móvil real) aparecen cruceta y A/B y los juegos responden.
4. **Arkanoid.** Cambiar `mousemove` a `pointermove` y añadir `pointerdown` en `engine.ts`, con `removeEventListener` en `destroy()`. Verificar: el ratón en escritorio sigue moviendo la paleta; en táctil el arrastre la mueve y la página no se desplaza.
5. **HUD y CRT compactos.** Estilos y clases en `game-player.tsx` y `globals.css` para `max-width: 720px`: fila de stats, JUGADOR oculto, botones pequeños, padding reducido, `.crt-bottom` en una línea, `touch-action: none` en el canvas de los juegos reales. Verificar: a 375×667 el canvas 4:3 completo cabe sin scroll vertical tras el HUD.
6. **Revisión final** en móvil real (misma red, `http://<IP-LAN>:3000`) o DevTools con emulación táctil: los 4 juegos, pausa, fin, JUGAR DE NUEVO.

El último paso no es "probar todo": eso son los criterios.

## Criterios de aceptación

Base:

- [x] `npm run lint` y `npm run build` terminan sin errores.
- [x] En escritorio (`pointer: fine`) no aparece ninguna capa táctil y el reproductor se ve y funciona igual que antes (teclado, ratón, línea de ayuda de teclado).
- [x] Los juegos simulados (`/juegos/<id>/jugar` fuera de `REAL_GAMES`) no muestran controles táctiles.
- [x] La consola no muestra errores ni warnings de hidratación en `/juegos/<id>/jugar` de los 4 juegos reales.
- [x] `grep -r "references/" app`, `grep -r "av_scores" app` y `grep -r "service_role" app` no devuelven resultados.
- [x] Los motores `asteroids`, `tetris` y `snake` no tienen cambios en el diff.

Controles:

- [x] En táctil, los 4 juegos muestran cruceta (4 botones en cruz) a la izquierda y dos botones A/B a la derecha, debajo de la pantalla del juego (sin tapar el canvas), con el mismo aspecto y posición.
- [x] Los botones no usados por el juego (según la tabla de `touch`) aparecen atenuados y no reaccionan; los usados reaccionan al primer toque.
- [x] Cada botón tiene `aria-label` con la etiqueta de la tabla.
- [x] **Asteroides:** `←`/`→` rotan la nave, `↑` propulsa mientras se mantiene, `A` dispara; se puede rotar y disparar a la vez con dos dedos.
- [x] **Tetris:** `←`/`→` mueven la pieza una celda por toque y repiten al mantener (220 ms de espera, luego cada ~90 ms); `↓` baja y repite; `↑` y `B` rotan una vez por toque sin repetir al mantener; `A` hace caída instantánea una vez por toque.
- [x] **Snake:** las 4 direcciones giran la serpiente; el giro de 180° se ignora igual que con teclado; el primer toque válido la pone en marcha.
- [x] **Arkanoid:** `←`/`→` mueven la paleta mientras se mantienen; arrastrar el dedo sobre el canvas mueve la paleta con la conversión de escala (el dedo sigue a la paleta a 375 px) y no se sale de `0`–`719`; el ratón en escritorio sigue funcionando.
- [x] Arrastrar o tocar el canvas y los botones no desplaza la página ni hace zoom; mantener pulsado un botón no abre el menú contextual ni selecciona texto.
- [x] Soltar un botón, cancelar el toque o sacar el dedo del botón libera la tecla: la nave deja de rotar/propulsar y la paleta deja de moverse (sin teclas pegadas).
- [x] Al pulsar PAUSA, al terminar la partida (modal FIN DEL JUEGO) y al cambiar de pestaña, se liberan las teclas pulsadas y los botones no mueven nada hasta reanudar.
- [x] Salir con SALIR y volver, o JUGAR DE NUEVO, no duplica eventos: un toque en `→` en Tetris mueve exactamente una celda.
- [x] El teclado físico sigue funcionando en paralelo en un dispositivo híbrido (táctil + teclado).

HUD y layout móvil (375×667 y 412×915):

- [x] A ≤ 720 px el HUD se muestra en dos columnas: stats (JUGADOR, PUNTUACIÓN, VIDAS, NIVEL en 2×2) y acciones (selector de skin, PAUSA, FIN, SALIR en 2×2), sin salirse del recuadro. Cambio pedido por el usuario tras probar en iPhone; sustituye a "una fila de stats sin JUGADOR".
- [x] El canvas 4:3 completo es visible sin scroll vertical dentro del reproductor a 375×667, y sin scroll horizontal.
- [x] El pie `.crt-bottom` no se parte en varias líneas.
- [x] Los controles táctiles quedan atenuados y sin respuesta con el juego en pausa; el modal FIN DEL JUEGO por encima de todo, y sus botones y el campo de nombre funcionan con toque.
- [x] A ≥ 721 px sin táctil, el HUD conserva su diseño actual (JUGADOR visible).

## Decisiones tomadas y descartadas

- **Sí:** controles **debajo** de la pantalla, no superpuestos (decisión del usuario tras probar en iPhone: tapaban zonas del juego, p. ej. los ladrillos y la paleta de Arkanoid). Se acepta que la página sea más alta y haya que hacer scroll hasta los controles.
- **Sí:** mismo esquema para los 4 juegos: cruceta + A/B, según la captura del usuario. **No:** esquema distinto por juego (híbrido gestos/botones); el usuario pidió uniformidad.
- **Sí:** los 4 juegos reales dentro de alcance. **No:** limitar a un piloto.
- **Sí:** teclas sintéticas en `document`. Los motores no cambian y respetan que no tienen teclas propias de pausa/reinicio. **No:** método nuevo en `GameEngine` (obliga a tocar los 4 motores y el contrato); **No:** pointer events dentro de cada motor.
- **Sí:** el evento lleva `key` **y** `code`, porque arkanoid lee `e.key` y el resto `e.code`.
- **Sí:** dos botones de acción (`A` = Espacio, `B` = `X`). Decisión del usuario; **No:** rombo de 4 botones ni botones de PAUSA/FIN en la capa (ya existen en el HUD).
- **Sí:** botones no usados atenuados y deshabilitados, no ocultos, para que la cruceta y A/B estén siempre en el mismo sitio entre juegos.
- **Sí:** repetición de `keydown` solo en `←`, `→`, `↓` (220 ms de espera, 90 ms de intervalo), porque Tetris/Snake no tienen auto-repetición. **No:** repetir `↑`, `A`, `B`; rotaría o dejaría caer piezas sin control.
- **Sí:** visibilidad por `@media (pointer: coarse)`, sin detección en JS: no hay mismatch de hidratación. **No:** mostrar siempre; ensucia el escritorio. **No:** forzar orientación; la API es poco fiable en iOS y el canvas 4:3 ya cabe en vertical.
- **Sí:** Arkanoid suma arrastre con el dedo además de la cruceta. Decisión del usuario; implica pasar `mousemove` a `pointermove` (el ratón sigue funcionando). `click` del selector de nivel no cambia.
- **Sí:** `P`/`Escape` y el selector de nivel de Arkanoid no se exponen en táctil. Riesgo aceptado: en móvil no se puede saltar de nivel. La pausa es el botón PAUSA.
- **Sí:** HUD compacto a ≤ 720 px (no por `pointer: coarse`): es un problema de ancho, no de dispositivo. JUGADOR se oculta en móvil; el selector de skin se conserva en la fila de botones. **No:** eliminar el HUD de React; es la fuente de PUNTUACIÓN/VIDAS/NIVEL.
- **Sí:** `touch-action: none` en el canvas de los juegos reales. Consecuencia aceptada: no se puede hacer scroll deslizando sobre el canvas; se hace desde el HUD o los márgenes.
- **Sí:** sin vibración ni sonido en los botones. **No:** añade permisos y comportamiento distinto en iOS.

## Riesgos identificados

| Riesgo                                                                                                  | Mitigación                                                                                                                   |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Los controles bajo la pantalla alargan la página; pantalla + HUD + controles pueden no caber en 667 px  | Controles fuera del canvas (no lo tapan); HUD compacto del paso 5; botón de 48 px; se juzga en el paso 6                     |
| Tecla pegada si se pierde el `pointerup` (cambio de pestaña, notificación, gesto del sistema)           | `setPointerCapture`, `pointercancel`/`lostpointercapture`, liberación en `blur`, `visibilitychange`, pausa, fin y desmontaje |
| Arkanoid lee `e.key` y el resto `e.code`; un evento incompleto falla en silencio en uno de ellos        | El evento sintético siempre lleva ambos; criterio por juego                                                                  |
| `mousemove` → `pointermove` cambia el comportamiento del ratón en Arkanoid                              | Mismo manejador y misma conversión de escala; criterio de regresión en escritorio                                            |
| Doble manejo: un toque dispara `pointerdown` y luego `click` (selector de nivel, inaccesible en táctil) | `click` solo actúa con `ownPaused`, que en táctil no se activa; sin efecto                                                   |
| Mantener `↓` en Tetris baja demasiado rápido con la repetición de 90 ms                                 | Valor ajustable en una constante; se valida en el paso 6                                                                     |
| Zoom por doble toque o scroll al tocar botones                                                          | `touch-action: none` en botones y canvas                                                                                     |
| Probar por LAN: el servidor de desarrollo puede bloquear el origen `192.168.x.x`                        | `next.config.ts` ya tiene cambios locales sin commit; comprobar si incluye `allowedDevOrigins` antes de probar en móvil real |
| Playwright MCP no emula `pointer: coarse` de forma fiable                                               | Verificar con DevTools (emulación de dispositivo) o móvil real                                                               |
| El HUD compacto rompe el diseño de escritorio                                                           | Estilos solo bajo `max-width: 720px`; criterio de regresión a ≥ 721 px                                                       |

## Lo que **no** está en esta spec

- Gamepad físico, gestos (swipe/tap), vibración y sonido de botones.
- `P`/`Escape` y selector de nivel de Arkanoid en táctil.
- Controles configurables, reubicables o redimensionables.
- Forzar orientación, pantalla completa y PWA.
- Cambios en juegos simulados, reglas o balance.
- Autenticación, anti-trampa y tests automatizados.

Cada uno, si llega, va en su propia spec.
