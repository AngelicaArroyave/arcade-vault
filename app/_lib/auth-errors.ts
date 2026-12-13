// Mapea errores de Supabase Auth a texto en español. Nunca se muestra
// `error.message` crudo. Se identifica por `error.code` (no por el mensaje).
export type AuthErrorLike =
  { code?: string; status?: number } | null | undefined;

export const AUTH_GENERIC_ERROR = "NO SE PUDO COMPLETAR. INTÉNTALO DE NUEVO";

const MESSAGES: Record<string, string> = {
  // "Credenciales inválidas" no distingue correo inexistente de contraseña errónea.
  invalid_credentials: "CREDENCIALES INVÁLIDAS",
  email_not_confirmed: "CORREO SIN CONFIRMAR. REVISA TU BANDEJA",
  user_already_exists: "ESTE CORREO YA ESTÁ REGISTRADO",
  email_exists: "ESTE CORREO YA ESTÁ REGISTRADO",
  weak_password: "CONTRASEÑA DEMASIADO DÉBIL",
  same_password: "LA NUEVA CONTRASEÑA DEBE SER DISTINTA",
  over_request_rate_limit: "DEMASIADOS INTENTOS. ESPERA UN MOMENTO",
  over_email_send_rate_limit: "DEMASIADOS INTENTOS. ESPERA UN MOMENTO",
  otp_expired: "ENLACE CADUCADO O YA USADO",
  flow_state_expired: "ENLACE CADUCADO O YA USADO",
  flow_state_not_found: "ENLACE CADUCADO O YA USADO",
  bad_code_verifier: "ENLACE CADUCADO O YA USADO",
  session_not_found: "SESIÓN CADUCADA. INICIA SESIÓN DE NUEVO",
  session_expired: "SESIÓN CADUCADA. INICIA SESIÓN DE NUEVO",
};

export function authErrorMessage(error: AuthErrorLike): string {
  if (!error) return AUTH_GENERIC_ERROR;
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
  if (error.status === 429) return MESSAGES.over_request_rate_limit;
  return AUTH_GENERIC_ERROR;
}
