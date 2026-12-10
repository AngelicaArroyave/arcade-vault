"use client";

import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import type { RealGame, TouchButton } from "@/app/_games/registry";

const REPEAT_DELAY_MS = 220;
const REPEAT_INTERVAL_MS = 90;

const KEYS: Record<
  TouchButton,
  { key: string; code: string; repeat: boolean }
> = {
  up: { key: "ArrowUp", code: "ArrowUp", repeat: false },
  down: { key: "ArrowDown", code: "ArrowDown", repeat: true },
  left: { key: "ArrowLeft", code: "ArrowLeft", repeat: true },
  right: { key: "ArrowRight", code: "ArrowRight", repeat: true },
  a: { key: " ", code: "Space", repeat: false },
  b: { key: "x", code: "KeyX", repeat: false },
};

type Pressed = {
  pointerId: number;
  delay: ReturnType<typeof setTimeout> | null;
  interval: ReturnType<typeof setInterval> | null;
};

function fire(type: "keydown" | "keyup", button: TouchButton) {
  const { key, code } = KEYS[button];
  document.dispatchEvent(
    new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }),
  );
}

const ARROWS = {
  up: "M12 4 L20 16 L4 16 Z",
  right: "M8 4 L20 12 L8 20 Z",
  down: "M4 8 L20 8 L12 20 Z",
  left: "M16 4 L16 20 L4 12 Z",
} as const;

const DPAD = ["up", "left", "right", "down"] as const;

// Orden visual: B a la izquierda, A a la derecha.
const ACTIONS = ["b", "a"] as const;

// Teclas físicas que el mando ya mapea (por `code`) → botón a resaltar.
const PHYSICAL_KEYS: Record<string, TouchButton> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  Space: "a",
  KeyX: "b",
};

export function TouchControls({
  buttons,
  disabled,
}: {
  buttons: RealGame["touch"];
  disabled: boolean;
}) {
  const pressed = useRef<Map<TouchButton, Pressed>>(new Map());
  const rootRef = useRef<HTMLDivElement>(null);

  const release = useCallback((button: TouchButton, pointerId?: number) => {
    const state = pressed.current.get(button);
    if (!state) return; // no estaba pulsado: no emite keyup
    if (pointerId !== undefined && state.pointerId !== pointerId) return;
    if (state.delay) clearTimeout(state.delay);
    if (state.interval) clearInterval(state.interval);
    pressed.current.delete(button);
    fire("keyup", button);
  }, []);

  const releaseAll = useCallback(() => {
    for (const button of Array.from(pressed.current.keys())) release(button);
  }, [release]);

  useEffect(() => {
    if (disabled) releaseAll();
  }, [disabled, releaseAll]);

  // Resaltado por teclado físico (híbridos): solo eventos de confianza, para no
  // duplicar el efecto de los KeyboardEvent sintéticos que lanza `fire`.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || disabled) return;
    const lit = new Set<HTMLElement>();
    const target = (e: KeyboardEvent) => {
      const id = PHYSICAL_KEYS[e.code];
      const el = id && root.querySelector<HTMLElement>(`.tc-${id}`);
      return el instanceof HTMLButtonElement && !el.disabled ? el : null;
    };
    const clear = () => {
      for (const el of lit) el.removeAttribute("data-on");
      lit.clear();
    };
    const onDown = (e: KeyboardEvent) => {
      if (!e.isTrusted) return;
      const el = target(e);
      if (!el) return;
      el.setAttribute("data-on", "");
      lit.add(el);
    };
    const onUp = (e: KeyboardEvent) => {
      if (!e.isTrusted) return;
      const el = target(e);
      if (!el) return;
      el.removeAttribute("data-on");
      lit.delete(el);
    };
    document.addEventListener("keydown", onDown);
    document.addEventListener("keyup", onUp);
    window.addEventListener("blur", clear);
    return () => {
      document.removeEventListener("keydown", onDown);
      document.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", clear);
      clear();
    };
  }, [disabled]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) releaseAll();
    };
    // Red de seguridad: si el botón no recibe pointerup/cancel (iOS, gestos del
    // sistema), el fin del toque en cualquier parte de la página lo libera.
    const onPointerEnd = (e: PointerEvent) => {
      for (const [button, state] of Array.from(pressed.current)) {
        if (state.pointerId === e.pointerId) release(button);
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) releaseAll();
    };
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("pointerup", onPointerEnd, true);
    document.addEventListener("pointercancel", onPointerEnd, true);
    document.addEventListener("touchend", onTouchEnd, true);
    document.addEventListener("touchcancel", onTouchEnd, true);
    return () => {
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("pointerup", onPointerEnd, true);
      document.removeEventListener("pointercancel", onPointerEnd, true);
      document.removeEventListener("touchend", onTouchEnd, true);
      document.removeEventListener("touchcancel", onTouchEnd, true);
      releaseAll();
    };
  }, [release, releaseAll]);

  const press = (
    button: TouchButton,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    e.preventDefault(); // evita foco y selección
    if (disabled) return;
    release(button); // un pointerup perdido no debe dejar el botón bloqueado
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // el puntero ya no está activo: la red de seguridad global lo libera
    }
    const state: Pressed = {
      pointerId: e.pointerId,
      delay: null,
      interval: null,
    };
    pressed.current.set(button, state);
    fire("keydown", button);
    if (KEYS[button].repeat) {
      state.delay = setTimeout(() => {
        state.delay = null;
        state.interval = setInterval(
          () => fire("keydown", button),
          REPEAT_INTERVAL_MS,
        );
      }, REPEAT_DELAY_MS);
    }
  };

  const renderButton = (id: TouchButton) => {
    const label = buttons[id];
    const active = label !== undefined;
    const isAction = id === "a" || id === "b";
    return (
      <button
        key={id}
        type="button"
        tabIndex={-1}
        className={`tc-btn ${isAction ? "tc-ab" : "tc-dp"} tc-${id}`}
        aria-label={label ?? undefined}
        aria-hidden={active ? undefined : true}
        disabled={!active}
        onPointerDown={active ? (e) => press(id, e) : undefined}
        onPointerUp={active ? (e) => release(id, e.pointerId) : undefined}
        onPointerCancel={active ? (e) => release(id, e.pointerId) : undefined}
        onLostPointerCapture={
          active ? (e) => release(id, e.pointerId) : undefined
        }
        onContextMenu={(e) => e.preventDefault()}
      >
        {isAction ? (
          <>
            <span className="tc-ring" aria-hidden="true" />
            <span className="tc-letter" aria-hidden="true">
              {id === "a" ? "A" : "B"}
            </span>
          </>
        ) : (
          <svg className="tc-arrow" viewBox="0 0 24 24" aria-hidden="true">
            <path d={ARROWS[id as keyof typeof ARROWS]} fill="currentColor" />
          </svg>
        )}
      </button>
    );
  };

  return (
    <div
      ref={rootRef}
      className="touch-controls"
      role="group"
      aria-label="Gamepad"
      data-off={disabled || undefined}
    >
      <div className="tc-body">
        <div className="tc-dpad">
          {DPAD.map((id) => renderButton(id))}
          <div className="tc-hub" aria-hidden="true">
            <span className="tc-gem" />
          </div>
        </div>
        <div className="tc-actions">
          {ACTIONS.map((id) => renderButton(id))}
        </div>
      </div>
    </div>
  );
}
