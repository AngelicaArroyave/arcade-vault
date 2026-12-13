# SPEC 14 — Registro, login y autenticación con Supabase Auth

> **Status:** Aprobado
> **Depends on:** SPEC 01 (pantalla `/auth` y sesión mock), SPEC 04 (clientes Supabase en `app/_lib/supabase/`), SPEC 06 (guardado de puntuaciones en `game-player.tsx`)
> **Date:** 2026-12-13
> **Objective:** Sustituir la sesión mock (`av_user`) por autenticación real con Supabase Auth (registro, login con correo+contraseña o Google/GitHub, confirmación de correo, recuperación de contraseña, cierre de sesión y edición del nombre de jugador), manteniendo el modo invitado y sin tocar el esquema de `scores`.

---

## Por qué existe esta spec

`/auth` es hoy un mock (SPEC 01): cualquier usuario/contraseña "entra" y solo guarda `{ name }` en `localStorage` (`av_user`). SPEC 04 dejó los clientes de Supabase y avisó de que el `proxy.ts` para refrescar sesiones llegaría con la spec de auth.

El pedido original también incluía ligar las puntuaciones a `user_id`. Esa parte toca la tabla `scores`, sus RLS y el leaderboard, y junto con auth abarca más de tres áreas del sistema. Decisión del usuario: **dividir en dos specs**. Esta (14) cubre autenticación y sesión; la **spec 15** (futura) ligará `scores.user_id`. Hasta entonces las puntuaciones se guardan igual que hoy (nombre libre, sin `user_id`), con el nombre del usuario logueado como valor por defecto.

## Alcance

**Dentro:**

- Registro con correo + contraseña + nombre de jugador (`/auth`, pestaña "CREAR CUENTA"), con **confirmación de correo obligatoria**: sin confirmar no hay sesión.
- Login con correo + contraseña (pestaña "INICIAR SESIÓN"). El campo "Usuario" del mock pasa a ser "Correo electrónico" en el login; "Usuario" (nombre de jugador) solo existe en el registro.
- Login/registro con **Google** y **GitHub** (OAuth vía Supabase). Los botones del mock pasan a funcionar.
- Ruta de callback `GET /auth/callback` que intercambia el `code` (confirmación de correo, OAuth y recuperación) por sesión y redirige.
- Recuperar contraseña: enlace "¿Olvidaste tu contraseña?" en `/auth`, pantalla `/auth/olvide` (pide correo) y `/auth/restablecer` (fija la nueva contraseña con la sesión de recuperación).
- Cierre de sesión real (`signOut` de Supabase) desde el nav.
- Pantalla `/perfil` (solo con sesión) para ver el correo y cambiar el nombre de jugador.
- Nombre de jugador guardado en `user_metadata.username` (sin tabla nueva). Regla: 3–10 caracteres `A-Z`, `0-9`, `_`; se guarda en mayúsculas; **no único**.
- Para OAuth, el nombre inicial se deriva del nombre/login del proveedor, normalizado a la regla; si queda vacío o menor de 3, se rellena con `PLAYER` + 4 dígitos. Se edita después en `/perfil`.
- `SessionProvider` pasa a leer la sesión de Supabase (conserva `useSession()` con `user`, `signOut`, `ready`) y deja de usar `av_user`.
- `proxy.ts` en la raíz para refrescar la sesión en cada petición.
- Modo invitado: "JUGAR COMO INVITADO" sigue existiendo (sin sesión, nombre libre al guardar puntuación).
- Mensajes de error y estados de carga en español para cada formulario.
- Nota en `CLAUDE.md` sobre auth y la configuración manual necesaria en el panel de Supabase.

**Fuera de alcance (specs futuras):**

- `scores.user_id`, cambios de RLS de `scores` y leaderboard por usuario (spec 15). `scores`, `games` y sus políticas no cambian; no hay migración en esta spec.
- Tabla `profiles` y unicidad del nombre de jugador.
- Otros proveedores (Apple, Discord…), magic link, MFA y verificación en dos pasos.
- Eliminar cuenta, cambiar correo, avatar y preferencias.
- Roles, administradores y rutas protegidas distintas de `/perfil` y `/auth/restablecer`.
- Plantillas de correo personalizadas y SMTP propio (se usa el de Supabase por defecto).
- Limitar intentos de login (rate limiting) más allá de lo que da Supabase.
- Migrar o conservar sesiones `av_user` existentes: se ignoran.
- Tests automatizados.

