import { Suspense } from "react";
import { HallBrowser } from "../_components/hall-browser";
import { getHallGames, getTopScores, type ScoreRow } from "../_lib/scores";

async function HallData() {
  let data: { id: string; title: string; rows: ScoreRow[] }[] | null = null;
  try {
    const games = await getHallGames();
    data = await Promise.all(
      games.map(async (g) => ({
        id: g.id,
        title: g.title,
        rows: await getTopScores(g.id, 12),
      })),
    );
  } catch {
    data = null;
  }
  return data ? <HallBrowser games={data} /> : <HallBrowser games={[]} error />;
}

export default function SalonPage() {
  return (
    <Suspense
      fallback={
        <div className="av-hall fade-in">
          <div className="hall-head">
            <h1>SALÓN DE LA FAMA</h1>
            <p className="pixel" style={{ fontSize: 10 }}>
              CARGANDO…
            </p>
          </div>
        </div>
      }
    >
      <HallData />
    </Suspense>
  );
}
