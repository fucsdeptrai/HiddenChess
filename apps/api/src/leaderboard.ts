import type { RatingMode } from "@hidden-chess/match";
import { ratingColumns } from "./results";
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

export async function leaderboard(
  env: Env,
  category: RatingMode = "blitz",
  userId?: string | null,
) {
  const { rating, peak } = ratingColumns[category];
  const rows = await env.DB.prepare(
    `SELECT user_id,display_name,avatar_id,${rating} AS rating,${peak} AS peak_rating,games_count,wins
     FROM profiles ORDER BY rating DESC,display_name,user_id LIMIT 500`,
  ).all<Omit<LeaderboardEntry, "rank">>();
  const entries = rows.results.map((row, index) => ({
    rank: index + 1,
    ...row,
  }));
  let me: { rank: number; rating: number } | null = null;
  if (userId) {
    const mine = entries.find((entry) => entry.user_id === userId);
    if (mine) me = { rank: mine.rank, rating: mine.rating };
    else {
      const own = await env.DB.prepare(
        `SELECT ${rating} AS rating FROM profiles WHERE user_id=?`,
      )
        .bind(userId)
        .first<{ rating: number }>();
      if (own) {
        const before = await env.DB.prepare(
          `SELECT COUNT(*) AS count FROM profiles
           WHERE ${rating} > ? OR (${rating} = ? AND (display_name < (SELECT display_name FROM profiles WHERE user_id=?) OR (display_name = (SELECT display_name FROM profiles WHERE user_id=?) AND user_id < ?)))`,
        )
          .bind(own.rating, own.rating, userId, userId, userId)
          .first<{ count: number }>();
        me = { rank: (before?.count ?? 0) + 1, rating: own.rating };
      }
    }
  }
  return { entries, total: rows.results.length, me };
}
