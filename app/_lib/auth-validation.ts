export const USERNAME_RE = /^[A-Z0-9_]{3,10}$/;
export const PASSWORD_MIN = 8;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// trim + mayúsculas. No elimina caracteres: la validación decide.
export function normalizeUsername(raw: string): string {
  return raw.trim().toUpperCase();
}

// Mensaje de error o null si es válido.
export function validateEmail(v: string): string | null {
  const email = v.trim();
  if (!email) return "ESCRIBE TU CORREO";
  if (!EMAIL_RE.test(email)) return "CORREO NO VÁLIDO";
  return null;
}

// No recorta: los espacios cuentan como parte de la contraseña.
export function validatePassword(v: string): string | null {
  if (!v) return "ESCRIBE TU CONTRASEÑA";
  if (v.length < PASSWORD_MIN) return "MÍNIMO 8 CARACTERES";
  return null;
}

export function validateUsername(v: string): string | null {
  const name = normalizeUsername(v);
  if (!name) return "ESCRIBE TU NOMBRE DE JUGADOR";
  if (name.length < 3) return "MÍNIMO 3 CARACTERES";
  if (name.length > 10) return "MÁXIMO 10 CARACTERES";
  if (!USERNAME_RE.test(name)) return "SOLO LETRAS A-Z, NÚMEROS Y _";
  return null;
}

// Nombre inicial para usuarios OAuth: normaliza el texto del proveedor a la
// regla (sin tildes, espacios → _, caracteres inválidos fuera, máx. 10).
// Si queda vacío o < 3 caracteres, genera PLAYER + 4 dígitos.
export function usernameFromProvider(raw: string | undefined): string {
  const cleaned = (raw ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, "_")
    .replace(/[^A-Z0-9_]/g, "")
    .replace(/^_+|_+$/g, "")
    .slice(0, 10)
    .replace(/_+$/g, "");
  if (cleaned.length >= 3) return cleaned;
  const digits = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  return `PLAYER${digits}`;
}
