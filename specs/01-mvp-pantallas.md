# SPEC 01 — MVP visual de Arcade Vault (5 pantallas)

> **Status:** Implementado
> **Depends on:** Ninguna (el tema y estilos base ya están en `app/globals.css` y `app/layout.tsx`)
> **Date:** 2026-11-29
> **Objective:** Portar a Next.js (App Router) las 5 pantallas de `references/templates/` — biblioteca, detalle, reproductor, auth y salón de la fama — con datos mock y sin implementar ningún juego real.

---

## Por qué existe esta spec

`references/templates/` es un prototipo en React UMD + Babel con navegación por hash. El proyecto usa Next 16 con App Router, así que no se copia: se porta con rutas reales, Server Components por defecto y `'use client'` solo donde hay estado o eventos. `app/globals.css` ya contiene los estilos del template (`styles.css`); esta spec no los modifica salvo fallos puntuales.

## Alcance

**Dentro:**

- 5 pantallas con las rutas de abajo, fieles visualmente al template.
- Nav (con menú móvil) y footer compartidos en `app/layout.tsx`.
- Datos mock tipados en `app/_data/`.
- Sesión mock (login / invitado / cerrar sesión) con Context + `localStorage`.
- Reproductor con HUD, pantalla CRT decorativa, puntaje simulado, pausa, FIN, modal "Fin del juego" y guardado de score en `localStorage`.
- Filtros de biblioteca (búsqueda por nombre + categorías) y tabs por juego en el salón.
- Página 404 para `id` de juego inexistente.

**Fuera de alcance (specs futuras):**

- Cualquier juego jugable real (lógica, canvas, controles).
- Backend, base de datos, autenticación real, OAuth (Google/GitHub son botones inertes).
- Leaderboard real: las puntuaciones guardadas en `av_scores` no se muestran en el detalle ni en el salón.
- Contador de créditos dinámico (se queda fijo en `CRÉDITOS · 03`).
- Tests automatizados.
- Cambios en el tema/estilos base.

## Rutas

| Ruta | Pantalla | Tipo |
| --- | --- | --- |
| `/` | Biblioteca | Server page + `LibraryBrowser` client |
| `/juegos/[id]` | Detalle | Server page |
| `/juegos/[id]/jugar` | Reproductor | Server page + `GamePlayer` client |
| `/auth` | Iniciar sesión / Crear cuenta | Client form |
| `/salon` | Salón de la Fama | Server page + `HallBrowser` client |

## Modelo de datos

```ts
// app/_data/games.ts
export type GameColor = "cyan" | "magenta" | "yellow" | "green";
export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";

export type Game = {
  id: string;            // slug: "bloque-buster", "caida", ...
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;         // clase CSS ya existente en globals.css: "cover-bricks"...
  color: GameColor;
  best: number;
  plays: string;         // "12.4K"
};
export const GAMES: Game[];                              // los 8 del template
export const CATS: ("TODOS" | GameCategory)[];

// app/_data/scores.ts
export type ScoreRow = { rank: number; name: string; score: number; date: string };
export function seededScores(seed: number, count?: number): ScoreRow[]; // determinista

// app/_providers/session-provider.tsx
export type User = { name: string };                     // máx. 10 chars, mayúsculas
// Context: { user: User | null; login(u: User | null): void; signOut(): void; ready: boolean }
```

Claves de `localStorage`:

- `av_user` — `User` serializado (o ausente = invitado).
- `av_scores` — `{ game: string; score: number; name: string; at: number }[]`. Solo se escribe.

Convenciones:

- Números con `toLocaleString("es-ES")`.
- `seededScores` conserva el algoritmo del template; semillas: detalle `id.length * 17 + 3` (10 filas), salón `id.length * 23 + 7` (12 filas).
- Lectura de `localStorage` solo en `useEffect` (evita hydration mismatch); `ready` indica que ya se leyó.

## Archivos que aparecen o cambian

```
app/layout.tsx                      (cambia: Providers + Nav + <main className="av-main"> + Footer)
app/page.tsx                        (reemplaza scaffold: Biblioteca)
app/not-found.tsx
app/auth/page.tsx
app/salon/page.tsx
app/juegos/[id]/page.tsx
app/juegos/[id]/jugar/page.tsx
app/_data/games.ts
app/_data/scores.ts
app/_providers/session-provider.tsx
app/_components/nav.tsx             (client)
app/_components/footer.tsx
app/_components/game-card.tsx       (client: efecto tilt)
app/_components/library-browser.tsx (client: búsqueda + chips)
app/_components/auth-form.tsx       (client)
app/_components/leaderboard.tsx     (panel lateral del detalle)
app/_components/hall-browser.tsx    (client: tabs, podio, tabla, fila "tú")
app/_components/game-player.tsx     (client: HUD, CRT, modal)
```

## Plan de implementación

