"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../_lib/supabase/client";
import { normalizeUsername, validateUsername } from "../_lib/auth-validation";
import { authErrorMessage } from "../_lib/auth-errors";
import { useSession } from "../_providers/session-provider";

export function ProfileForm({
  email,
  initialUsername,
}: {
  email: string;
  initialUsername: string;
}) {
  const router = useRouter();
  const { user, ready } = useSession();
  const [username, setUsername] = useState(initialUsername);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);

  // Si la sesión se cierra (botón SALIR) estando aquí, volver a /auth.
  useEffect(() => {
    if (ready && !user) router.replace("/auth");
  }, [ready, user, router]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy.current) return;
    setFormError(null);
    setNotice(null);

    const err = validateUsername(username);
    setError(err);
    if (err) return;

    const name = normalizeUsername(username);
    busy.current = true;
    setLoading(true);
    try {
      const { error: updErr } = await createClient().auth.updateUser({
        data: { username: name },
      });
      if (updErr) {
        setFormError(authErrorMessage(updErr));
        return;
      }
      setUsername(name);
      setNotice("NOMBRE DE JUGADOR ACTUALIZADO");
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
          <h2 className="neon-cyan">PERFIL DE JUGADOR</h2>
          <div
            className="mono"
            style={{
              fontSize: 11,
              color: "var(--ink-faint)",
              letterSpacing: "0.16em",
              marginTop: 6,
            }}
          >
            TU CUENTA EN EL VAULT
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
            <label htmlFor="profile-email">Correo electrónico</label>
            <input id="profile-email" type="email" value={email} readOnly disabled />
          </div>
          <div className="field">
            <label htmlFor="profile-user">Nombre de jugador</label>
            <input
              id="profile-user"
              value={username}
              onChange={(e) => setUsername(e.target.value.toUpperCase())}
              placeholder="PX_KAI"
              maxLength={20}
              autoComplete="username"
              aria-invalid={error ? true : undefined}
            />
            {error && <span className="field-error">{error}</span>}
          </div>
          <button
            className="btn lg"
            type="submit"
            disabled={loading}
            style={{ width: "100%", marginTop: 8 }}
          >
            {loading ? "GUARDANDO…" : "GUARDAR NOMBRE"}
          </button>
        </form>
      </div>
    </div>
  );
}
