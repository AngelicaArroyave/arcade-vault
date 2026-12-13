"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../_lib/supabase/client";
import { validatePassword } from "../_lib/auth-validation";
import { authErrorMessage } from "../_lib/auth-errors";

export function ResetForm() {
  const router = useRouter();
  const [pass, setPass] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ pass?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy.current) return;
    setFormError(null);

    const next: { pass?: string; confirm?: string } = {};
    const passErr = validatePassword(pass);
    if (passErr) next.pass = passErr;
    if (!passErr && confirm !== pass) next.confirm = "LAS CONTRASEÑAS NO COINCIDEN";
    setErrors(next);
    if (next.pass || next.confirm) return;

    busy.current = true;
    setLoading(true);
    try {
      const { error } = await createClient().auth.updateUser({ password: pass });
      if (error) {
        setFormError(authErrorMessage(error));
        return;
      }
      router.replace("/");
      router.refresh();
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
          <h2 className="neon-cyan">NUEVA CONTRASEÑA</h2>
          <div
            className="mono"
            style={{
              fontSize: 11,
              color: "var(--ink-faint)",
              letterSpacing: "0.16em",
              marginTop: 6,
            }}
          >
            ELIGE UNA CONTRASEÑA DE 8+ CARACTERES
          </div>
        </div>

        <form onSubmit={submit} noValidate>
          {formError && (
            <div className="form-alert" role="alert">
              {formError}
            </div>
          )}
          <div className="field">
            <label htmlFor="reset-pass">Nueva contraseña</label>
            <input
              id="reset-pass"
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
              aria-invalid={errors.pass ? true : undefined}
            />
            {errors.pass && <span className="field-error">{errors.pass}</span>}
          </div>
          <div className="field">
            <label htmlFor="reset-confirm">Confirmar contraseña</label>
            <input
              id="reset-confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
              aria-invalid={errors.confirm ? true : undefined}
            />
            {errors.confirm && <span className="field-error">{errors.confirm}</span>}
          </div>
          <button
            className="btn lg"
            type="submit"
            disabled={loading}
            style={{ width: "100%", marginTop: 8 }}
          >
            {loading ? "GUARDANDO…" : "GUARDAR CONTRASEÑA"}
          </button>
        </form>
      </div>
    </div>
  );
}