## Rutas

| Ruta                | Pantalla                                                        | Tipo                |
| ------------------- | --------------------------------------------------------------- | ------------------- |
| `/auth`             | Login / registro (cambia: formularios reales)                   | Página              |
| `/auth/callback`    | Intercambio de `code` por sesión y redirección                  | Route Handler `GET` |
| `/auth/olvide`      | Pedir enlace de recuperación (nueva)                            | Página              |
| `/auth/restablecer` | Fijar nueva contraseña (nueva, requiere sesión de recuperación) | Página              |
| `/perfil`           | Ver correo y editar nombre de jugador (nueva, requiere sesión)  | Página              |

Redirecciones: si ya hay sesión, `/auth` y `/auth/olvide` redirigen a `/`. Sin sesión, `/perfil` y `/auth/restablecer` redirigen a `/auth`. `/auth/callback` acepta `next` solo si es una ruta interna que empieza por `/` y no por `//` (evita open redirect); si falta o es inválido, va a `/`.

## Modelo de datos

Sin tablas ni migraciones nuevas. Los datos viven en Supabase Auth.

```ts
// Metadatos del usuario en auth.users (user_metadata)
type UserMetadata = {
  username: string; // 3–10, /^[A-Z0-9_]{3,10}$/, en mayúsculas
};

// app/_providers/session-provider.tsx (el contrato público se mantiene)
export type User = { name: string; email: string }; // name = user_metadata.username
type SessionContextValue = {
  user: User | null; // null = invitado o sin sesión
  signOut: () => Promise<void>;
  ready: boolean; // false hasta resolver la sesión inicial
};
```

`login(u)` desaparece del contexto: el login lo hace el formulario con el cliente de Supabase y `onAuthStateChange` actualiza el contexto. Todos los consumidores actuales (`nav.tsx`, `game-player.tsx`, `auth-form.tsx`) usan solo `user`, `signOut` o `login`; se adaptan.

Validación (módulo compartido, usado por cliente y por Server Actions/handlers):

```ts
// app/_lib/auth-validation.ts
export const USERNAME_RE = /^[A-Z0-9_]{3,10}$/;
export function normalizeUsername(raw: string): string; // trim + toUpperCase
export function validateEmail(v: string): string | null; // mensaje de error o null
export function validatePassword(v: string): string | null; // mínimo 8 caracteres
export function validateUsername(v: string): string | null;
export function usernameFromProvider(raw: string | undefined): string; // normaliza o genera PLAYERnnnn
```

Convenciones:

- Contraseña: mínimo 8 caracteres (mismo valor configurado en Supabase Auth).
- Los mensajes de error de Supabase no se muestran crudos: se mapean a textos en español (credenciales inválidas, correo ya registrado, correo sin confirmar, enlace caducado, demasiados intentos, error genérico). "Credenciales inválidas" no distingue entre correo inexistente y contraseña errónea.
- `localStorage` deja de guardar `av_user`; la sesión vive en cookies gestionadas por `@supabase/ssr`. `av_skin_<id>` no cambia.

### Configuración manual en Supabase (no automatizable desde el repo)

- Auth → Providers: Email habilitado con "Confirm email" activo; Google y GitHub habilitados con sus Client ID/Secret.
- Auth → URL Configuration: Site URL y Redirect URLs con `http://localhost:3000/auth/callback` y la URL de producción `/auth/callback`.
- Password minimum length = 8.

Cada paso queda documentado en `CLAUDE.md`. Los secretos de Google/GitHub se guardan solo en el panel de Supabase, nunca en el repo ni en `.env*`.

## Archivos que aparecen o cambian

```
proxy.ts                                  (nuevo: refresca sesión con @supabase/ssr)
app/_lib/supabase/proxy.ts                (nuevo: helper updateSession usado por proxy.ts)
app/_lib/auth-validation.ts               (nuevo: validaciones y normalización)
app/_lib/auth-errors.ts                   (nuevo: mapeo de errores de Supabase a español)
app/_providers/session-provider.tsx       (cambia: sesión de Supabase, sin av_user)
app/_components/auth-form.tsx             (cambia: formularios reales, OAuth, enlace "olvidé")
app/_components/forgot-form.tsx           (nuevo)
app/_components/reset-form.tsx            (nuevo)
app/_components/profile-form.tsx          (nuevo)
app/_components/nav.tsx                   (cambia: signOut real, enlace a /perfil)
app/_components/game-player.tsx           (cambia: nombre por defecto desde user.name; ajustar uso de la sesión)
app/auth/page.tsx                         (cambia: redirige si hay sesión)
app/auth/callback/route.ts                (nuevo: GET)
app/auth/olvide/page.tsx                  (nuevo)
app/auth/restablecer/page.tsx             (nuevo)
app/perfil/page.tsx                       (nuevo)
app/globals.css                           (cambia: estilos de errores/avisos de formulario y perfil, si hacen falta)
CLAUDE.md                                 (cambia: sección Supabase/Auth, rutas, sesión)
```

