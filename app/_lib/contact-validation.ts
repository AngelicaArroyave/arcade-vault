export type ContactInput = { name: string; email: string; msg: string };
export type ContactErrors = Partial<Record<keyof ContactInput, string>>;

export const CONTACT_LIMITS = {
  nameMin: 2,
  nameMax: 40,
  msgMin: 10,
  msgMax: 1000,
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// {} = válido. Recorta (trim) antes de validar.
export function validateContact(input: ContactInput): ContactErrors {
  const name = input.name.trim();
  const email = input.email.trim();
  const msg = input.msg.trim();
  const errors: ContactErrors = {};

  if (!name) errors.name = "ESCRIBE TU NOMBRE";
  else if (name.length < CONTACT_LIMITS.nameMin) errors.name = "MÍNIMO 2 CARACTERES";
  else if (name.length > CONTACT_LIMITS.nameMax) errors.name = "MÁXIMO 40 CARACTERES";

  if (!email) errors.email = "ESCRIBE TU CORREO";
  else if (!EMAIL_RE.test(email)) errors.email = "CORREO NO VÁLIDO";

  if (!msg) errors.msg = "ESCRIBE TU MENSAJE";
  else if (msg.length < CONTACT_LIMITS.msgMin) errors.msg = "MÍNIMO 10 CARACTERES";
  else if (msg.length > CONTACT_LIMITS.msgMax) errors.msg = "MÁXIMO 1000 CARACTERES";

  return errors;
}
