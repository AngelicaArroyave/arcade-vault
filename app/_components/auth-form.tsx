"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../_lib/supabase/client";
import {
  validateEmail,
  validatePassword,
  validateUsername,
  normalizeUsername,
} from "../_lib/auth-validation";
import { authErrorMessage } from "../_lib/auth-errors";

type Tab = "in" | "up";
type Errors = { user?: string; email?: string; pass?: string };

export function AuthForm({
  callbackError = false,
}: {
  callbackError?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("in");
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(
    callbackError
      ? "ENLACE NO VÁLIDO, CADUCADO O YA USADO. INTÉNTALO DE NUEVO"
      : null,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Tras credenciales inválidas en login: sugiere crear cuenta (sin revelar si el correo existe).
  const [signupHint, setSignupHint] = useState(false);
  const busy = useRef(false); // evita doble envío antes del re-render

  const switchTab = (t: Tab) => {
    setTab(t);
    setErrors({});
    setFormError(null);
    setSignupHint(false);
    setNotice(null);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy.current) return;
    setFormError(null);
    setSignupHint(false);
    setNotice(null);

    const next: Errors = {};
    if (tab === "up") {
      const err = validateUsername(user);
      if (err) next.user = err;
    }
    const emailErr = validateEmail(email);
    if (emailErr) next.email = emailErr;
    const passErr = validatePassword(pass);
    if (passErr) next.pass = passErr;
    setErrors(next);
    if (next.user || next.email || next.pass) return;

    busy.current = true;
    setLoading(true);
    try {
      const supabase = createClient();
      if (tab === "in") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: pass,
        });
        if (error) {
          setFormError(authErrorMessage(error));
          setSignupHint(error.code === "invalid_credentials");
          return;
        }
        router.replace("/");
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password: pass,
          options: {
            data: { username: normalizeUsername(user) },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) {
          setFormError(authErrorMessage(error));
          return;
        }
        // Con confirmación activa, un correo ya registrado no da error:
        // devuelve un usuario sin identidades.
        if (data.user && data.user.identities?.length === 0) {
          setFormError(authErrorMessage({ code: "user_already_exists" }));
          return;
        }
        setNotice("REVISA TU CORREO PARA CONFIRMAR LA CUENTA");
        setPass("");
      }
    } catch {
      setFormError(authErrorMessage(null));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  const oauth = async (provider: "google" | "github") => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setFormError(null);
    setNotice(null);
    try {
      const { error } = await createClient().auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) {
        setFormError(authErrorMessage(error));
        busy.current = false;
        setLoading(false);
      }
      // Sin error: el navegador redirige al proveedor.
    } catch {
      setFormError(authErrorMessage(null));
      busy.current = false;
      setLoading(false);
    }
  };

  const guest = () => {
    router.push("/");
  };

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark"></div>
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <div
            className="mono"
            style={{
              fontSize: 11,
              color: "var(--ink-faint)",
              letterSpacing: "0.16em",
              marginTop: 6,
            }}
          >
            ACCESO AL SISTEMA · v2.6
          </div>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={tab === "in" ? "on" : ""}
            onClick={() => switchTab("in")}
          >
            INICIAR SESIÓN
          </button>
          <button
            type="button"
            className={tab === "up" ? "on" : ""}
            onClick={() => switchTab("up")}
          >
            CREAR CUENTA
          </button>
        </div>

        <form onSubmit={submit} noValidate>
          {formError && (
            <div className="form-alert" role="alert">
              {formError}
              {signupHint && (
                <div style={{ marginTop: 8 }}>
                  ¿AÚN NO TIENES CUENTA?{" "}
                  <button
                    type="button"
                    className="auth-inline-link"
                    onClick={() => switchTab("up")}
                  >
                    CREAR CUENTA
                  </button>
                </div>
              )}
            </div>
          )}
          {notice && (
            <div className="form-notice" role="status">
              {notice}
            </div>
          )}
          {tab === "up" && (
            <div className="field">
              <label htmlFor="auth-user">Usuario</label>
              <input
                id="auth-user"
                value={user}
                onChange={(e) => setUser(e.target.value.toUpperCase())}
                placeholder="PX_KAI"
                maxLength={20}
                autoComplete="username"
                aria-invalid={errors.user ? true : undefined}
              />
              {errors.user && (
                <span className="field-error">{errors.user}</span>
              )}
            </div>
          )}
          <div className="field">
            <label htmlFor="auth-email">Correo electrónico</label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jugador@vault.gg"
              autoComplete="email"
              aria-invalid={errors.email ? true : undefined}
            />
            {errors.email && (
              <span className="field-error">{errors.email}</span>
            )}
          </div>
          <div className="field">
            <label htmlFor="auth-pass">Contraseña</label>
            <input
              id="auth-pass"
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="••••••••"
              autoComplete={tab === "in" ? "current-password" : "new-password"}
              aria-invalid={errors.pass ? true : undefined}
            />
            {errors.pass && <span className="field-error">{errors.pass}</span>}
          </div>

          {tab === "in" && (
            <Link href="/auth/olvide" className="auth-link">
              ¿OLVIDASTE TU CONTRASEÑA?
            </Link>
          )}
          <button
            className="btn lg"
            type="submit"
            disabled={loading}
            style={{ width: "100%", marginTop: 8 }}
          >
            {loading
              ? "PROCESANDO…"
              : tab === "in"
                ? "ENTRAR AL VAULT"
                : "CREAR CUENTA"}
          </button>
        </form>

        <button
          type="button"
          className="btn ghost"
          style={{ width: "100%", marginTop: 10 }}
          onClick={guest}
        >
          JUGAR COMO INVITADO
        </button>

        <div className="auth-divider">O CONTINÚA CON</div>
        <div className="social">
          <button
            className="btn ghost"
            type="button"
            disabled={loading}
            onClick={() => oauth("google")}
          >
            ◆ GOOGLE
          </button>
          <button
            className="btn ghost"
            type="button"
            disabled={loading}
            onClick={() => oauth("github")}
          >
            ▣ GITHUB
          </button>
        </div>
        <div className="auth-oauth-hintwrap">
          <button
            type="button"
            className="auth-oauth-hint"
            aria-describedby="oauth-tip"
          >
            <span aria-hidden="true">ⓘ</span> ¿PRIMERA VEZ CON GOOGLE O GITHUB?
          </button>
          <span role="tooltip" id="oauth-tip" className="auth-oauth-tip">
            Si aún no tienes cuenta, se creará una automáticamente al continuar.
          </span>
        </div>

        <div
          style={{
            marginTop: 18,
            textAlign: "center",
            fontSize: 11,
            color: "var(--ink-faint)",
            letterSpacing: "0.1em",
          }}
        >
          AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
        </div>
      </div>
    </div>
  );
}
