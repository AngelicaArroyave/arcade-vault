# SPEC 11 — Apariencia Gamepad MK-II para los controles táctiles

> **Status:** Aprobado
> **Depends on:** SPEC 10
> **Date:** 2026-12-09
> **Objective:** Rediseñar los controles táctiles de los juegos reales para que se vean igual que el gamepad neón de `references/gamepad-assets/` (carcasa, cruceta con hub, botones B/A redondos con efecto 3D), sin cambiar su comportamiento.

---

## Por qué existe esta spec

SPEC 10 entregó cruceta + A/B funcionales pero con un aspecto mínimo: botones de 48 px con borde fino y recorte de esquinas, sin carcasa. El equipo diseñó una referencia visual, el "Gamepad MK-II" (`references/gamepad-assets/gamepad.html` y la captura `gamepad-neon.png`), y se pide igualarla.

Hallazgos que condicionan el diseño:

- La referencia es HTML/CSS/JS standalone. No se importa (regla del proyecto: nada de `references/` en `app/`); se porta su CSS y su marcado a `touch-controls.tsx` y `globals.css`.
- La lógica de entrada de SPEC 10 (teclas sintéticas, multitoque, auto-repetición, liberación de teclas) es correcta y **no se toca**. El script de la referencia solo alterna una clase `on`; no emite teclas.
- La referencia coloca **B (cian) a la izquierda y A (magenta) a la derecha** en fila. Hoy A es cian y B magenta, en diagonal. Los colores se invierten.
- La referencia usa `Press Start 2P`, ya cargada en el proyecto (`--pixel`). Los tokens `--cyan`, `--magenta`, `--ink-dim`, `--ink-faint`, `--line`, `--bg` ya existen en `app/globals.css`.
- Los controles siguen siendo solo táctiles (`@media (pointer: coarse)`), así que el efecto de teclado físico de la referencia solo aplica a dispositivos híbridos.

## Alcance

**Dentro:**

- Carcasa del mando alrededor de cruceta y A/B: panel redondeado con degradado vertical `#1c1c28 → #0c0c14`, borde `var(--line)`, borde interior cian tenue (`::before`), trama de puntos (`::after`) y sombra cian, igual que `.gp` de la referencia. Radio 22 px (16 px a ≤ 620 px).
- Cruceta: 4 botones cuadrados con degradado, borde sutil y sombra inferior sólida (`0 4px 0 #050507`), flecha SVG triangular rellena (en lugar de los glifos `↑←→↓`), en cruz de 156 px (144 px a ≤ 620 px).
- Hub central de la cruceta: cuadro oscuro con degradado radial y gema cian en rombo con animación `pulse-led` (2 s). Decorativo: `aria-hidden`, sin eventos.
- Botones de acción: B cian a la izquierda y A magenta a la derecha, en fila, círculos de 74 px (64 px a ≤ 620 px), borde 2 px del color, brillo especular, glow exterior, letra `B`/`A` en `--pixel` 22 px con glow y anillo punteado exterior que aparece al pulsar.
- Efecto de pulsación: el botón baja 3 px (cruceta) o 4 px y escala 0.97 (A/B), el glow se intensifica y la flecha de la cruceta gana `drop-shadow` cian. Se activa con `:active` y con el atributo `data-on` (ver siguiente punto).
- Resaltado por teclado físico (dispositivos híbridos): el componente escucha `keydown`/`keyup` de las teclas que mapea (`ArrowUp/Down/Left/Right`, `Space` → A, `x` → B) y marca `data-on` en el botón correspondiente. Solo reacciona a eventos con `isTrusted === true`, para no duplicar el efecto de los `KeyboardEvent` sintéticos que el propio componente lanza.
- Botones no usados por el juego: siguen atenuados (`opacity: 0.25`), `disabled` y sin eventos, como en SPEC 10. En pausa o fin (`data-off`) el conjunto se atenúa (`opacity: 0.35`) y no responde, como en SPEC 10.
- Estilos de la referencia ≤ 620 px portados tal cual (cruceta 144 px, botones de 46 px, A/B de 64 px).

