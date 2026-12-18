import type { Env } from "./types";

export type LeaderboardEntry = {
  rank: number;
  user_id: string;
  display_name: string;
  avatar_id: string;
  rating: number;
  peak_rating: number;
  games_count: number;
  wins: number;
};

export async function leaderboard(env: Env) {
  const rows = await env.DB.prepare(
    "SELECT user_id,display_name,avatar_id,rating,peak_rating,games_count,wins FROM profiles ORDER BY rating DESC,display_name,user_id LIMIT 500",
  ).all<Omit<LeaderboardEntry, "rank">>();
  return {
    entries: rows.results.map((row, index) => ({ rank: index + 1, ...row })),
    total: rows.results.length,
  };
}
