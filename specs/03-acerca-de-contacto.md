# SPEC 03 — Pantalla "Acerca de" con contacto y envío de correo simulado

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 02
> **Date:** 2026-11-30
> **Objective:** Reemplazar el placeholder "Próximamente" de `/acerca-de` por la pantalla "Acerca de" + "Contacto" de `references/templates/home-about/about.jsx`, con un envío de correo simulado en servidor (Server Action + Route Handler `/api/contact`) listo para cambiarse por un proveedor real.

---

## Por qué existe esta spec

SPEC 02 dejó `/acerca-de` como "Próximamente" y mandó el contenido real a otra spec. El template resuelve el envío con `setSent(name)` en el cliente, sin red. No hay API Key de ningún servicio de correo, así que el envío se simula, pero en servidor: toda la lógica de validación y "envío" vive en un solo módulo que hoy simula y mañana se reemplaza por el proveedor real sin tocar la UI. El template no tiene validación por campo, estado de envío ni estado de error; esta spec los añade por decisión explícita del usuario y es la única desviación del template.

## Alcance

**Dentro:**

- `/acerca-de` con las secciones del template: hero "ACERCA DE ARCADE VAULT" (kicker, título degradado, misión, 3 highlights con icono pixel), divisor animado y sección "CONTÁCTANOS" (intro con 3 tips + formulario).
- Animación `reveal` del divisor y de la sección de contacto (IntersectionObserver, ya existente).
- Formulario con campos NOMBRE, CORREO ELECTRÓNICO y MENSAJE, botón "▶ ENVIAR MENSAJE" y animación `shake` ante error.
- Validación por campo con texto de error bajo cada input, igual en cliente y en servidor.
- Estado "ENVIANDO…" (botón deshabilitado) durante la latencia simulada.
- Terminal de éxito `VAULT-OS // TERMINAL` con el copy del template y botón "ENVIAR OTRO MENSAJE".
- Estado de error: aviso rojo sobre el formulario, formulario visible con datos conservados y botón habilitado.
- Fallo simulado determinista: correo con dominio `@fail.test`.
- Módulo único de envío simulado (`app/_lib/send-contact-email.ts`) usado por la Server Action y por el Route Handler `POST /api/contact`.
- CSS del bloque `ABOUT PAGE` del template añadido a `app/globals.css`, más el CSS nuevo de error/deshabilitado.

**Fuera de alcance (specs futuras):**

- Proveedor real de correo (Resend, SendGrid, SMTP), API Key y variables de entorno.
- Anti-spam: rate limit, honeypot, captcha.
- Persistir mensajes (`localStorage`, base de datos, archivo). No se tocan `av_user` ni `av_scores`.
- Prellenar el nombre con el usuario de sesión.
- Que la UI use `/api/contact` (el formulario usa la Server Action; el handler queda disponible sin consumidor).
- Correo de confirmación al remitente.
- CSS `GAMEPAD`, variantes `gp-*`, `gp-themer`, panel de tweaks `tw-*` del template.
- Cambiar el copy del template ni internacionalizar.
- Tests automatizados.

## Rutas

| Ruta | Pantalla | Tipo |
| --- | --- | --- |
| `/acerca-de` | Acerca de + Contacto (reemplaza "Próximamente") | Server page + `Reveal` y `ContactForm` client |
| `/api/contact` | Envío simulado (nueva) | Route Handler `POST` |

## Modelo de datos

```ts
// app/_lib/contact-validation.ts  (puro, importable desde cliente y servidor)
export type ContactInput = { name: string; email: string; msg: string };
export type ContactErrors = Partial<Record<keyof ContactInput, string>>;

export const CONTACT_LIMITS = {
  nameMin: 2, nameMax: 40,
  msgMin: 10, msgMax: 1000,
} as const;

export function validateContact(input: ContactInput): ContactErrors; // {} = válido; trim antes de validar

// app/_lib/send-contact-email.ts  (solo servidor)
export async function sendContactEmail(input: ContactInput): Promise<void>; // lanza Error si falla

// app/acerca-de/actions.ts  ("use server")
export type ContactState =
  | { status: "idle" }
  | { status: "success"; name: string }
  | { status: "invalid"; errors: ContactErrors }
  | { status: "error" };
export async function sendContactAction(prev: ContactState, form: FormData): Promise<ContactState>;
```

