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

const DPAD: { id: TouchButton; glyph: string }[] = [
  { id: "up", glyph: "↑" },
  { id: "left", glyph: "←" },
  { id: "right", glyph: "→" },
  { id: "down", glyph: "↓" },
];

const ACTIONS: { id: TouchButton; glyph: string }[] = [
  { id: "a", glyph: "A" },
  { id: "b", glyph: "B" },
];

export function TouchControls({
  buttons,
  disabled,
}: {
  buttons: RealGame["touch"];
  disabled: boolean;
}) {
  const pressed = useRef<Map<TouchButton, Pressed>>(new Map());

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

  const renderButton = (id: TouchButton, glyph: string, cls: string) => {
    const label = buttons[id];
    const active = label !== undefined;
    return (
      <button
        key={id}
        type="button"
        tabIndex={-1}
        className={`tc-btn ${cls}`}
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
        <span aria-hidden="true">{glyph}</span>
      </button>
    );
  };

  return (
    <div className="touch-controls" data-off={disabled || undefined}>
      <div className="tc-dpad">
        {DPAD.map((b) => renderButton(b.id, b.glyph, `tc-${b.id}`))}
      </div>
      <div className="tc-actions">
        {ACTIONS.map((b) => renderButton(b.id, b.glyph, `tc-${b.id}`))}
      </div>
    </div>
  );
}
