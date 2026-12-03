import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GAMES } from "../../_data/games";
import { REAL_GAMES } from "../../_games/registry";
import { Leaderboard } from "../../_components/leaderboard";
import {
  getGameStats,
  getHallGames,
  getTopScores,
  type ScoreRow,
} from "../../_lib/scores";

export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

function StatStrip({ plays, best }: { plays: string; best: string }) {
  return (
    <div className="stat-strip">
      <div>
        <div className="l">Partidas</div>
        <div className="v">{plays}</div>
      </div>
      <div>
        <div className="l">Mejor global</div>
        <div
          className="v"
          style={{
            color: "var(--magenta)",
            textShadow: "0 0 6px rgba(255,0,110,0.5)",
          }}
        >
          {best}
        </div>
      </div>
      <div>
        <div className="l">Dificultad</div>
        <div
          className="v"
          style={{
            color: "var(--yellow)",
            textShadow: "0 0 6px rgba(245,255,0,0.5)",
          }}
        >
          ★ ★ ★ ☆ ☆
        </div>
      </div>
    </div>
  );
}

async function LiveStatStrip({ gameId }: { gameId: string }) {
  let stats: { plays: number; best: number } | null = null;
  try {
    stats = await getGameStats(gameId);
  } catch {
    stats = null;
  }
  return (
    <StatStrip
      plays={stats ? stats.plays.toLocaleString("es-ES") : "—"}
      best={stats ? stats.best.toLocaleString("es-ES") : "—"}
    />
  );
}

async function LiveLeaderboard({ gameId }: { gameId: string }) {
  let scores: ScoreRow[] | null = null;
  try {
    // Solo se consulta si el juego existe en la tabla games.
    const games = await getHallGames();
    scores = games.some((g) => g.id === gameId)
      ? await getTopScores(gameId, 10)
      : [];
  } catch {
    scores = null;
  }
  return <Leaderboard scores={scores ?? []} error={scores === null} />;
}

export default async function GameDetailPage({
  params,
}: PageProps<"/juegos/[id]">) {
  const { id } = await params;
  const game = GAMES.find((g) => g.id === id);
  if (!game) notFound();

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover}></div>
        </div>
        <div style={{ marginTop: 20 }} className="detail-info">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          {game.id in REAL_GAMES ? (
            <Suspense fallback={<StatStrip plays="…" best="…" />}>
              <LiveStatStrip gameId={game.id} />
            </Suspense>
          ) : (
            <StatStrip
              plays={String(game.plays)}
              best={game.best.toLocaleString("es-ES")}
            />
          )}
          <div className="detail-actions">
            <Link href={`/juegos/${game.id}/jugar`} className="btn xl pulse">
              ▶ JUGAR AHORA
            </Link>
            <Link href="/biblioteca" className="btn ghost lg">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        <Suspense fallback={<Leaderboard scores={[]} loading />}>
          <LiveLeaderboard gameId={game.id} />
        </Suspense>
      </aside>
    </div>
  );
}