**Fuera de alcance (specs futuras):**

- Mostrar el gamepad en escritorio o en pantallas anchas sin táctil. Sigue `@media (pointer: coarse)`.
- Atajos `WASD` y `Z/J/X/K` en la entrada o en el resaltado. Se mantienen las teclas de SPEC 10.
- Cualquier cambio de comportamiento: mapa de teclas, auto-repetición, multitoque, liberación de teclas, pausa, `touch` del registro.
- Cambios en los motores de los juegos, `registry.ts`, `types.ts`, `game-canvas.tsx` o el HUD.
- Etiquetas visibles por juego sobre los botones (los botones muestran siempre `A` y `B`; la etiqueta accesible sigue en `aria-label`).
- Vibración háptica, sonido de botones, controles configurables o de tamaño ajustable.
- Mover o reubicar el gamepad (sigue debajo de `.crt-screen`).
- Tests automatizados.

## Rutas

Sin rutas nuevas. Cambia solo la apariencia en `/juegos/[id]/jugar` de los 4 juegos reales.

## Modelo de datos

Sin datos nuevos: ni Supabase, ni `localStorage`, ni tipos. `TouchButton`, `RealGame["touch"]`, `KEYS` y la firma de `TouchControls({ buttons, disabled })` no cambian.

Cambios de estructura solo en el marcado del componente:

```tsx
// app/_components/touch-controls.tsx — forma del JSX (ilustrativa)
<div
  className="touch-controls"
  role="group"
  aria-label="Gamepad"
  data-off={disabled || undefined}
>
  <div className="tc-body">
    <div className="tc-dpad">
      {/* up, left, right, down: <button class="tc-btn tc-dp tc-up" data-on?> con <svg class="tc-arrow"> */}
      <div className="tc-hub" aria-hidden="true">
        <span className="tc-gem" />
      </div>
    </div>
    <div className="tc-actions">
      {/* b, a: <button class="tc-btn tc-ab tc-b"> con <span class="tc-ring"> y <span class="tc-letter"> */}
    </div>
  </div>
</div>
```

Convenciones:

- Se conservan los nombres de clase `touch-controls`, `tc-dpad`, `tc-actions`, `tc-btn`, `tc-up|down|left|right|a|b`, y la regla `.keys-help { display: none }` en táctil, para no romper `game-player.tsx`.
- Clases nuevas: `tc-body`, `tc-dp`, `tc-ab`, `tc-arrow`, `tc-hub`, `tc-gem`, `tc-ring`, `tc-letter`. Estado de pulsación visual: `data-on`.
- Orden visual de acciones: B, A (izquierda → derecha). El orden en el DOM sigue el orden visual.
- Los colores de A y B pasan a tokens CSS locales (`--ab-mid`, `--ab-deep`, `--ab-glow`) como en la referencia.

## Archivos que aparecen o cambian

```
app/_components/touch-controls.tsx   (cambia: marcado nuevo —carcasa, flechas SVG, hub, anillo, letra—, orden B/A, listener de teclado físico → data-on)
app/globals.css                      (cambia: se reemplaza el bloque "touch controls" por los estilos del gamepad MK-II, dentro de @media (pointer: coarse))
```

No cambian: `app/_components/game-player.tsx`, `app/_games/*` (registro, tipos, motores), `app/_data/*`, `app/_lib/*`, migraciones de Supabase. `references/` no se toca ni se importa.

## Plan de implementación

Antes del paso 1, leer `references/gamepad-assets/gamepad.html` (CSS y marcado) y aplicar la skill `frontend-design` para mantener coherencia con el resto del neón/CRT.

