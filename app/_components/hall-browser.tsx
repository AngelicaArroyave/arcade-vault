"use client";

import { useState } from "react";
import Link from "next/link";
import type { ScoreRow } from "../_lib/scores";

type HallGame = { id: string; title: string; rows: ScoreRow[] };

function Podium({ rows }: { rows: ScoreRow[] }) {
  const [first, second, third] = rows;
  return (
    <div className="podium">
      {second && (
        <div className="podium-slot silver">
          <div className="rank-num">02</div>
          <div className="name">{second.name}</div>
          <div className="score">{second.score.toLocaleString("es-ES")}</div>
          <div className="date">{second.date}</div>
        </div>
      )}
      <div className="podium-slot gold">
        <div
          className="pixel"
          style={{ fontSize: 9, color: "var(--gold)", letterSpacing: "0.18em" }}
        >
          CAMPEÓN
        </div>
        <div className="rank-num" style={{ fontSize: 36, marginTop: 4 }}>
          01
        </div>
        <div className="name">{first.name}</div>
        <div className="score" style={{ fontSize: 20 }}>
          {first.score.toLocaleString("es-ES")}
        </div>
        <div className="date">{first.date}</div>
      </div>
      {third && (
        <div className="podium-slot bronze">
          <div className="rank-num">03</div>
          <div className="name">{third.name}</div>
          <div className="score">{third.score.toLocaleString("es-ES")}</div>
          <div className="date">{third.date}</div>
        </div>
      )}
    </div>
  );
}

export function HallBrowser({
  games,
  error = false,
}: {
  games: HallGame[];
  error?: boolean;
}) {
  const [tab, setTab] = useState(games[0]?.id);
  const current = games.find((g) => g.id === tab) ?? games[0];
  const rows = current?.rows ?? [];

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      {error && (
        <p
          className="pixel"
          role="alert"
          style={{ fontSize: 10, textAlign: "center", margin: "24px 0" }}
        >
          NO SE PUDO CARGAR EL SALÓN. INTÉNTALO DE NUEVO MÁS TARDE.
        </p>
      )}

      {!error && (
        <>
          <div className="hall-tabs">
            {games.map((g) => (
              <button
                key={g.id}
                className={"chip" + (current?.id === g.id ? " active" : "")}
                onClick={() => setTab(g.id)}
              >
                {g.title}
              </button>
            ))}
          </div>

          {rows.length === 0 ? (
            <p
              className="pixel"
              style={{ fontSize: 10, textAlign: "center", margin: "24px 0" }}
            >
              AÚN NO HAY PUNTUACIONES. ¡SÉ EL PRIMERO EN LLEGAR AL SALÓN!
            </p>
          ) : (
            <>
              <Podium rows={rows} />

              <div className="hall-table">
                <div className="th">
                  <div>RANGO</div>
                  <div>JUGADOR</div>
                  <div>PUNTUACIÓN</div>
                  <div>FECHA</div>
                </div>
                {rows.map((r, i) => (
                  <div
                    key={r.rank}
                    className={
                      "tr" +
                      (i === 0
                        ? " top1"
                        : i === 1
                          ? " top2"
                          : i === 2
                            ? " top3"
                            : "")
                    }
                    style={{ animationDelay: `${i * 50}ms` }}
                  >
                    <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
                    <div className="pl">{r.name}</div>
                    <div className="sc">{r.score.toLocaleString("es-ES")}</div>
                    <div className="dt">{r.date}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <div style={{ textAlign: "center", marginTop: 32 }}>
        <Link href="/biblioteca" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
