# SPEC 04 — Cimientos de Supabase en Next.js

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-12-02
> **Objective:** Dejar Supabase conectado a la app Next.js (dependencias, variables de entorno, clientes de navegador y de servidor y un endpoint de verificación) sin cambiar ninguna pantalla ni crear tablas.

---

## Por qué existe esta spec

"Implementar Supabase" cubre al menos cuatro áreas: conexión, autenticación, puntuaciones y mensajes de contacto. Hacerlo en una sola spec toca más de tres áreas del sistema. Esta spec cubre solo la primera: la capa de conexión, que las demás reutilizan. El proyecto Supabase ya está enlazado al MCP en `.mcp.json` (`project_ref=wtdhnfppcdgkcnkivkho`), pero la app no tiene dependencias, clientes ni variables de entorno de Supabase. La sesión mock (`av_user`, `av_scores` en `localStorage`) y el envío de contacto simulado de SPEC 03 siguen intactos.

## Alcance

**Dentro:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Variables de entorno `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, documentadas en `.env.example` (commiteado); los valores reales viven en `.env.local` (ya ignorado por git).
- Módulo que lee y valida las variables con error claro si faltan.
- Cliente de navegador (`createBrowserClient`) y cliente de servidor (`createServerClient` con `cookies()` de `next/headers`).
- Route Handler `GET /api/supabase/health` que comprueba que URL y llave son válidas y que el proyecto responde.
- Nota en `CLAUDE.md` con la ubicación de los clientes, las variables y la regla de no usar `service_role`.

**Fuera de alcance (specs futuras):**

- Autenticación real (Supabase Auth, método de login, `proxy.ts` para refrescar sesión). La sesión mock de SPEC 01 no se toca.
- Tablas, migraciones, RLS, `supabase/migrations/` y tipos generados (`generate_typescript_types`): no hay esquema todavía.
- Puntuaciones reales (`av_scores`, leaderboard en detalle y salón).
- Guardar mensajes de contacto en la base de datos; `send-contact-email.ts` no cambia.
- Llave `service_role` o cualquier secreto de servidor.
- Supabase CLI y entorno local (`supabase start`).
- Realtime, Storage y Edge Functions.
- Tests automatizados.

## Rutas

| Ruta                   | Pantalla                         | Tipo                |
| ---------------------- | -------------------------------- | ------------------- |
| `/api/supabase/health` | Verificación de conexión (nueva) | Route Handler `GET` |

Ninguna pantalla existente cambia.

## Modelo de datos

Esta spec no introduce tablas ni datos persistentes. Solo define variables de entorno y firmas de módulos.

Variables de entorno (`.env.local`, no commiteado; plantilla en `.env.example`):

| Variable                               | Uso                                                              |
| -------------------------------------- | ---------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | URL del proyecto: `https://wtdhnfppcdgkcnkivkho.supabase.co`.    |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Llave publicable (`sb_publishable_...`), segura en el navegador. |

```ts
// app/_lib/supabase/env.ts  (puro, importable desde cliente y servidor)
export function getSupabaseEnv(): { url: string; publishableKey: string }; // lanza Error si falta alguna

// app/_lib/supabase/client.ts  (navegador)
export function createClient(): SupabaseClient; // createBrowserClient

// app/_lib/supabase/server.ts  (solo servidor)
export async function createClient(): Promise<SupabaseClient>; // createServerClient + cookies()
```

Respuestas de `GET /api/supabase/health`:

| Caso                                   | Status | Body                                               |
| -------------------------------------- | ------ | -------------------------------------------------- |
| Variables válidas y proyecto responde  | 200    | `{ "ok": true }`                                   |
| Falta alguna variable                  | 503    | `{ "ok": false, "error": "MISSING_ENV" }`          |
| Proyecto no responde o llave rechazada | 502    | `{ "ok": false, "error": "SUPABASE_UNREACHABLE" }` |

Convenciones:

