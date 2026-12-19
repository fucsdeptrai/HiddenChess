import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { URL } from "node:url";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createGame } from "@hidden-chess/engine";
import { createMatch, reduceMatch } from "@hidden-chess/match";
import { eloDelta, prepareRanked, settle } from "./results";
import type { ResultTask } from "./results";
import type { Env } from "./types";

let runtime: Miniflare;
let env: Env;
let storage: string;
const seats = {
  w: { ref: "user:a", name: "A", userId: "a" },
  b: { ref: "user:b", name: "B", userId: "b" },
};
async function migration(file: string) {
  const sql = await readFile(
    new URL(`../../../migrations/${file}`, import.meta.url),
    "utf8",
  );
  await env.DB.batch(
    sql
      .split(";")
      .map((statement) => statement.trim())
      .filter(Boolean)
      .map((statement) => env.DB.prepare(statement)),
  );
}
async function openDatabase() {
  runtime = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: "export default { fetch() { return new Response('ok') } }",
      d1Databases: ["DB"],
      resourcePersistencePath: storage,
    }),
  );
  env = {
    DB: await runtime.getD1Database("DB"),
    RANKED_ENABLED: "true",
  } as Env;
}
beforeEach(async () => {
  storage = await mkdtemp(join(tmpdir(), "hidden-chess-d1-"));
  await openDatabase();
  await migration("0001_initial.sql");
  await env.DB.prepare(
    "INSERT INTO profiles(user_id,display_name) VALUES ('a','A'),('b','B')",
  ).run();
  await migration("0002_ratings.sql");
  await migration("0003_room_memberships.sql");
  await migration("0008_time_control_ratings.sql");
});
afterEach(async () => {
  await runtime?.dispose();
  if (storage) await rm(storage, { recursive: true, force: true });
});

function task(
  gameId: string,
  mode: "ranked" | "friendly" = "ranked",
): ResultTask {
  const initial = createMatch(
    { gameId, mode, players: { w: "A", b: "B" }, initialMs: 300000 },
    createGame((max) => max - 1),
    0,
  );
  const { match } = reduceMatch(
    initial,
    "b",
    { gameId, id: "resign", revision: 0, command: { type: "resign" } },
    1000,
  );
  return { roomId: "room", match, seats, startedAt: 0, endedAt: 1000 };
}
async function count(table: string) {
  return env.DB.prepare(`SELECT count(*) AS total FROM ${table}`).first<number>(
    "total",
  );
}

test("Hai phiên của cùng tài khoản không chiếm hai ghế xếp hạng", async () => {
  const sameAccount = {
    w: seats.w,
    b: { ...seats.w, ref: "other-session:a" },
  };
  expect(await prepareRanked(env, "self-match", sameAccount, 0)).toBe(false);
  expect(await prepareRanked(env, "two-accounts", seats, 0)).toBe(true);
});

test("N01, R02 · migration giữ profile cũ và hai khóa được lấy nguyên tử", async () => {
  expect(await count("profiles")).toBe(2);
  expect(await count("room_memberships")).toBe(0);
  const unrelated = {
    w: seats.w,
    b: { ref: "user:c", name: "C", userId: "c" },
  };
  const starts = await Promise.all([
    prepareRanked(env, "first", seats, 0),
    prepareRanked(env, "second", unrelated, 0),
  ]);
  expect(starts.filter(Boolean)).toHaveLength(1);
  expect(await count("ranked_locks")).toBe(2);
  await expect(
    prepareRanked({ ...env, RANKED_ENABLED: "false" }, "disabled", seats, 0),
  ).resolves.toBe(false);
});

test("R01, R03 · Elo tổng bằng 0 và retry không nhân settlement, event hay điểm", async () => {
  expect(eloDelta(1200, 1200, 1)).toBe(16);
  expect(eloDelta(1400, 1200, 0.5)).toBe(-8);
  await prepareRanked(env, "g01", seats, 0);
  const result = task("g01");
  await Promise.all([
    settle({ ...env, RANKED_ENABLED: "false" }, result),
    settle(env, result),
  ]);
  await runtime.dispose();
  await openDatabase();
  await settle(env, result);
  expect(await count("settlements")).toBe(1);
  expect(await count("rating_events")).toBe(2);
  expect(await count("ranked_locks")).toBe(0);
  expect(
    (await env.DB.prepare("SELECT rating FROM profiles ORDER BY user_id").all())
      .results,
  ).toEqual([{ rating: 1216 }, { rating: 1184 }]);
  await settle(env, task("friendly", "friendly"));
  expect(await count("rating_events")).toBe(2);
});

