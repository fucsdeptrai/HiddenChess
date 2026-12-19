import { projectBoard } from "@hidden-chess/engine";
import type { Match } from "@hidden-chess/match";
import { matchView } from "@hidden-chess/match";
import { hash } from "./types";
import type { Env } from "./types";

export const botRating = 1200;
export type Seat = {
  ref: string;
  name: string;
  userId?: string;
  avatarId?: string;
  rating?: number;
};
export type ResultTask = {
  roomId: string;
  startedAt: number;
  endedAt: number;
  match: Match;
  seats: Record<"w" | "b", Seat>;
};

export function eloDelta(white: number, black: number, score: number) {
  return Math.round(32 * (score - 1 / (1 + 10 ** ((black - white) / 400))));
}

export const unlockRules = {
  B: { target: 5 },
  C: { target: 10 },
  D: { target: 15 },
  E: { target: 20 },
  F: { target: 25 },
} as const;

export async function prepareRanked(
  env: Env,
  gameId: string,
  seats: ResultTask["seats"],
  now: number,
) {
  const { w, b } = seats;
  const users = [w, b].flatMap((seat) => (seat.userId ? [seat.userId] : []));
  if (
    !users.length ||
    (users.length === 2 && w.userId === b.userId) ||
    (users.length === 1 && !(w.userId ? b : w).ref.startsWith("bot:"))
  )
    return false;
  const held = async () =>
    (
      await env.DB.prepare(
        "SELECT user_id,game_id FROM ranked_locks WHERE user_id IN (?,?)",
      )
        .bind(w.userId ?? null, b.userId ?? null)
        .all<{ user_id: string; game_id: string }>()
    ).results;
  const ownsLocks = (rows: Awaited<ReturnType<typeof held>>) =>
    rows.length === users.length && rows.every((row) => row.game_id === gameId);
  if (env.RANKED_ENABLED !== "true") return ownsLocks(await held());
  const statement =
    "INSERT INTO ranked_locks(user_id,game_id,acquired_at) VALUES(?,?,?)";
  try {
    await env.DB.batch(
      users.map((user) => env.DB.prepare(statement).bind(user, gameId, now)),
    );
    return true;
  } catch (error) {
    const rows = await held();
    if (ownsLocks(rows)) return true;
    if (rows.some((row) => row.game_id !== gameId)) return false;
    throw error;
  }
}

export async function settle(env: Env, task: ResultTask) {
  const { match, seats, roomId, startedAt, endedAt } = task;
  if (!match.result) return;
  if (match.result.reason === "opening-timeout") {
    if (match.mode === "ranked")
      await env.DB.prepare("DELETE FROM ranked_locks WHERE game_id=?")
        .bind(match.gameId)
        .run();
    return;
  }
  const view = matchView(match);
  const { winner, reason } = match.result;
  const replay = {
    initialBoard: match.initial ? projectBoard(match.initial.board) : undefined,
    board: view.board,
    history: view.history,
    pendingPromotion: match.game.pendingPromotion,
    result: view.result,
  };
  const digest = await hash(
    JSON.stringify([
      match.gameId,
      roomId,
      seats.w.ref,
      seats.b.ref,
      match.mode,
      JSON.stringify(replay),
    ]),
  );
  const existing = await env.DB.prepare(
    "SELECT result_digest FROM settlements WHERE game_id=?",
  )
    .bind(match.gameId)
    .first<string>("result_digest");
  if (existing) {
    if (existing !== digest) throw new Error("RESULT_DIGEST_MISMATCH");
    return;
  }
  const db = env.DB;
  const statements = [
    db
      .prepare("INSERT INTO settlements VALUES (?,?,?)")
      .bind(match.gameId, digest, endedAt),
    db.prepare("INSERT INTO games VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(
      match.gameId,
      roomId,
      match.game.rulesVersion,
      match.mode,
      seats.w.ref,
      seats.b.ref,
      startedAt,
      endedAt,
      winner ?? "draw",
      reason,
      match.game.history.length,
      "done",
      // Keep time control metadata outside the digest so old settlements can retry.
      JSON.stringify({
        ...replay,
        initialMs: match.initialMs,
        incrementMs: match.incrementMs ?? 0,
      }),
    ),
    db
      .prepare("INSERT INTO seats VALUES (?,?,?),(?,?,?)")
      .bind(match.gameId, "w", seats.w.ref, match.gameId, "b", seats.b.ref),
  ];
  const { w, b } = seats;
  const bot = w.ref.startsWith("bot:") || b.ref.startsWith("bot:");
  if (
    (w.userId && b.userId && w.userId !== b.userId) ||
    (bot && match.mode === "ranked")
  ) {
    const eligible =
      !bot && (match.game.history.length >= 10 || reason === "mate");
    let delta = 0;
    const ranked = match.mode === "ranked";
    const rows = ranked
      ? await db
          .prepare("SELECT user_id,rating FROM profiles WHERE user_id IN (?,?)")
          .bind(w.userId ?? null, b.userId ?? null)
          .all<{ user_id: string; rating: number }>()
      : null;
    if (rows) {
      const white = w.ref.startsWith("bot:")
        ? botRating
        : rows.results.find((row) => row.user_id === w.userId)?.rating;
      const black = b.ref.startsWith("bot:")
        ? botRating
        : rows.results.find((row) => row.user_id === b.userId)?.rating;
      if (white === undefined || black === undefined)
        throw new Error("RATING_PROFILE_MISSING");
      delta = eloDelta(
        white,
        black,
        winner === "w" ? 1 : winner === "b" ? 0 : 0.5,
      );
    }
    for (const side of ["w", "b"] as const) {
      const userId = seats[side].userId;
      if (!userId) continue;
      const change = side === "w" ? delta : -delta;
      if (ranked)
        statements.push(
          db
            .prepare(
              "INSERT INTO rating_events SELECT ?,user_id,rating,?,rating+? FROM profiles WHERE user_id=?",
            )
            .bind(match.gameId, change, change, userId),
        );
      statements.push(
        db
          .prepare(
            "UPDATE profiles SET rating=rating+?,peak_rating=max(peak_rating,rating+?),games_count=games_count+?,wins=wins+?,version=version+1 WHERE user_id=?",
          )
          .bind(
            change,
            change,
            Number(eligible),
            Number(eligible && winner === side),
            userId,
          ),
      );
      if (!ranked) continue;
      for (const [skin, { target }] of Object.entries(unlockRules)) {
        statements.push(
          db
            .prepare(
              "INSERT OR IGNORE INTO unlocks SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM rating_events WHERE user_id=?) >= ?",
            )
            .bind(userId, skin, endedAt, match.gameId, userId, target),
        );
      }
    }
    if (ranked)
      statements.push(
        db
          .prepare("DELETE FROM ranked_locks WHERE game_id=?")
          .bind(match.gameId),
      );
  }
  try {
    await db.batch(statements);
  } catch (error) {
    const committed = await db
      .prepare("SELECT result_digest FROM settlements WHERE game_id=?")
      .bind(match.gameId)
      .first<string>("result_digest");
    if (committed !== digest) throw error;
  }
}