No cambian: `supabase/migrations/`, `app/_lib/scores.ts`, `app/_games/*`, `registry.ts`, `app/_data/*`. `app/_lib/supabase/{client,server,env}.ts` se reutilizan tal cual.

## Plan de implementación

Antes del paso 1: leer en `node_modules/next/dist/docs/01-app/` las guías de `proxy`, Route Handlers, Server Actions, `cookies()` y `cacheComponents`, y consultar `search_docs` de Supabase ("Server-Side Auth Next.js", "OAuth", "password reset") para confirmar la API vigente (`getClaims`/`getUser`, `exchangeCodeForSession`, `signInWithOAuth`, `resetPasswordForEmail`, `updateUser`). Aplicar la skill `frontend-design` en los pasos de UI para mantener el look neón/CRT.

1. **Validación y errores.** Crear `auth-validation.ts` y `auth-errors.ts`. Verificar: `npm run lint` y `npm run build` pasan; casos de `validateUsername`/`validatePassword`/`usernameFromProvider` comprobados con ejemplos (`"ab"`, `"ana maria"`, `""`).
2. **`proxy.ts` y callback.** Crear `proxy.ts` + `app/_lib/supabase/proxy.ts` (refresca sesión, `matcher` que excluye estáticos) y `app/auth/callback/route.ts` (`exchangeCodeForSession`, validación de `next`, error → `/auth?error=callback`). Verificar: build pasa; `/auth/callback` sin `code` redirige a `/auth?error=callback`; `next=//evil.com` redirige a `/`; el resto de rutas siguen respondiendo 200 y el sitio no queda dinámico sin necesidad (revisar salida de `npm run build`).
3. **`SessionProvider` real.** Reescribir con `createBrowserClient`: `getSession` inicial, `onAuthStateChange`, `user = { name: metadata.username, email }`, `signOut` con `supabase.auth.signOut()`. Mantener `ready` y la lectura solo tras montar (sin `window` en render). Adaptar `nav.tsx` y `game-player.tsx`. Verificar: build y lint pasan; sin sesión la app se ve como invitado; sin `av_user` en `localStorage`.
4. **Registro y login con correo.** Reescribir `auth-form.tsx`: pestaña login (correo + contraseña), pestaña registro (usuario + correo + contraseña, `signUp` con `options.data.username` y `emailRedirectTo` a `/auth/callback`), validación en cliente, estados de carga/error, aviso "Revisa tu correo para confirmar la cuenta" tras registrarse (sin sesión). Verificar con Playwright: validaciones y mensajes de error en ambas pestañas; registro muestra el aviso y no inicia sesión; login con cuenta sin confirmar muestra "correo sin confirmar".
5. **OAuth Google/GitHub.** Conectar los botones con `signInWithOAuth({ provider, options: { redirectTo } })` y derivar `username` de los metadatos del proveedor si falta (en el callback, `updateUser` solo cuando no hay `username`). Verificar: manual (ver criterios) con ambos proveedores configurados; con Playwright, que el clic redirige al dominio del proveedor.
6. **Recuperar contraseña.** Crear `/auth/olvide` (`resetPasswordForEmail` con `redirectTo` a `/auth/callback?next=/auth/restablecer`; respuesta idéntica exista o no el correo) y `/auth/restablecer` (`updateUser({ password })`, confirmación de contraseña, redirección a `/`). Enlazar desde `/auth`. Verificar: validaciones con Playwright; flujo completo con correo, manual.
7. **Perfil y cierre de sesión.** Crear `/perfil` (correo solo lectura, edición de `username` con `updateUser({ data: { username } })`, refleja el cambio en nav y en el nombre por defecto del reproductor) y enlace desde el nav. Verificar: con sesión se ve y guarda; sin sesión redirige a `/auth`; "SALIR" cierra la sesión y la sesión no reaparece tras recargar.
8. **Nombre por defecto al guardar puntuación.** En `game-player.tsx`, precargar el nombre con `user.name` si hay sesión, editable como hoy; el invitado sigue con nombre libre. Verificar: logueado, el campo aparece prellenado; invitado, igual que antes; `scores` sigue aceptando la inserción.
9. **Documentación y cierre.** Actualizar `CLAUDE.md` (rutas nuevas, sesión real, `proxy.ts` hecho, configuración manual de Supabase, nota de la spec 15 pendiente). Verificar: criterios completos y `grep`s de la sección de aceptación.