test("R04 · lỗi giữa batch rollback cả hai bên, retry phục hồi và digest khác bị chặn", async () => {
  await prepareRanked(env, "rollback", seats, 0);
  await env.DB.prepare(
    "CREATE TRIGGER fail_rating BEFORE UPDATE ON profiles WHEN NEW.user_id='b' BEGIN SELECT RAISE(ABORT,'fixture'); END",
  ).run();
  const result = task("rollback");
  await expect(settle(env, result)).rejects.toThrow();
  expect(await count("settlements")).toBe(0);
  expect(await count("rating_events")).toBe(0);
  expect(
    (await env.DB.prepare("SELECT rating FROM profiles ORDER BY user_id").all())
      .results,
  ).toEqual([{ rating: 1200 }, { rating: 1200 }]);
  await env.DB.prepare("DROP TRIGGER fail_rating").run();
  await settle(env, result);
  await expect(settle(env, { ...result, roomId: "different" })).rejects.toThrow(
    "RESULT_DIGEST_MISMATCH",
  );
  expect(await count("settlements")).toBe(1);
});

test("Siêu chớp, Chớp và Nhanh cập nhật độc lập theo thời gian của ván", async () => {
  await env.DB.prepare(
    "UPDATE profiles SET rapid_rating=1400,rapid_peak_rating=1450 WHERE user_id='a'",
  ).run();
  for (const [mode, minutes, increment] of [
    ["bullet", 2, 1],
    ["blitz", 3, 2],
    ["rapid", 10, 15],
  ] as const) {
    const result = task(mode);
    result.match.initialMs = minutes * 60000;
    result.match.incrementMs = increment * 1000;
    await prepareRanked(env, mode, seats, 0);
    await settle(env, result);
  }
  expect(
    (
      await env.DB.prepare(
        "SELECT category,before_rating,after_rating FROM rating_events WHERE user_id='a' ORDER BY rowid",
      ).all()
    ).results,
  ).toEqual([
    { category: "bullet", before_rating: 1200, after_rating: 1216 },
    { category: "blitz", before_rating: 1200, after_rating: 1216 },
    { category: "rapid", before_rating: 1400, after_rating: 1408 },
  ]);
  expect(
    await env.DB.prepare(
      "SELECT bullet_rating,bullet_peak_rating,rating,peak_rating,rapid_rating,rapid_peak_rating FROM profiles WHERE user_id='a'",
    ).first(),
  ).toEqual({
    bullet_rating: 1216,
    bullet_peak_rating: 1216,
    rating: 1216,
    peak_rating: 1216,
    rapid_rating: 1408,
    rapid_peak_rating: 1450,
  });
});

test("R05 · dưới mốc, đúng mốc và vượt mốc chỉ thưởng một lần", async () => {
  await env.DB.prepare(
    "UPDATE profiles SET games_count=25 WHERE user_id='a'",
  ).run();
  await settle(env, task("casual", "friendly"));
  expect(await owned()).toEqual([]);
  for (let games = 1; games <= 26; games++) {
    const result = task(`ranked-${games}`);
    result.seats = { w: seats.w, b: { ref: "bot:1", name: "Bot" } };
    await settle(env, result);
    await settle(env, result);
    expect(await owned()).toEqual([..."BCDEF"].slice(0, Math.floor(games / 5)));
  }
  await env.DB.prepare(
    "UPDATE profiles SET rating=1000 WHERE user_id='a'",
  ).run();
  expect(await owned()).toEqual(["B", "C", "D", "E", "F"]);
});

async function owned() {
  const rows = await env.DB.prepare(
    "SELECT skin_id FROM unlocks WHERE user_id='a' ORDER BY skin_id",
  ).all<{ skin_id: string }>();
  return rows.results.map((row) => row.skin_id);
}

test("Mốc mới áp dụng cho hồ sơ cũ và giữ skin đã mở bằng Elo", async () => {
  await env.DB.prepare("INSERT INTO unlocks VALUES ('a','D',1,'old')").run();
  await env.DB.prepare(
    "UPDATE profiles SET games_count=5 WHERE user_id='a'",
  ).run();
  await migration("0006_skin_games.sql");
  expect(await owned()).toEqual(["B", "D"]);
  await env.DB.prepare(
    "UPDATE profiles SET games_count=25 WHERE user_id='a'",
  ).run();
  await migration("0006_skin_games.sql");
  expect(await owned()).toEqual(["B", "C", "D", "E", "F"]);
});

test("Xếp hạng với bot chỉ ghi Elo người thật một lần", async () => {
  const result = task("bot-ranked");
  result.seats = { w: seats.w, b: { ref: "bot:1", name: "Bot" } };
  expect(await prepareRanked(env, result.match.gameId, result.seats, 0)).toBe(
    true,
  );
  expect(await count("ranked_locks")).toBe(1);
  await settle(env, result);
  await settle(env, result);
  expect(await count("rating_events")).toBe(1);
  expect(await count("ranked_locks")).toBe(0);
  expect(
    await env.DB.prepare(
      "SELECT rating,games_count FROM profiles WHERE user_id='a'",
    ).first(),
  ).toEqual({ rating: 1216, games_count: 0 });
});
