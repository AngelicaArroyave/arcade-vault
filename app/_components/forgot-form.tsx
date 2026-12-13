"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { createClient } from "../_lib/supabase/client";
import { validateEmail } from "../_lib/auth-validation";
import { authErrorMessage } from "../_lib/auth-errors";

const SENT_MESSAGE =
  "SI EL CORREO ESTÁ REGISTRADO, RECIBIRÁS UN ENLACE PARA RESTABLECER TU CONTRASEÑA";

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy.current) return;
    setFormError(null);
    setNotice(null);

    const err = validateEmail(email);
    setEmailError(err);
    if (err) return;

    busy.current = true;
    setLoading(true);
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/auth/restablecer`,
        },
      );
      // Misma respuesta exista o no el correo; solo se avisa del límite de envíos.
      if (error && (error.code?.includes("rate_limit") || error.status === 429)) {
        setFormError(authErrorMessage(error));
      } else {
        setNotice(SENT_MESSAGE);
      }
    } catch {
      setFormError(authErrorMessage(null));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark"></div>
          <h2 className="neon-cyan">RECUPERAR ACCESO</h2>
          <div
            className="mono"
            style={{
              fontSize: 11,
              color: "var(--ink-faint)",
              letterSpacing: "0.16em",
              marginTop: 6,
            }}
          >
            TE ENVIAMOS UN ENLACE POR CORREO
          </div>
        </div>

        <form onSubmit={submit} noValidate>
          {formError && (
            <div className="form-alert" role="alert">
              {formError}
            </div>
          )}
          {notice && (
            <div className="form-notice" role="status">
              {notice}
            </div>
          )}
          <div className="field">
            <label htmlFor="forgot-email">Correo electrónico</label>
            <input
              id="forgot-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jugador@vault.gg"
              autoComplete="email"
              aria-invalid={emailError ? true : undefined}
            />
            {emailError && <span className="field-error">{emailError}</span>}
          </div>
          <button
            className="btn lg"
            type="submit"
            disabled={loading}
            style={{ width: "100%", marginTop: 8 }}
          >
            {loading ? "ENVIANDO…" : "ENVIAR ENLACE"}
          </button>
        </form>

        <Link href="/auth" className="auth-link">
          ◂ VOLVER A INICIAR SESIÓN
        </Link>
      </div>
    </div>
  );
}