## Criterios de aceptación

Base:

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores ni warnings de hidratación en `/`, `/auth`, `/auth/olvide`, `/perfil`, `/biblioteca`, `/salon` y `/juegos/<id>/jugar`.
- [ ] `grep -rE "av_user" app` no devuelve resultados; `grep -r "service_role" app` y `grep -r "references/" app` tampoco.
- [ ] El diff no toca `supabase/migrations/`, `app/_lib/scores.ts`, `app/_games/` ni `app/_data/`.
- [ ] Los secretos de Google/GitHub no aparecen en el repo ni en `.env.template`.

Registro y login (Playwright):

- [ ] En registro, nombre fuera de `^[A-Z0-9_]{3,10}$` (tras pasar a mayúsculas), correo inválido o contraseña de menos de 8 caracteres muestran su mensaje en español y no llaman a Supabase.
- [ ] Un registro válido muestra el aviso de confirmación y no crea sesión (el nav sigue mostrando acceso, no el usuario).
- [ ] Registrar un correo ya existente muestra un error claro sin romper el formulario.
- [ ] Login con cuenta sin confirmar muestra "correo sin confirmar"; con credenciales erróneas muestra "credenciales inválidas" (mismo texto para correo inexistente y contraseña errónea).
- [ ] Login correcto redirige a `/`, el nav muestra el nombre de jugador en mayúsculas y la sesión persiste tras recargar.
- [ ] "SALIR" cierra la sesión; tras recargar sigue sin sesión y `/perfil` redirige a `/auth`.
- [ ] Con sesión, `/auth` y `/auth/olvide` redirigen a `/`.
- [ ] "JUGAR COMO INVITADO" entra sin sesión y el invitado puede jugar y guardar puntuación con nombre libre como antes.
- [ ] Durante cada envío el botón queda deshabilitado con estado de carga (no hay doble envío).
- [ ] `/auth/callback` sin `code` redirige a `/auth?error=callback` y muestra un mensaje; `next` externo (`//evil.com`, `https://evil.com`) redirige a `/`.

Perfil y puntuaciones (Playwright, con una cuenta confirmada):

- [ ] `/perfil` muestra el correo (solo lectura) y permite cambiar el nombre de jugador con la misma regla; un nombre inválido no se guarda y muestra error.
- [ ] El nombre cambiado aparece en el nav sin recargar y persiste tras recargar.
- [ ] En `/juegos/<id>/jugar`, logueado, el nombre para guardar puntuación viene prellenado con su nombre de jugador y se puede editar; la inserción en `scores` funciona y no incluye `user_id`.

Pruebas manuales (correo real y proveedores configurados):

- [ ] El enlace del correo de confirmación inicia sesión y deja al usuario en `/`.
- [ ] "¿Olvidaste tu contraseña?" envía correo (mismo mensaje si el correo no existe); el enlace lleva a `/auth/restablecer`; la nueva contraseña permite iniciar sesión y la anterior deja de funcionar.
- [ ] Un enlace de recuperación/confirmación caducado o reutilizado muestra mensaje claro y no deja sesión.
- [ ] Login con Google crea/abre sesión y el nombre de jugador inicial cumple la regla (o `PLAYERnnnn`).
- [ ] Login con GitHub, igual que Google.
- [ ] Un usuario OAuth puede cambiar su nombre en `/perfil`.

## Decisiones tomadas y descartadas