Respuestas de `POST /api/contact` (body JSON `ContactInput`):

| Caso | Status | Body |
| --- | --- | --- |
| Éxito | 200 | `{ "ok": true }` |
| JSON inválido o validación falla | 400 | `{ "ok": false, "errors": ContactErrors }` |
| `sendContactEmail` lanza | 502 | `{ "ok": false, "error": "SEND_FAILED" }` |

Reglas de validación (valores tras `trim()`), textos exactos:

| Campo | Regla | Mensaje |
| --- | --- | --- |
| `name` | vacío | `ESCRIBE TU NOMBRE` |
| `name` | < 2 | `MÍNIMO 2 CARACTERES` |
| `name` | > 40 | `MÁXIMO 40 CARACTERES` |
| `email` | vacío | `ESCRIBE TU CORREO` |
| `email` | no cumple `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` | `CORREO NO VÁLIDO` |
| `msg` | vacío | `ESCRIBE TU MENSAJE` |
| `msg` | < 10 | `MÍNIMO 10 CARACTERES` |
| `msg` | > 1000 | `MÁXIMO 1000 CARACTERES` |

Comportamiento de `sendContactEmail` (simulado):

- Espera 1200 ms.
- Si el dominio del correo (tras `@`, en minúsculas) es `fail.test`, lanza `Error("SIMULATED_SEND_FAILURE")`.
- Si no, y `NODE_ENV !== "production"`, hace `console.log("[contact:simulated]", { name, email, msg })`.
- Es el único punto a reemplazar al integrar un proveedor real.

Mensajes de UI:

- Aviso de error de envío: `NO SE PUDO ENVIAR EL MENSAJE. INTÉNTALO DE NUEVO.`
- Terminal de éxito: líneas del template (`./send_message --to=team`, tres `[OK]`, `> MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, {NOMBRE EN MAYÚSCULAS}._`).

Convenciones:

- Textos, tips, highlights e iconos copiados tal cual de `about.jsx`.
- Sin `Math.random` ni fechas en render (sin riesgo de hidratación).
- Los inputs son controlados en el cliente: el contenido se conserva tras un error.
- El formulario lleva `noValidate`; la validación nativa no compite con los mensajes propios.
- Los errores de campo aparecen al enviar y se limpian al escribir en ese campo.

## Archivos que aparecen o cambian

```
app/acerca-de/page.tsx                  (reemplaza: hero + divisor + contacto)
app/acerca-de/actions.ts                (nuevo: Server Action)
app/api/contact/route.ts                (nuevo: POST)
app/_lib/contact-validation.ts          (nuevo)
app/_lib/send-contact-email.ts          (nuevo)
app/_components/contact-form.tsx        (nuevo, client)
app/_components/highlight-icon.tsx      (nuevo: HEART, BROWSER, PLANT)
app/_components/reveal.tsx              (cambia: prop opcional `as` = "section" | "div")
app/globals.css                         (cambia: bloque ABOUT PAGE + CSS de error/deshabilitado)
```

`nav.tsx` no cambia: ya tiene el link "Acerca de" con estado activo (`/acerca-de` → `acerca`).

## Plan de implementación

