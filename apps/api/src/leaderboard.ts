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
  simulated: boolean;
};

const virtualActivity = {
  bullet: { offset: 257, min: 7, scale: 460 },
  blitz: { offset: 0, min: 16, scale: 650 },
  rapid: { offset: 491, min: 5, scale: 290 },
};

function simulatedStats(id: number, category: RatingMode, rating: number) {
  const { offset, min, scale } = virtualActivity[category];
  const seed = id + offset;
  const activity = ((31 * seed * seed + 17 * seed) % 1009) / 1008;
  const experience = Math.max(0, rating - 1450) / 8;
  const games_count = Math.round(min + experience + scale * activity ** 2);
  const variation = ((79 * seed * seed + 67 * seed) % 221) - 110;
  const winRate = 0.49 + (rating - 1100) / 14000 + variation / 1000;
  return { games_count, wins: Math.round(games_count * winRate) };
}

export async function leaderboard(
  env: Env,
  category: RatingMode = "blitz",
  userId?: string | null,
) {
  const { rating, peak } = ratingColumns[category];
  const rows = await env.DB.prepare(
    `SELECT user_id,display_name,avatar_id,${rating} AS rating,${peak} AS peak_rating,games_count,wins
     FROM profiles ORDER BY rating DESC,display_name,user_id LIMIT 500`,
  ).all<Omit<LeaderboardEntry, "rank" | "simulated">>();
  const entries = rows.results.map((row, index): LeaderboardEntry => {
    const botId = Number(/^virtual:([0-9]{3})$/.exec(row.user_id)?.[1]);
    const simulated = botId >= 1 && botId <= 200;
    return {
      rank: index + 1,
      ...row,
      ...(simulated ? simulatedStats(botId, category, row.rating) : {}),
      simulated,
    };
  });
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