- Las variables se leen con acceso estático (`process.env.NEXT_PUBLIC_SUPABASE_URL`), requisito de Next para que se inlineen en el cliente.
- El body de `/api/supabase/health` nunca incluye la URL, la llave ni el texto del error original.
- Los clientes viven en `app/_lib/supabase/`, junto al resto de `app/_lib/`.
- Los clientes no se tipan con `Database`: sin esquema no hay tipos que generar.
- El cliente de servidor se crea por petición, nunca en una variable de módulo (requisito de Fluid compute y de `cacheComponents`).

## Archivos que aparecen o cambian

```
package.json                            (cambia: + @supabase/supabase-js, @supabase/ssr)
package-lock.json                       (cambia)
.env.example                            (nuevo: nombres de variables sin valores)
app/_lib/supabase/env.ts                (nuevo)
app/_lib/supabase/client.ts             (nuevo)
app/_lib/supabase/server.ts             (nuevo)
app/api/supabase/health/route.ts        (nuevo: GET)
CLAUDE.md                               (cambia: sección Supabase)
```

`.env.local` lo crea el usuario con sus valores; no entra al repo. `.mcp.json` no cambia.

## Plan de implementación

1. Leer en `node_modules/next/dist/docs/01-app/` las guías de variables de entorno, Route Handlers y `cookies()` con `cacheComponents`; consultar `search_docs` del MCP de Supabase para "Server-Side Auth Next.js" (`@supabase/ssr`) y confirmar la API vigente. Instalar `@supabase/supabase-js` y `@supabase/ssr`; crear `.env.example` con las dos variables vacías. Verificar: `npm run build` pasa y `git status` no lista `.env.local`.
2. Crear `app/_lib/supabase/env.ts` con `getSupabaseEnv()`. Verificar: `npm run build` sin errores de tipos.
3. Crear `app/_lib/supabase/client.ts` y `app/_lib/supabase/server.ts`. Verificar: `npm run build` y `npm run lint` pasan.
4. Crear `app/api/supabase/health/route.ts`: llama a `getSupabaseEnv()`, crea el cliente de servidor y hace `fetch` a `${url}/auth/v1/health` con la cabecera `apikey`; mapea los resultados a la tabla de respuestas. Verificar con `curl` contra `npm run dev`: con `.env.local` correcto → 200; sin `.env.local` → 503; con llave alterada → 502.
5. Añadir a `CLAUDE.md` una sección "Supabase" (ubicación de los clientes, nombres de variables, no usar `service_role`, `proxy.ts` pendiente para la spec de auth). Verificar: la sección existe y no contiene valores de llaves.

## Criterios de aceptación