1. **Marcado.** En `touch-controls.tsx`, sustituir los glifos de texto por flechas SVG, añadir `tc-body`, `tc-hub`/`tc-gem`, `tc-ring` y `tc-letter`, y renderizar las acciones en orden B, A. La lógica de pulsación no cambia. Verificar: `npm run lint` y `npm run build` pasan; en táctil los botones siguen respondiendo (aún sin el estilo final).
2. **Carcasa y cruceta.** En `globals.css`, reemplazar los estilos del bloque `touch controls` por la carcasa (`.touch-controls` + `::before`/`::after`), la cruceta (`.tc-dp`, `.tc-arrow`, hub, gema, `@keyframes pulse-led`) y las medidas ≤ 620 px. Verificar: en emulación táctil se ve la carcasa con la cruceta y el hub; escritorio sin cambios.
3. **Botones A/B.** Estilos de `.tc-ab` (círculo, degradados, glow, letra, anillo), colores B cian / A magenta con tokens `--ab-*`, y estados `:active` y `[data-on]` para cruceta y A/B. Verificar: pulsar baja el botón, aparece el anillo y el glow.
4. **Estados atenuados.** Mantener `:disabled` (`opacity: 0.25`, sin eventos) y `[data-off]` (`opacity: 0.35`, sin eventos) sobre el nuevo diseño. Verificar: con un juego que no use `A`/`B` (p. ej. Snake) esos botones se ven apagados y no reaccionan; en pausa todo el mando se apaga.
5. **Teclado físico.** En `touch-controls.tsx`, `useEffect` que escuche `keydown`/`keyup` en `document`, ignore eventos con `isTrusted === false`, y alterne `data-on` por referencia al botón (sin `setState` por tecla ni `window`/`document` en el render). Quitar los listeners al desmontar. Verificar: en un dispositivo híbrido o con emulación táctil + teclado, pulsar `→` ilumina el botón derecho.

## Criterios de aceptación

Base:

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] En escritorio (`pointer: fine`) no aparece el gamepad y el reproductor se ve igual que antes.
- [ ] Los juegos simulados no muestran el gamepad.
- [ ] La consola no muestra errores ni warnings de hidratación en `/juegos/<id>/jugar` de los 4 juegos reales.
- [ ] `grep -r "references/" app`, `grep -r "av_scores" app` y `grep -r "service_role" app` no devuelven resultados.
- [ ] El diff no toca `app/_games/`, `game-player.tsx` ni `touch-controls.tsx` fuera del marcado, el listener de teclado físico y el orden de acciones (la lógica `press`/`release`/`fire`/`KEYS` queda intacta).

Apariencia (comparada con `gamepad-neon.png`, en emulación táctil a 375×667 y 412×915):

- [ ] El mando se ve dentro de una carcasa oscura redondeada con borde cian tenue, borde interior y trama de puntos, debajo de la pantalla del juego.
- [ ] La cruceta muestra 4 botones en cruz con flecha triangular y un hub central con gema cian que pulsa.
- [ ] A la derecha hay dos botones redondos en fila: `B` cian a la izquierda y `A` magenta a la derecha, con la letra en fuente pixel.
- [ ] Al pulsar un botón de la cruceta, baja y brilla cian; al pulsar A/B, baja, escala y muestra el anillo punteado.
- [ ] A ≤ 620 px las medidas son: cruceta 144 px, botones de cruceta 46 px, A/B 64 px.
- [ ] Los botones no usados por el juego se ven atenuados y no reaccionan; en pausa o fin todo el mando se atenúa y no responde.
- [ ] El gamepad completo (carcasa incluida) cabe en el ancho de 375 px sin scroll horizontal.

Comportamiento (regresión de SPEC 10):

- [ ] Cada botón conserva su `aria-label` por juego (la etiqueta accesible no cambia).
- [ ] Asteroides: rotar y disparar a la vez con dos dedos sigue funcionando.
- [ ] Tetris: `→` mueve exactamente una celda por toque y repite al mantener (220 ms, luego ~90 ms); `↑`/`B` rotan una vez; `A` hace caída instantánea.
- [ ] Snake: las 4 direcciones giran la serpiente.
- [ ] Arkanoid: `←`/`→` mueven la paleta mientras se mantienen; no hay teclas pegadas al soltar o cancelar el toque.
- [ ] Al pulsar PAUSA, terminar la partida o cambiar de pestaña se liberan las teclas y el mando no responde hasta reanudar.
- [ ] Con teclado físico en un dispositivo híbrido, pulsar una flecha, `Espacio` o `X` ilumina el botón correspondiente, y un toque en pantalla no deja el botón iluminado tras soltarlo.

