"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import type { Game } from "../_data/games";
import { useSession } from "../_providers/session-provider";
import { createClient } from "../_lib/supabase/client";
import { REAL_GAMES } from "../_games/registry";
import { DEFAULT_SKIN, SKIN_IDS, type SkinId } from "../_games/skins";
import { GameCanvas } from "./game-canvas";
import { TouchControls } from "./touch-controls";

const LEVEL_STEP = 2500;

const SKIN_LABELS: Record<SkinId, string> = {
  classic: "CLÁSICO",
  neon: "NEON",
  retro: "RETRO",
};

const SKIN_EVENT = "av-skin-change";

function subscribeSkin(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(SKIN_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(SKIN_EVENT, cb);
  };
}

function readSkin(gameId: string): SkinId {
  try {
    const v = localStorage.getItem(`av_skin_${gameId}`);
    return SKIN_IDS.includes(v as SkinId) ? (v as SkinId) : DEFAULT_SKIN;
  } catch {
    return DEFAULT_SKIN;
  }
}

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(REAL_GAMES[game.id]?.lives ?? 3);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [engineLevel, setEngineLevel] = useState(1);
  const [restartToken, setRestartToken] = useState(0);

  const real = REAL_GAMES[game.id];

  const skinId = useSyncExternalStore(
    subscribeSkin,
    () => readSkin(game.id),
    () => DEFAULT_SKIN,
  );

  const changeSkin = (id: SkinId) => {
    try {
      localStorage.setItem(`av_skin_${game.id}`, id);
    } catch {
      // almacenamiento no disponible: se ignora
    }
    window.dispatchEvent(new Event(SKIN_EVENT));
  };

  const name = nameDraft ?? user?.name ?? "INVITADO";
  const level = real ? engineLevel : 1 + Math.floor(score / LEVEL_STEP);

  useEffect(() => {
    if (real || over || paused) return;
    const t = setInterval(
      () => setScore((s) => s + Math.floor(10 + Math.random() * 90)),
      220,
    );
    return () => clearInterval(t);
  }, [real, over, paused]);

  const handleSave = async () => {
    if (saving) return;
    const playerName = name.trim();
    if (playerName.length === 0) {
      setSaveError(true);
      return;
    }
    setSaving(true);
    setSaveError(false);
    try {
      const { error } = await createClient()
        .from("scores")
        .insert({ game_id: game.id, player_name: playerName, score });
      if (error) throw error;
      setSaved(true);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  const restart = () => {
    setScore(0);
    setLives(real?.lives ?? 3);
    setPaused(false);
    setOver(false);
    setSaved(false);
    setSaving(false);
    setSaveError(false);
    setEngineLevel(1);
    if (real) setRestartToken((t) => t + 1);
  };

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          {real && (
            <select
              aria-label="Skin"
              className="mono"
              value={skinId}
              onChange={(e) => {
                changeSkin(e.target.value as SkinId);
                e.target.blur();
              }}
              style={{
                background: "var(--bg, #0a0a0f)",
                color: "var(--ink)",
                border: "1px solid var(--ink-dim)",
                padding: "8px 10px",
                fontSize: 11,
                letterSpacing: "0.12em",
                cursor: "pointer",
              }}
            >
              {SKIN_IDS.map((id) => (
                <option key={id} value={id}>
                  SKIN: {SKIN_LABELS[id]}
                </option>
              ))}
            </select>
          )}
          <button className="btn yellow" onClick={() => setPaused((p) => !p)}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" onClick={() => setOver(true)}>
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {real ? (
            <GameCanvas
              create={real.create}
              width={real.width}
              height={real.height}
              paused={paused || over}
              restartToken={restartToken}
              skinId={skinId}
              onScore={setScore}
              onLives={setLives}
              onLevel={setEngineLevel}
              onGameOver={() => setOver(true)}
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {paused && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        {real && (
          <TouchControls buttons={real.touch} disabled={paused || over} />
        )}
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
        {real && (
          <div
            className="mono keys-help"
            style={{
              marginTop: 12,
              fontSize: 11,
              textAlign: "center",
              color: "var(--ink-dim)",
              letterSpacing: "0.16em",
            }}
          >
            {real.controls}
          </div>
        )}
      </div>

      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {real &&
              (!saved ? (
                <>
                  <div className="input-row">
                    <input
                      value={name}
                      maxLength={20}
                      disabled={saving}
                      onChange={(e) =>
                        setNameDraft(e.target.value.toUpperCase().slice(0, 20))
                      }
                      placeholder="TUS INICIALES"
                    />
                    <button
                      className="btn yellow"
                      disabled={saving}
                      onClick={handleSave}
                    >
                      {saving
                        ? "GUARDANDO…"
                        : saveError
                          ? "REINTENTAR"
                          : "GUARDAR PUNTUACIÓN"}
                    </button>
                  </div>
                  {saveError && (
                    <div
                      className="mono"
                      role="alert"
                      style={{ fontSize: 11, color: "var(--magenta)" }}
                    >
                      NO SE PUDO GUARDAR. REVISA EL NOMBRE Y TU CONEXIÓN.
                    </div>
                  )}
                </>
              ) : (
                <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
              ))}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/biblioteca" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
