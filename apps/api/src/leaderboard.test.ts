import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { URL } from "node:url";
import { afterEach, beforeEach, expect, test } from "vitest";
import { leaderboard } from "./leaderboard";
import type { Env } from "./types";

let runtime: Miniflare;
let env: Env;
let storage: string;

beforeEach(async () => {
  storage = await mkdtemp(join(tmpdir(), "hidden-chess-leaderboard-"));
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
  for (const file of [
    "0001_initial.sql",
    "0002_ratings.sql",
    "0003_room_memberships.sql",
    "0004_bot_profiles.sql",
    "0005_virtual_leaderboard.sql",
    "0006_replace_historical_names.sql",
    "0007_english_nicknames.sql",
  ]) {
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
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO profiles(user_id,display_name,rating,peak_rating) VALUES ('legacy','Legacy',1251,1298)",
    ),
    env.DB.prepare(
      "INSERT INTO rating_events VALUES ('legacy-game','legacy',1235,16,1251)",
    ),
  ]);
  const migration = await readFile(
    new URL(
      "../../../migrations/0008_time_control_ratings.sql",
      import.meta.url,
    ),
    "utf8",
  );
  await env.DB.batch(
    migration
      .split(";")
      .map((statement) => statement.trim())
      .filter(Boolean)
      .map((statement) => env.DB.prepare(statement)),
  );
});

afterEach(async () => {
  await runtime?.dispose();
  if (storage) await rm(storage, { recursive: true, force: true });
});

test("migration 0005 tạo đủ 200 hồ sơ ảo, Elo đều 200–2000 và tên không trùng", async () => {
  const rows = (
    await env.DB.prepare(
      "SELECT user_id,display_name,rating,peak_rating,games_count,wins FROM profiles WHERE user_id GLOB 'virtual:*' ORDER BY rating DESC,display_name,user_id",
    ).all<{
      user_id: string;
      display_name: string;
      rating: number;
      peak_rating: number;
      games_count: number;
      wins: number;
    }>()
  ).results;
  expect(rows).toHaveLength(200);
  expect(new Set(rows.map((row) => row.user_id)).size).toBe(200);
  expect(new Set(rows.map((row) => row.display_name)).size).toBe(200);
  expect(rows.every((row) => row.user_id.startsWith("virtual:"))).toBe(true);
  expect(rows[0]).toMatchObject({
    user_id: "virtual:001",
    display_name: "SilentKnight",
    rating: 2000,
    peak_rating: 2000,
  });
  expect(rows.at(-1)).toMatchObject({ rating: 200 });
  const expected = Array.from({ length: 200 }, (_, index) =>
    Math.round(2000 - (index * 1800) / 199),
  ).sort((a, b) => a - b);
  expect(rows.map((row) => row.rating).sort((a, b) => a - b)).toEqual(expected);
  expect(
    rows.every(
      (row) =>
        row.peak_rating === row.rating &&
        row.games_count === 0 &&
        row.wins === 0,
    ),
  ).toBe(true);
});

test("0007 dùng biệt danh tiếng Anh cho toàn bộ hồ sơ ảo", async () => {
  const { entries } = await leaderboard(env);
  expect(
    entries
      .filter((entry) => entry.user_id.startsWith("virtual:"))
      .every((entry) => /^[A-Z][a-z]+[A-Z][a-z]+$/.test(entry.display_name)),
  ).toBe(true);
  expect(entries.at(-1)?.display_name).toBe("ArcticArcher");
});

test("bảng xếp hạng trả đủ 200 hạng theo Elo giảm dần", async () => {
  const body = await leaderboard(env);
  expect(body.total).toBe(201);
  expect(body.entries).toHaveLength(201);
  expect(body.entries[0]).toEqual({
    rank: 1,
    user_id: "virtual:001",
    display_name: "SilentKnight",
    avatar_id: "fox",
    rating: 2000,
    peak_rating: 2000,
    games_count: 0,
    wins: 0,
  });
  expect(body.entries.at(-1)).toMatchObject({ rank: 201, rating: 200 });
  expect(body.entries.map((entry) => entry.rank)).toEqual(
    Array.from({ length: 201 }, (_, index) => index + 1),
  );
  expect(
    body.entries.every(
      (entry, index) =>
        index === 0 || body.entries[index - 1].rating >= entry.rating,
    ),
  ).toBe(true);
});

test("Giữ Elo và lịch sử cũ ở Chớp, xếp hạng theo từng cột Elo", async () => {
  expect(
    await env.DB.prepare(
      "SELECT category,before_rating,after_rating FROM rating_events WHERE user_id='legacy'",
    ).first(),
  ).toEqual({ category: "blitz", before_rating: 1235, after_rating: 1251 });
  const entry = async (category: "bullet" | "blitz" | "rapid") =>
    (await leaderboard(env, category)).entries.find(
      ({ user_id }) => user_id === "legacy",
    );
  expect(await entry("blitz")).toMatchObject({
    rating: 1251,
    peak_rating: 1298,
  });
  expect(await entry("bullet")).toMatchObject({
    rating: 1200,
    peak_rating: 1200,
  });
  expect(await entry("rapid")).toMatchObject({
    rating: 1200,
    peak_rating: 1200,
  });
  await env.DB.prepare(
    "UPDATE profiles SET rapid_rating=2001,rapid_peak_rating=2001 WHERE user_id='legacy'",
  ).run();
  expect(await entry("rapid")).toMatchObject({
    rank: 1,
    rating: 2001,
    peak_rating: 2001,
  });
  expect(await entry("blitz")).toMatchObject({
    rating: 1251,
    peak_rating: 1298,
  });
});

test("bảng xếp hạng trả hạng của người xem theo từng cột Elo", async () => {
  const anonymous = await leaderboard(env);
  expect(anonymous.me).toBeNull();
  const blitz = await leaderboard(env, "blitz", "legacy");
  const own = blitz.entries.find((entry) => entry.user_id === "legacy");
  expect(blitz.me).toEqual({ rank: own?.rank, rating: 1251 });
  await env.DB.prepare(
    "UPDATE profiles SET rapid_rating=2001,rapid_peak_rating=2001 WHERE user_id='legacy'",
  ).run();
  expect((await leaderboard(env, "rapid", "legacy")).me).toEqual({
    rank: 1,
    rating: 2001,
  });
  expect((await leaderboard(env, "blitz", "missing")).me).toBeNull();
});