1. Crear `app/_data/games.ts` y `app/_data/scores.ts` portando `data.jsx` a TypeScript. Verificar: `npm run build` sin errores de tipos.
2. Crear `session-provider.tsx` (Context, `av_user`, `ready`) y `footer.tsx`; envolver `app/layout.tsx` con el provider y añadir el footer. Verificar: `/` carga sin errores.
3. Crear `nav.tsx` (`next/link`, activo por `usePathname`, contador de créditos, botón sesión, hamburguesa + panel móvil) y montarlo en el layout. Verificar: enlaces cambian de ruta; menú móvil abre y cierra.
4. Crear `game-card.tsx` y `library-browser.tsx`; reemplazar `app/page.tsx` con hero + filtros + grilla + estado vacío. Verificar: filtrar por texto y categoría; clic en tarjeta navega a `/juegos/[id]`.
5. Crear `leaderboard.tsx` y `app/juegos/[id]/page.tsx` con `generateStaticParams`, `await params` y `notFound()`; añadir `app/not-found.tsx`. Verificar: `/juegos/caida` renderiza; `/juegos/xyz` muestra 404.
6. Crear `game-player.tsx` y `app/juegos/[id]/jugar/page.tsx`: HUD, CRT, puntaje simulado, pausa, FIN, modal, guardado en `av_scores`. Verificar: botón JUGAR AHORA del detalle abre el reproductor.
7. Crear `auth-form.tsx` y `app/auth/page.tsx`: tabs entrar/crear, campo email solo en "crear", invitado, redirección a `/` tras enviar. Verificar: el nombre aparece en nav y en el HUD.
8. Crear `hall-browser.tsx` y `app/salon/page.tsx`: tabs por juego, podio, tabla, fila "tu mejor marca" solo con sesión. Verificar: cambiar tab cambia datos; cerrar sesión oculta la fila "tú".
9. Revisar responsive (≤ 768 px) en las 5 pantallas y corregir en `app/globals.css` solo si hay fallos visibles. Verificar: `npm run lint` y `npm run build` pasan.

## Criterios de aceptación

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] `/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/auth` y `/salon` responden 200 para los 8 ids de juego.
- [ ] `/juegos/inexistente` y `/juegos/inexistente/jugar` muestran `not-found`.
- [ ] La consola del navegador no muestra errores ni warnings de hidratación en ninguna pantalla.
- [ ] La biblioteca muestra 8 tarjetas; escribir "caí" deja 1; elegir PUZZLE deja 1; una búsqueda sin coincidencias muestra "NO HAY RESULTADOS".
- [ ] El detalle muestra portada, etiquetas, estadísticas y 10 filas de puntuaciones; la 1.ª, 2.ª y 3.ª tienen estilo top1/top2/top3.
- [ ] En el reproductor el puntaje sube solo, PAUSA lo detiene y muestra "EN PAUSA", REANUDAR lo retoma.
- [ ] FIN abre el modal con la puntuación final; GUARDAR PUNTUACIÓN añade una entrada a `localStorage["av_scores"]` y muestra "PUNTUACIÓN GUARDADA".
- [ ] JUGAR DE NUEVO reinicia puntaje, vidas y nivel; VOLVER AL VAULT navega a `/`.
- [ ] Enviar el formulario de `/auth` guarda `av_user` en mayúsculas (máx. 10 chars), muestra el nombre en el nav y redirige a `/`.
- [ ] "JUGAR COMO INVITADO" redirige a `/` sin `av_user`; el nav muestra "Iniciar Sesión".
- [ ] Cerrar sesión desde el nav elimina `av_user` y vuelve a mostrar "Iniciar Sesión".
- [ ] El salón muestra 8 tabs, podio con 3 puestos y 12 filas; con sesión aparece la fila "TU MEJOR MARCA", sin sesión no.
- [ ] A 375 px de ancho no hay scroll horizontal y el menú hamburguesa reemplaza los enlaces del nav.
- [ ] No quedan imports ni referencias al scaffold de Create Next App en `app/page.tsx`.

## Decisiones tomadas y descartadas

- **Sí:** rutas reales de App Router. URLs compartibles y encaja con `cacheComponents`. **No:** SPA con hash del template; ignora el framework.
- **Sí:** sesión mock en `localStorage` + Context, como el template. Mantiene el MVP sin backend. **No:** cookie en servidor; complejidad sin beneficio hasta tener auth real. **No:** sin sesión; se perdería la fila "tú" y el nombre en el HUD.
- **Sí:** reproductor idéntico al template con puntaje simulado. Valida HUD, modal y flujo de guardado antes de los juegos. **No:** versión estática; no demuestra el flujo.
- **Sí:** datos en `app/_data/` (carpeta privada junto a las rutas). **No:** `lib/`; el usuario prefirió co-ubicar con `app/`.
- **Sí:** componentes en `app/_components/`, un archivo por componente, `'use client'` solo en los que usan estado/eventos.
- **Sí:** reutilizar las clases CSS de `globals.css` tal cual. **No:** reescribir con utilidades Tailwind; duplicaría trabajo ya hecho.
- **Sí:** `av_scores` solo se escribe. **No:** mostrarlo en leaderboards; requiere decidir mezcla con datos mock (spec futura).
- **Sí:** botones Google/GitHub inertes, solo visuales.

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| Hydration mismatch por leer `localStorage` o `Math.random` en render | Leer `localStorage` solo en `useEffect` con flag `ready`; puntaje simulado solo dentro de `setInterval`. |
| `cacheComponents` exige envolver acceso dinámico en `<Suspense>` | Leer la guía en `node_modules/next/dist/docs/` antes del paso 2; `params` se espera con `await` y hay `generateStaticParams`. |
| `layout.tsx` actual usa `#root` envolviendo `children`; el CSS depende de `#root` | Mantener `#root` y colocar Nav/main/footer dentro. |
| Tamaño del trabajo (9 pasos, 5 pantallas) | Cada paso deja la app funcional; si crece, dividir en specs por pantalla. |
| `localStorage` bloqueado (modo privado) | Envolver lecturas/escrituras en `try/catch`; la app sigue como invitado. |

## Lo que **no** está en esta spec

- Juegos reales (ninguno de los 8).
- Backend, auth real u OAuth.
- Leaderboards alimentados por `av_scores`.
- Créditos dinámicos.
- Tests automatizados.
- Cambios al tema base.

Cada uno, si llega, va en su propia spec.
