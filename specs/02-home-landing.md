# SPEC 02 — Rediseño de la home como landing (template home-about)

> **Status:** Aprobado
> **Depends on:** SPEC 01
> **Date:** 2026-11-30
> **Objective:** Reemplazar la home actual (`/`, hoy la biblioteca) por la landing de `references/templates/home-about/` (solo diseño de Inicio), moviendo la biblioteca a `/biblioteca` y añadiendo el link "Acerca de" que apunta a una página "Próximamente".

---

## Por qué existe esta spec

El template `references/templates/home-about/` define dos pantallas nuevas: Inicio (landing) y Acerca de. Esta spec porta solo Inicio. La landing y la biblioteca no pueden convivir en `/`, así que la biblioteca se mueve a `/biblioteca` y los enlaces que apuntaban a `/` como "biblioteca" se redirigen. "Acerca de" queda como placeholder para no dejar un link muerto en el nav; su contenido es otra spec.

## Alcance

**Dentro:**

- Landing en `/` con las secciones del template: hero (silhouettes flotantes, título en 3 líneas, 2 CTAs, indicador "DESLIZA"), "¿Por qué Arcade Vault?" (4 features), "Juegos disponibles ahora" (6 mini-cards), stats (3 bloques), "Actividad en vivo" (últimas puntuaciones + top jugadores), precios + FAQ y CTA final.
- Animación `reveal` al hacer scroll (IntersectionObserver).
- Biblioteca (hero actual + `LibraryBrowser`) movida a `/biblioteca` sin cambios visuales.
- Nav (escritorio y panel móvil) con 4 links: Inicio, Biblioteca, Salón de la Fama, Acerca de.
- Ruta `/acerca-de` con página "Próximamente".
- CSS del template correspondiente a Inicio añadido a `app/globals.css`.
- Datos mock estáticos de la landing en `app/_data/home.ts`.

**Fuera de alcance (specs futuras):**

- Contenido, diseño y funcionalidad de la pantalla "Acerca de" del template (incluye el CSS `ABOUT PAGE`, `GAMEPAD`, variantes de tema `gp-*` y `gp-themer`).
- Panel de tweaks del template (`tw-*`) y `.spinner`.
- "Actividad en vivo" real: las filas son estáticas, no leen `av_scores` ni se actualizan.
- Cambiar el copy del template para que coincida con el catálogo real (la landing dice "12+ JUEGOS"; hay 8).
- Ocultar "CREAR CUENTA" / "EMPEZAR GRATIS" cuando hay sesión.
- Tests automatizados.
- Cambios a detalle, reproductor, auth o salón (salvo el destino de sus links de regreso).

## Rutas

| Ruta | Pantalla | Tipo |
| --- | --- | --- |
| `/` | Landing (nueva) | Server page + `Reveal` client |
| `/biblioteca` | Biblioteca (movida desde `/`) | Server page + `LibraryBrowser` client |
| `/acerca-de` | Próximamente (nueva) | Server page |

## Modelo de datos

```ts
// app/_data/home.ts
import type { GameColor } from "./games";

export type Feature = { icon: "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET"; title: string; desc: string; color: GameColor };
export type HomeStat = { n: string; u: string; s: string };
export type RecentScore = { player: string; game: string; score: number; ago: string; color: GameColor };
export type TopPlayer = { rank: number; player: string; score: number };
export type FaqItem = { q: string; a: string };

export const FEATURES: Feature[];          // 4, textos del template
export const HOME_STATS: HomeStat[];       // 3, textos del template
export const RECENT_SCORES: RecentScore[]; // 7, nombres/puntajes del template
export const TOP_PLAYERS: TopPlayer[];     // 5, nombres/puntajes del template
export const PRICING_FEATURES: string[];   // 6 viñetas del plan
export const FAQ: FaqItem[];               // 3
```

Convenciones:

- Textos, nombres y puntajes copiados tal cual de `home.jsx`.
- Números con `toLocaleString("es-ES")`.
- Mini-cards usan `GAMES.slice(0, 6)` de `app/_data/games.ts`; no se duplican datos de juegos.
- Barra de cada top jugador: ancho `100 - índice * 16` %.
- Sin estado nuevo ni persistencia. No se tocan `av_user` ni `av_scores`.

## Archivos que aparecen o cambian