- **Sí:** dividir en dos specs; esta cubre auth y sesión, la 15 `scores.user_id`. Decisión del usuario; auth + esquema + leaderboard toca más de tres áreas. **No:** una sola spec ni tres (correo, OAuth, puntuaciones).
- **Sí:** correo+contraseña **y** OAuth Google/GitHub en la misma spec. Decisión del usuario, aunque aumenta trabajo manual (apps OAuth y redirect URLs). **No:** posponer OAuth.
- **Sí:** confirmación de correo obligatoria. Decisión del usuario. Obliga a la ruta de callback y a un estado "revisa tu correo". **No:** entrar sin confirmar.
- **Sí:** nombre de jugador en `user_metadata.username`, no único, 3–10 `A-Z0-9_`. Decisión del usuario. **No:** tabla `profiles` (unicidad y consultas por nombre quedan para otra spec). Consecuencia aceptada: dos jugadores pueden compartir nombre, y `user_metadata` lo puede editar el propio usuario (no es dato de confianza para permisos).
- **Sí:** nombre OAuth derivado del proveedor y editable en `/perfil`. **No:** pantalla intermedia de elección de nombre tras el primer login (añadiría un estado "sesión sin nombre").
- **Sí:** el modo invitado se mantiene y `scores` no cambia. Decisión del usuario para esta spec: el invitado guarda con nombre libre. `scores.user_id` nullable y filas históricas conservadas (decisión del usuario) quedan para la spec 15; **No:** borrar filas existentes.
- **Sí:** recuperar contraseña, cierre de sesión real y editar nombre dentro de la spec. Decisión del usuario. **No:** cambiar correo, borrar cuenta ni avatar.
- **Sí:** reemplazar `av_user`; sin migración de sesiones antiguas (era un mock). **No:** conservar dos fuentes de verdad.
- **Sí:** `proxy.ts` con `@supabase/ssr` para refrescar la sesión, tal como anunció SPEC 04.
- **Sí:** verificación mixta: Playwright para formularios, validaciones, sesión y logout; prueba manual para OAuth y enlaces de correo (no automatizables). Decisión del usuario. **No:** marcar criterios de OAuth/correo como verificados sin prueba real.
- **Sí:** mensajes de error genéricos para credenciales y recuperación, para no revelar si un correo está registrado. **No:** mostrar `error.message` crudo de Supabase.
- **Sí:** `next` validado como ruta interna en el callback. **No:** redirigir a cualquier URL recibida.

## Riesgos identificados

| Riesgo                                                                                           | Mitigación                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `proxy.ts` con `cacheComponents` vuelve dinámicas páginas que eran estáticas                     | Leer la guía de `proxy` y `cacheComponents` antes del paso 2; comprobar la salida de `npm run build`; `matcher` que excluye estáticos.                            |
| Configuración manual de Supabase/OAuth incompleta (redirect URLs, secretos) bloquea el flujo     | Sección "Configuración manual" y nota en `CLAUDE.md`; criterios manuales explícitos; los pasos 1–4 y 6–7 no dependen de OAuth.                                    |
| Correos limitados por el SMTP por defecto de Supabase (pocos envíos por hora) frenan las pruebas | Probar con pocos correos; si bloquea, el usuario configura SMTP propio (fuera de alcance) o reutiliza cuentas ya confirmadas.                                     |
| Sesión mock desaparece: usuarios con `av_user` quedan como invitados                             | Aceptado: era un mock sin datos reales.                                                                                                                           |
| Hydration mismatch al mostrar el usuario en el nav                                               | `ready` y lectura de sesión solo tras montar, como el proveedor actual.                                                                                           |
| Open redirect vía `next` en el callback                                                          | Validación de ruta interna (`/` sin `//`) y criterio de aceptación.                                                                                               |
| Enumeración de cuentas por mensajes distintos en login/registro/recuperación                     | Mensajes de login y recuperación idénticos entre casos; nota: el registro de un correo existente sí puede revelarlo (límite de Supabase con confirmación activa). |
| `user_metadata` editable por el usuario se usa para decidir permisos                             | No se usa para permisos; solo nombre visible. La spec 15 usará `user_id` (`auth.uid()`), no metadatos.                                                            |
| Nombres duplicados o abusivos en el futuro leaderboard                                           | Regla estricta de caracteres ahora; unicidad y moderación, en la spec de `profiles`.                                                                              |
| Doble envío de formularios crea cuentas o correos duplicados                                     | Botón deshabilitado durante el envío; criterio de aceptación.                                                                                                     |

## Lo que **no** está en esta spec

- `scores.user_id`, RLS por usuario y leaderboard por cuenta (spec 15).
- Tabla `profiles`, unicidad del nombre de jugador, avatares.
- Otros proveedores OAuth, magic link, MFA.
- Cambiar correo, eliminar cuenta, roles y administración.
- Plantillas de correo y SMTP propio.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