1. Leer en `node_modules/next/dist/docs/01-app/01-getting-started/` las guías `07-mutating-data.md` y `15-route-handlers.md` (Server Actions, `useActionState`, Route Handlers con `cacheComponents`). Copiar a `app/globals.css` el bloque `ABOUT PAGE` del template (de `.about` hasta `.term-body .caret`, más `.divider` si no existe); no duplicar `@keyframes blink` ni reglas que ya existan. Verificar: `npm run build` pasa y ninguna pantalla existente cambia.
2. Crear `app/_lib/contact-validation.ts`, `app/_lib/send-contact-email.ts` y `app/api/contact/route.ts`. Verificar con `curl` contra `npm run dev`: cuerpo válido → 200 tras ~1,2 s y línea `[contact:simulated]` en consola del servidor; cuerpo con nombre vacío → 400 con `errors.name`; correo `a@fail.test` → 502.
3. Crear `app/acerca-de/actions.ts` con `sendContactAction` (lee `FormData`, `validateContact`, `sendContactEmail`, devuelve `ContactState`). Verificar: `npm run build` sin errores de tipos.
4. Crear `highlight-icon.tsx`; añadir prop `as` a `Reveal`; reemplazar `app/acerca-de/page.tsx` con hero, divisor (`Reveal as="div"` con `aria-hidden`) y `<Reveal className="about-contact">` con la intro de contacto (kicker, título, subtítulo, 3 tips) y la columna del formulario vacía. Verificar: `/acerca-de` muestra hero con 3 highlights, divisor y la intro; ya no dice "PRÓXIMAMENTE".
5. Crear `contact-form.tsx` (client): inputs controlados, `noValidate`, validación con `validateContact` al enviar, errores bajo cada campo, `shake` 0,4 s si hay errores, limpieza del error al escribir. Montarlo en la columna del formulario. Verificar: enviar vacío muestra los 3 errores y sacude el formulario; escribir en un campo borra su error.
6. Conectar el envío: `useActionState(sendContactAction)`, botón "ENVIANDO…" deshabilitado mientras `isPending`, terminal de éxito con `ENVIAR OTRO MENSAJE` (remonta el formulario con `key`). Verificar: datos válidos → "ENVIANDO…" ~1,2 s → terminal con el nombre en mayúsculas; "ENVIAR OTRO MENSAJE" vuelve al formulario vacío.
7. Añadir estado de error: aviso `.form-alert` sobre el formulario, borde rojo en inputs inválidos, `.btn:disabled` en `app/globals.css`; mostrar errores de campo devueltos por el servidor (`status: "invalid"`). Verificar: correo `x@fail.test` → aviso rojo, datos conservados, botón habilitado; reenviar con otro correo → éxito.
8. Revisar responsive (≤ 900 px y ≤ 820 px) y `prefers-reduced-motion` en `/acerca-de`; corregir solo en `app/globals.css`. Verificar: `npm run lint` y `npm run build` pasan.

## Criterios de aceptación

- [x] `npm run lint` y `npm run build` terminan sin errores.
- [x] `/acerca-de` responde 200 y no contiene el texto "PRÓXIMAMENTE".
- [x] `/acerca-de` muestra, en orden: kicker "▸ ACERCA DE", título "ACERCA DE ARCADE VAULT", párrafo de misión, 3 highlights, divisor de 24 píxeles, kicker "▸ CONTACTO", título "CONTÁCTANOS", 3 tips y el formulario.
- [x] Los 3 highlights tienen clases `magenta`, `cyan` y `green` y sus textos coinciden con `about.jsx`.
- [x] El divisor y la sección de contacto pasan a `.in` al entrar en el viewport; con `prefers-reduced-motion: reduce` son visibles sin scroll.
- [x] Enviar el formulario vacío muestra `ESCRIBE TU NOMBRE`, `ESCRIBE TU CORREO` y `ESCRIBE TU MENSAJE`, aplica `shake` y no llama al servidor.
- [x] Con nombre `A` aparece `MÍNIMO 2 CARACTERES`; con correo `abc` aparece `CORREO NO VÁLIDO`; con mensaje de 5 caracteres aparece `MÍNIMO 10 CARACTERES`; con mensaje de 1001 caracteres aparece `MÁXIMO 1000 CARACTERES`.
- [x] Escribir en un campo con error borra el error de ese campo y solo de ese.
- [x] Con datos válidos el botón pasa a "ENVIANDO…" deshabilitado y, tras ~1,2 s, el formulario se reemplaza por la terminal `VAULT-OS // TERMINAL` con `GRACIAS, {NOMBRE}` en mayúsculas.
- [x] En desarrollo, un envío válido imprime `[contact:simulated]` con `name`, `email` y `msg` en la consola del servidor.
- [x] "ENVIAR OTRO MENSAJE" muestra el formulario con los tres campos vacíos y sin errores.
- [x] Un correo `cualquiera@fail.test` (cualquier capitalización del dominio) muestra el aviso `NO SE PUDO ENVIAR EL MENSAJE. INTÉNTALO DE NUEVO.`, conserva los tres valores y deja el botón habilitado.
- [x] Tras un error de envío, cambiar el correo a uno válido y reenviar muestra la terminal de éxito.
- [x] `POST /api/contact` con cuerpo válido responde 200 `{ "ok": true }`; con `name` vacío responde 400 con `errors.name`; con correo `@fail.test` responde 502 `{ "ok": false, "error": "SEND_FAILED" }`; con cuerpo no JSON responde 400.
- [x] El link "Acerca de" del nav (escritorio y panel móvil) aparece activo en `/acerca-de`.
- [x] La consola del navegador no muestra errores ni warnings de hidratación en `/acerca-de`.
- [x] A 375 px de ancho no hay scroll horizontal en `/acerca-de` y `.highlight-row` y `.contact-grid` van en una columna.
- [x] `app/globals.css` no contiene reglas `.gp*` ni `.tw-*`.
- [x] No se escribe nada en `localStorage` en toda la pantalla.