```
app/page.tsx                            (reemplaza: landing)
app/biblioteca/page.tsx                 (nuevo: hero + LibraryBrowser, movido desde app/page.tsx)
app/acerca-de/page.tsx                  (nuevo: "Próximamente")
app/_data/home.ts                       (nuevo)
app/_components/reveal.tsx              (nuevo, client: IntersectionObserver)
app/_components/feature-icon.tsx        (nuevo: iconos pixel SVG)
app/_components/home-silhouettes.tsx    (nuevo: 8 silhouettes decorativas)
app/_components/mini-card.tsx           (nuevo: next/link)
app/_components/nav.tsx                 (cambia: links + sectionOf)
app/_components/hall-browser.tsx        (cambia: "VOLVER A LA BIBLIOTECA" → /biblioteca)
app/_components/game-player.tsx         (cambia: "VOLVER AL VAULT" → /biblioteca)
app/juegos/[id]/page.tsx                (cambia: "VOLVER AL VAULT" → /biblioteca)
app/globals.css                         (cambia: añade bloques HOME PAGE, ACTIVITY, PRICING)
```

`app/_components/auth-form.tsx` y `app/not-found.tsx` no cambian: siguen apuntando a `/`, que ahora es la landing.

## Plan de implementación

1. Crear `app/biblioteca/page.tsx` con el hero y `LibraryBrowser` actuales. Cambiar a `/biblioteca` los links de `hall-browser.tsx`, `game-player.tsx` y `juegos/[id]/page.tsx`. En `nav.tsx`, apuntar "Biblioteca" a `/biblioteca` (escritorio y móvil) y ajustar `sectionOf` (`/biblioteca` y `/juegos*` → biblioteca). `/` sigue mostrando la biblioteca hasta el paso 4. Verificar: `/biblioteca` filtra igual que antes; los 3 botones de regreso llevan a `/biblioteca`.
2. Copiar a `app/globals.css` los bloques del template `HOME PAGE` (hasta antes de `ABOUT PAGE`), `ACTIVITY` y `PRICING`. No copiar `.fade-in`/`fadeIn` (ya existen). Verificar: `npm run build` pasa y ninguna pantalla existente cambia.
3. Crear `app/_data/home.ts`, `feature-icon.tsx`, `home-silhouettes.tsx`, `reveal.tsx` y `mini-card.tsx`. Verificar: `npm run build` sin errores de tipos.
4. Reemplazar `app/page.tsx` con la landing: hero, "¿Por qué Arcade Vault?", "Juegos disponibles ahora" (con enlace "VER TODOS LOS JUEGOS →" a `/biblioteca`) y stats; CTAs "EXPLORAR JUEGOS" → `/biblioteca` y "CREAR CUENTA" → `/auth`. Verificar: `/` muestra las 4 secciones; clic en mini-card abre `/juegos/[id]`.
5. Añadir a la landing "Actividad en vivo" (botón "VER SALÓN →" a `/salon`), precios + FAQ ("EMPEZAR GRATIS" → `/auth`) y CTA final ("INSERTAR MONEDA →" → `/biblioteca`). Verificar: las 7 filas del ticker, los 5 top jugadores y las 3 preguntas FAQ se ven.
6. Crear `app/acerca-de/page.tsx` ("Próximamente" con botón a `/`) y añadir "Inicio" (→ `/`) y "Acerca de" (→ `/acerca-de`) al nav, escritorio y panel móvil, con estado activo por ruta. Verificar: los 4 links navegan y marcan el activo correcto.
7. Revisar responsive (≤ 840 px) y `prefers-reduced-motion` en `/`; corregir solo en `app/globals.css`. Verificar: `npm run lint` y `npm run build` pasan.

## Criterios de aceptación

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] `/`, `/biblioteca` y `/acerca-de` responden 200.
- [ ] `/` muestra, en orden: hero, "¿POR QUÉ ARCADE VAULT?", "JUEGOS DISPONIBLES AHORA", stats, "ACTIVIDAD EN VIVO", "PRECIOS" y "¿LISTO PARA JUGAR?".
- [ ] El hero muestra 8 silhouettes decorativas, el título "EL ARCADE / CLÁSICO ESTÁ / DE VUELTA" y los botones "EXPLORAR JUEGOS" y "CREAR CUENTA".
- [ ] "EXPLORAR JUEGOS", "VER TODOS LOS JUEGOS →" e "INSERTAR MONEDA →" navegan a `/biblioteca`.
- [ ] "CREAR CUENTA" y "EMPEZAR GRATIS →" navegan a `/auth`; "VER SALÓN →" navega a `/salon`.
- [ ] La sección de juegos muestra 6 mini-cards con los títulos de `GAMES[0..5]`; clic en una abre `/juegos/[id]` correspondiente.
- [ ] La sección de features muestra 4 tarjetas; stats muestra 3 bloques; actividad muestra 7 filas de puntuaciones y 5 top jugadores; las filas 1, 2 y 3 del top tienen clase `top1`, `top2`, `top3`.
- [ ] Las secciones con clase `reveal` pasan a visibles (`.in`) al entrar en el viewport.
- [ ] Con `prefers-reduced-motion: reduce` todo el contenido de `/` es visible sin scroll previo.
- [ ] `/biblioteca` se ve y se comporta igual que la antigua `/`: 8 tarjetas, "caí" deja 1, PUZZLE deja 1, sin coincidencias muestra "NO HAY RESULTADOS".
- [ ] "VOLVER AL VAULT" (detalle y reproductor) y "VOLVER A LA BIBLIOTECA" (salón) llevan a `/biblioteca`.
- [ ] El nav muestra Inicio, Biblioteca, Salón de la Fama y Acerca de; el link activo es el de la ruta actual (`/juegos/*` marca Biblioteca); el panel móvil muestra los mismos 4 más la cuenta.
- [ ] Enviar `/auth` redirige a `/` (landing) y el nav muestra el nombre del usuario.
- [ ] `/acerca-de` muestra "PRÓXIMAMENTE" y un botón que vuelve a `/`.
- [ ] La consola del navegador no muestra errores ni warnings de hidratación en `/`, `/biblioteca` y `/acerca-de`.
- [ ] A 375 px de ancho no hay scroll horizontal en `/`.
- [ ] `app/globals.css` no contiene reglas `.about*`, `.gp*`, `.tw-*` ni `.spinner`.

