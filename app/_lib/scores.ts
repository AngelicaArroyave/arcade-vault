import "server-only";
import { createClient } from "./supabase/server";

export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string;
};
export type GameStats = { plays: number; best: number };

// Fecha dd/mm/aaaa con zona horaria fija: evita hydration mismatch.
const dateFormatter = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

// Las lecturas lanzan este error; la página lo captura y muestra
// "no se pudo cargar" en lugar de romper.
export class ScoresReadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScoresReadError";
  }
}

export async function getHallGames(): Promise<{ id: string; title: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("games")
    .select("id, title")
    .order("created_at", { ascending: true });
  if (error) throw new ScoresReadError(error.message);
  return data ?? [];
}

export async function getTopScores(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scores")
    .select("player_name, score, created_at")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw new ScoresReadError(error.message);
  return (data ?? []).map((r, i) => ({
    rank: i + 1,
    name: r.player_name,
    score: r.score,
    date: dateFormatter.format(new Date(r.created_at)),
  }));
}

// 0 y 0 si no hay filas.
export async function getGameStats(gameId: string): Promise<GameStats> {
  const supabase = await createClient();
  const [countRes, bestRes] = await Promise.all([
    supabase
      .from("scores")
      .select("id", { count: "exact", head: true })
      .eq("game_id", gameId),
    supabase
      .from("scores")
      .select("score")
      .eq("game_id", gameId)
      .order("score", { ascending: false })
      .limit(1),
  ]);
  if (countRes.error) throw new ScoresReadError(countRes.error.message);
  if (bestRes.error) throw new ScoresReadError(bestRes.error.message);
  return {
    plays: countRes.count ?? 0,
    best: bestRes.data?.[0]?.score ?? 0,
  };
}