## Decisiones tomadas y descartadas

- **Sí:** simular en servidor con Server Action. Deja un punto de enganche para un proveedor real y el formulario no cambia. **No:** simulación solo en cliente como el template; no valida el flujo real ni deja dónde integrar la API.
- **Sí:** Route Handler `/api/contact` activo, compartiendo `sendContactEmail` con la Server Action. El usuario pidió dejarlo listo para cuando haya API Key; una sola implementación evita divergir. **No:** stub 501; dos caminos de código distintos. **No:** solo documentarlo.
- **Sí:** la UI usa la Server Action, no `fetch('/api/contact')`. Menos piezas en cliente y progresivamente mejorable. **No:** consumir el handler desde el formulario; queda como superficie para clientes externos.
- **Sí:** `app/_lib/` para validación y envío. La validación se comparte entre cliente y servidor. **No:** meterla en `app/_data/`; no son datos mock.
- **Sí:** fallo simulado con dominio `@fail.test`. Determinista, verificable a mano y no choca con mensajes reales. **No:** palabra "error" en el mensaje (un mensaje legítimo fallaría). **No:** fallo aleatorio (no repetible).
- **Sí:** estado de error como aviso sobre el formulario, sin terminal roja. Decisión del usuario; conserva los datos y permite reintentar de inmediato. **No:** terminal roja + "REINTENTAR".
- **Sí:** validación por campo con mensajes (2–40, correo con formato, 10–1000). Decisión del usuario; desviación explícita del template, que solo comprobaba vacíos. **No:** solo requeridos.
- **Sí:** destino del mensaje: `console.log` en servidor solo si `NODE_ENV !== "production"`. Único rastro verificable sin persistencia ni PII en logs de producción. **No:** `localStorage` `av_messages`; clave nueva sin consumidor. **No:** descartar sin rastro.
- **Sí:** inputs controlados y `noValidate`. Conserva los valores aunque React 19 reinicie formularios no controlados tras una action; evita burbujas nativas junto a los mensajes propios. **No:** formulario no controlado con `defaultValue`.
- **Sí:** `Reveal` gana prop `as` para el divisor (`div` en el template). **No:** envolver el divisor en `<section>`; cambia el marcado del template.
- **Sí:** copiar solo el bloque `ABOUT PAGE` de CSS. El `about.jsx` no usa clases `gp-*`. **No:** traer `GAMEPAD` ni `tw-*`.

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| React 19 reinicia el `<form>` tras una Server Action y se pierden los datos en error | Inputs controlados en estado de cliente; la action solo lee `FormData`. |
| Hydration mismatch en la terminal de éxito o el estado de error | Todo el estado nuevo nace en cliente tras una interacción; sin `Math.random` ni fechas en render. |
| `cacheComponents` y Route Handlers/Server Actions | Leer la guía antes del paso 1; `POST` no se cachea y la página es estática. |
| `.reveal` parte con `opacity: 0` y el formulario queda invisible si falla JS | Regla `prefers-reduced-motion` ya existente; `Reveal` marca `.in` si no hay `IntersectionObserver`. |
| Datos personales en `console.log` | Solo en no-producción; el log desaparece al sustituir por un proveedor real. |
| Sin anti-spam, `/api/contact` queda abierto a abusos cuando haya proveedor real | Fuera de alcance aquí; debe resolverse en la spec que integre el proveedor. |
| Colisión de selectores al copiar `ABOUT PAGE` (`.divider`, `@keyframes blink`, `.btn.press`) | Revisar duplicados antes de copiar; no repetir reglas existentes. |

## Lo que **no** está en esta spec

- Proveedor real de correo, API Key o variables de entorno.
- Anti-spam (rate limit, honeypot, captcha).
- Persistencia de mensajes.
- Consumo de `/api/contact` desde la UI.
- Prellenado desde la sesión y correo de confirmación.
- Gamepad, temas `gp-*` y panel de tweaks.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