## Decisiones tomadas y descartadas

- **Sí:** `/` = landing y biblioteca en `/biblioteca`. Fiel al template (Inicio + Biblioteca como links separados). **No:** biblioteca debajo de la landing en `/`; alarga la página y se aleja del template. **No:** landing en otra ruta; la "home actual" no cambiaría.
- **Sí:** link "Acerca de" a una página "Próximamente". Evita link muerto y mantiene el nav del template. **No:** omitirlo (el usuario eligió incluirlo). **No:** `href="#"`; navegación inerte confunde.
- **Sí:** portar todas las secciones de la home, incluidos precios + FAQ. Es parte del diseño pedido.
- **Sí:** actividad en vivo y top con datos estáticos del template. **No:** leer `av_scores`; SPEC 01 lo dejó solo-escritura y mezclarlo con mock es una spec aparte.
- **Sí:** copy del template tal cual, incluido "12+ JUEGOS". Pedido: solo mejorar diseño. **No:** ajustar a 8; es decisión de contenido.
- **Sí:** reutilizar las clases CSS del template en `globals.css`, como SPEC 01. **No:** reescribir con utilidades Tailwind.
- **Sí:** `Reveal` como único client component nuevo (solo él necesita IntersectionObserver); el resto Server Components. **No:** `useReveal` global con `querySelectorAll` como en el template; no es idiomático en React.
- **Sí:** `auth-form` y `not-found` siguen apuntando a `/`. Menos cambios; la landing tiene CTAs claros a la biblioteca. **No:** redirigir a `/biblioteca` tras login; cambia el criterio de SPEC 01 sin necesidad.
- **Sí:** copiar solo el CSS de Inicio. **No:** traer CSS de About/gamepad/tweaks; no se usa y pertenece a otra spec.

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| `.reveal` parte con `opacity: 0`: si falla JS o la hidratación, secciones quedan invisibles | Regla `@media (prefers-reduced-motion: reduce)` que fuerza `opacity: 1; transform: none`; `Reveal` marca `.in` de inmediato si no existe `IntersectionObserver`. |
| Hydration mismatch por `toLocaleString` o animaciones dependientes del cliente | Formatear con `"es-ES"` fijo (igual que SPEC 01); `Reveal` solo toca clases dentro de `useEffect`. |
| Enlaces olvidados a `/` que esperan la biblioteca | Lista cerrada en "Archivos que cambian" (3 componentes + nav); verificarlo con búsqueda de `href="/"` tras el paso 1. |
| `cacheComponents` | Landing y datos son estáticos; sin acceso a request APIs. Leer la guía en `node_modules/next/dist/docs/` antes del paso 4. |
| Tamaño de `app/globals.css` y colisión de selectores con CSS existente | Copiar solo los bloques listados; no duplicar `.fade-in`/`fadeIn`. |
| Estilo de `.hero-scroll` (`bottom: -20px`) y silhouettes se solapan en móvil | Revisar en paso 7 a 375 px y corregir solo en CSS. |

## Lo que **no** está en esta spec

- Pantalla "Acerca de" real (contenido, gamepad interactivo, temas).
- Panel de tweaks del template.
- Actividad y ranking reales o alimentados por `av_scores`.
- Corregir el copy "12+ JUEGOS" al catálogo real.
- Ocultar CTAs de registro con sesión iniciada.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