## Decisiones tomadas y descartadas

- **Sí:** solo táctil (`@media (pointer: coarse)`). Mantiene los criterios de regresión de escritorio de SPEC 10. **No:** mostrarlo siempre o en pantallas anchas; cambia el layout de escritorio y obliga a reabrir esa spec.
- **Sí:** carcasa completa como en la captura. **No:** botones sueltos sobre el fondo; no sería "igual a la referencia". Coste aceptado: unos ~60 px más de alto de página bajo el canvas.
- **Sí:** B cian izquierda / A magenta derecha, en fila, como la referencia. Se invierten los colores actuales (A cian, B magenta). Solo cambia el estilo: A sigue siendo `Space` y B `X`.
- **Sí:** efecto 3D de pulsación y hub con gema pulsante (pedidos por el usuario). El hub es decorativo, no es un botón.
- **Sí:** resaltado por teclado físico, solo para las teclas que el mando ya mapea y solo con eventos `isTrusted`. **No:** reaccionar a los eventos sintéticos propios; ya los cubre `:active`, y así se evita el doble manejo.
- **No:** atajos `WASD` y `Z/J/X/K` de la referencia. No se pidieron; cambiarían el mapeo de SPEC 10 y los motores ya leen sus propias teclas.
- **Sí:** copiar el CSS de la referencia a `globals.css` y el marcado a `touch-controls.tsx`. **No:** importar o incrustar `gamepad.html`; la regla del proyecto prohíbe usar `references/` en `app/`.
- **Sí:** conservar nombres de clase de SPEC 10 y la firma del componente. Así `game-player.tsx` y el registro no cambian.
- **Sí:** flechas SVG en vez de glifos de texto: la referencia las usa y se renderizan igual en todas las fuentes.
- **Sí:** botones A/B siempre rotulados `A` y `B`; la acción real va en `aria-label`. **No:** etiquetas visibles por juego (no están en la referencia).

## Riesgos identificados

| Riesgo                                                                                                           | Mitigación                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| La carcasa, el padding y el tamaño mayor de los botones empujan el mando fuera de pantalla en 667 px de alto     | La página ya acepta scroll hasta los controles (SPEC 10); se reduce el padding vertical de `.tc-body` si no cabe |
| Botones de 46 px en cruceta quedan por debajo de los 48 px de SPEC 10                                            | La referencia usa 46 px en ≤ 620 px; se admite. Si hay toques fallidos, subir a 48 px en la medida de la cruceta |
| `data-on` por teclado y `:active` por toque se pisan o dejan el botón iluminado                                  | `data-on` solo con eventos `isTrusted`; se limpia en `keyup`, `blur` y al desmontar                              |
| `filter: drop-shadow`, glow y trama de puntos penalizan el rendimiento en móviles lentos mientras corre el juego | Efectos solo en estados pulsados; trama en `::after` estática. Se valida en móvil real                           |
| Las `transition` y el `transform` de pulsación interfieren con `setPointerCapture` o `touch-action`              | Se conserva `touch-action: none` y los handlers de SPEC 10 sin cambios; criterios de regresión por juego         |
| Playwright MCP no emula `pointer: coarse` de forma fiable                                                        | Verificar con DevTools (emulación de dispositivo) o móvil real                                                   |
| Mantener dos puntos de verdad visual (la referencia y `globals.css`)                                             | La referencia queda como mock; el CSS de `app/` es la fuente. No se sincronizan automáticamente                  |

## Lo que **no** está en esta spec

- Gamepad en escritorio o pantallas anchas sin táctil.
- Atajos `WASD` y `Z/J/X/K`.
- Cambios de comportamiento, de teclas o de motores.
- Etiquetas visibles por juego, vibración, sonido y controles configurables.
- Reubicar el mando, orientación forzada, pantalla completa y PWA.
- Gamepad físico (Gamepad API).
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
