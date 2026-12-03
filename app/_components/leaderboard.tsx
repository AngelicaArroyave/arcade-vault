import type { ScoreRow } from "../_lib/scores";

export function Leaderboard({
  scores,
  error = false,
  loading = false,
}: {
  scores: ScoreRow[];
  error?: boolean;
  loading?: boolean;
}) {
  return (
    <div className="leaderboard">
      <h3>MEJORES PUNTUACIONES</h3>
      {loading && (
        <p className="pixel" style={{ fontSize: 10 }}>
          CARGANDO…
        </p>
      )}
      {error && (
        <p className="pixel" role="alert" style={{ fontSize: 10 }}>
          NO SE PUDO CARGAR EL RANKING.
        </p>
      )}
      {!loading && !error && scores.length === 0 && (
        <p className="pixel" style={{ fontSize: 10 }}>
          AÚN NO HAY PUNTUACIONES.
        </p>
      )}
      {scores.map((r, i) => (
        <div
          key={r.rank}
          className={
            "lb-row" +
            (i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "")
          }
        >
          <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
          <div className="pl">
            {r.name}
            <div
              style={{
                fontSize: 10,
                color: "var(--ink-faint)",
                letterSpacing: "0.1em",
              }}
            >
              {r.date}
            </div>
          </div>
          <div className="sc">{r.score.toLocaleString("es-ES")}</div>
        </div>
      ))}
    </div>
  );
}