- [x] `npm run lint` y `npm run build` terminan sin errores.
- [x] `package.json` lista `@supabase/supabase-js` y `@supabase/ssr` en `dependencies`.
- [x] `.env.example` existe, lista `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sin valores y está en git; `.env.local` no está en git.
- [x] Con `.env.local` válido, `GET /api/supabase/health` responde 200 `{ "ok": true }`.
- [x] Sin `.env.local`, `GET /api/supabase/health` responde 503 `{ "ok": false, "error": "MISSING_ENV" }`.
- [x] Con la llave alterada, `GET /api/supabase/health` responde 502 `{ "ok": false, "error": "SUPABASE_UNREACHABLE" }`.
- [x] Ninguna respuesta de `/api/supabase/health` contiene la URL del proyecto ni la llave.
- [x] `app/_lib/supabase/client.ts` y `app/_lib/supabase/server.ts` exportan `createClient`; `server.ts` no se importa desde ningún archivo con `"use client"`.
- [x] `grep -r "service_role" app` no devuelve resultados.
- [x] `/`, `/biblioteca`, `/auth`, `/salon` y `/acerca-de` responden 200 y su contenido no cambia respecto a SPEC 01–03.
- [x] `localStorage` conserva `av_user` y `av_scores` con el mismo comportamiento de SPEC 01.
- [x] La consola del navegador no muestra errores ni warnings nuevos en `/`.
- [x] `CLAUDE.md` contiene la sección "Supabase" sin valores de llaves.

## Decisiones tomadas y descartadas

- **Sí:** spec solo de cimientos; auth, puntuaciones y contacto en specs aparte. Decisión del usuario; "Supabase" completo toca más de tres áreas. **No:** una spec con todo el stack; no cabe en una frase y mezcla decisiones de cuatro dominios.
- **Sí:** sin autenticación y sin `proxy.ts` aquí. Decisión del usuario. El `proxy.ts` solo refresca sesiones, que todavía no existen; se añade en la spec de auth. **No:** incluir `proxy.ts` ahora; middleware activo sin consumidor.
- **Sí:** sin tablas ni migraciones. Decisión del usuario; el esquema llega con la funcionalidad que lo usa (puntuaciones, contacto). **No:** `supabase/migrations/` vacío; carpeta sin uso. **No:** tipos `Database` generados; no hay esquema.
- **Sí:** llave publicable `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Decisión del usuario; es el nombre vigente de la llave. **No:** `ANON_KEY` legacy. **No:** `service_role`; un secreto de servidor no hace falta para cimientos y su fuga da acceso total.
- **Sí:** `@supabase/ssr` con cliente de navegador y de servidor separados. Es el patrón oficial para App Router y deja las cookies listas para la spec de auth. **No:** un único `createClient` de `supabase-js` compartido; no maneja cookies en servidor.
- **Sí:** cliente de servidor creado por petición. Evita compartir estado entre usuarios y respeta `cacheComponents`. **No:** instancia global a nivel de módulo.
- **Sí:** `GET /api/supabase/health` como verificación. Sin tablas es la forma de comprobar URL y llave de punta a punta. **No:** consulta a una tabla; no existe ninguna. **No:** verificar solo con el MCP; no prueba el `.env.local` de la app.
- **Sí:** `getSupabaseEnv()` con error explícito. Un `undefined` silencioso falla tarde y lejos del origen. **No:** `process.env.X!` repartido por los clientes.
- **Sí:** `.env.example` commiteado y `.env.local` ignorado. El `.gitignore` ya excluye `.env.local`. **No:** commitear valores reales aunque la llave sea publicable; mala práctica y cuesta rotarla.
- **Sí:** el health no expone detalles del error. Evita filtrar URL o llave. **No:** devolver `error.message` del fetch.

## Riesgos identificados

| Riesgo                                                                               | Mitigación                                                                                                         |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| API de `@supabase/ssr` distinta a la de la documentación memorizada                  | Paso 1 consulta `search_docs` y las guías vigentes antes de escribir los clientes.                                 |
| `cookies()` en el cliente de servidor choca con `cacheComponents` en rutas estáticas | Solo se usa en el Route Handler (dinámico); ninguna página lo importa en esta spec. Leer la guía antes del paso 3. |
| El usuario no tiene `.env.local` al verificar                                        | El paso 4 incluye el caso 503; la llave se obtiene en el panel de Supabase o con `get_publishable_keys` del MCP.   |
| Variables `NEXT_PUBLIC_*` no se inlinean si se leen dinámicamente                    | Acceso estático `process.env.NEXT_PUBLIC_...` dentro de `env.ts`.                                                  |
| `/api/supabase/health` público en producción permite sondear el proyecto             | Solo devuelve `ok`/código genérico; si molesta, se restringe o elimina en la spec de auth.                         |
| Importar `server.ts` desde un componente cliente rompe el build                      | Criterio de aceptación explícito y `next/headers` falla en compilación.                                            |

## Lo que **no** está en esta spec

- Autenticación real, `proxy.ts` y sustitución de `av_user`.
- Tablas, migraciones, RLS y tipos generados.
- Puntuaciones reales en detalle y salón.
- Mensajes de contacto en la base de datos.
- Llave `service_role`, Supabase CLI, Realtime, Storage y Edge Functions.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
