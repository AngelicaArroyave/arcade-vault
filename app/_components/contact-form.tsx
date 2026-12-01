"use client";

import { useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { sendContactAction, type ContactState } from "@/app/acerca-de/actions";
import {
  validateContact,
  type ContactErrors,
  type ContactInput,
} from "@/app/_lib/contact-validation";

const EMPTY: ContactInput = { name: "", email: "", msg: "" };
const IDLE: ContactState = { status: "idle" };

// "ENVIAR OTRO MENSAJE" remonta el formulario cambiando la key: estado y campos vuelven a vacío.
export function ContactForm() {
  const [resetKey, setResetKey] = useState(0);
  return <ContactFormInner key={resetKey} onReset={() => setResetKey((k) => k + 1)} />;
}

function ContactFormInner({ onReset }: { onReset: () => void }) {
  const uid = useId();
  const [state, formAction, isPending] = useActionState(sendContactAction, IDLE);
  const [form, setForm] = useState<ContactInput>(EMPTY);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [shake, setShake] = useState(false);
  // Cuando el servidor responde "invalid", sus errores pasan a mostrarse por campo.
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    setErrors(state.status === "invalid" ? state.errors : {});
  }
  const shakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (shakeTimer.current) clearTimeout(shakeTimer.current);
    };
  }, []);

  function setField(key: keyof ContactInput, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    // Al escribir se limpia el error de ese campo y solo de ese.
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    const found = validateContact(form);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      // Con errores no se llama al servidor: se cancela la Server Action.
      e.preventDefault();
      setShake(true);
      if (shakeTimer.current) clearTimeout(shakeTimer.current);
      shakeTimer.current = setTimeout(() => setShake(false), 400);
    }
    // Sin errores: el submit sigue y React ejecuta la Server Action (`action={formAction}`).
  }

  if (state.status === "success") {
    return (
      <div className="contact-form">
        <div className="terminal-success">
          <div className="term-bar">
            <span className="dot r"></span>
            <span className="dot y"></span>
            <span className="dot g"></span>
            <span className="term-title">VAULT-OS // TERMINAL</span>
          </div>
          <div className="term-body">
            <div className="line">
              <span className="prompt">vault@arcade:~$</span> ./send_message --to=team
            </div>
            <div className="line dim">[OK] Conectando con servidor…</div>
            <div className="line dim">[OK] Validando contenido…</div>
            <div className="line dim">[OK] Transmitiendo paquete…</div>
            <div className="line success">
              &gt; MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, {state.name.toUpperCase()}.
              <span className="caret">_</span>
            </div>
            <div style={{ marginTop: 18 }}>
              <button className="btn ghost" type="button" onClick={onReset}>
                ENVIAR OTRO MENSAJE
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      className={"contact-form" + (shake ? " shake" : "")}
      action={formAction}
      onSubmit={onSubmit}
      noValidate
    >
      {state.status === "error" && !isPending && (
        <div className="form-alert" role="alert">
          NO SE PUDO ENVIAR EL MENSAJE. INTÉNTALO DE NUEVO.
        </div>
      )}

      <div className="field">
        <label htmlFor={uid + "-name"}>NOMBRE</label>
        <input
          id={uid + "-name"}
          name="name"
          value={form.name}
          onChange={(e) => setField("name", e.target.value)}
          placeholder="px_kai"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? uid + "-name-err" : undefined}
        />
        {errors.name && (
          <div className="field-error" id={uid + "-name-err"} role="alert">
            {errors.name}
          </div>
        )}
      </div>

      <div className="field">
        <label htmlFor={uid + "-email"}>CORREO ELECTRÓNICO</label>
        <input
          id={uid + "-email"}
          name="email"
          type="email"
          value={form.email}
          onChange={(e) => setField("email", e.target.value)}
          placeholder="jugador@vault.gg"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? uid + "-email-err" : undefined}
        />
        {errors.email && (
          <div className="field-error" id={uid + "-email-err"} role="alert">
            {errors.email}
          </div>
        )}
      </div>

      <div className="field">
        <label htmlFor={uid + "-msg"}>MENSAJE</label>
        <textarea
          id={uid + "-msg"}
          name="msg"
          rows={5}
          value={form.msg}
          onChange={(e) => setField("msg", e.target.value)}
          placeholder="Cuéntanos qué tienes en mente…"
          aria-invalid={errors.msg ? true : undefined}
          aria-describedby={errors.msg ? uid + "-msg-err" : undefined}
        ></textarea>
        {errors.msg && (
          <div className="field-error" id={uid + "-msg-err"} role="alert">
            {errors.msg}
          </div>
        )}
      </div>

      <button
        className="btn xl press"
        type="submit"
        style={{ width: "100%" }}
        disabled={isPending}
      >
        {isPending ? "ENVIANDO…" : "▶  ENVIAR MENSAJE"}
      </button>
    </form>
  );
}
