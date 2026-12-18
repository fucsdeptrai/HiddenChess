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
});

afterEach(async () => {
  await runtime?.dispose();
  if (storage) await rm(storage, { recursive: true, force: true });
});

test("migration 0005 tạo đủ 200 hồ sơ ảo, Elo đều 200–2000 và tên không trùng", async () => {
  const rows = (
    await env.DB.prepare(
      "SELECT user_id,display_name,rating,peak_rating,games_count,wins FROM profiles ORDER BY rating DESC,display_name,user_id",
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
    display_name: "Trấn Thành",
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

test("migration 0006 thay hết tên nhân vật lịch sử và kỳ thủ cờ vua", async () => {
  const rows = (
    await env.DB.prepare(
      "SELECT user_id,display_name FROM profiles WHERE user_id LIKE 'virtual:%' ORDER BY user_id",
    ).all<{ user_id: string; display_name: string }>()
  ).results;
  expect(rows).toHaveLength(200);
  expect(new Set(rows.map((row) => row.display_name)).size).toBe(200);
  const removed = [
    "Nguyễn Du",
    "Nguyễn Trãi",
    "Hồ Xuân Hương",
    "Xuân Diệu",
    "Huy Cận",
    "Tố Hữu",
    "Chế Lan Viên",
    "Nguyễn Bỉnh Khiêm",
    "Nguyễn Đình Chiểu",
    "Nguyễn Khuyến",
    "Trần Tế Xương",
    "Vũ Trọng Phụng",
    "Nam Cao",
    "Ngô Tất Tố",
    "Nguyên Hồng",
    "Tô Hoài",
    "Nguyễn Tuân",
    "Thạch Lam",
    "Xuân Quỳnh",
    "Lưu Quang Vũ",
    "Hồ Chí Minh",
    "Võ Nguyên Giáp",
    "Trần Hưng Đạo",
    "Nguyễn Huệ",
    "Lê Lợi",
    "Lý Thường Kiệt",
    "Phan Bội Châu",
    "Phan Chu Trinh",
    "Nguyễn Thái Học",
    "Trương Định",
    "Tôn Thất Thuyết",
    "Hoàng Hoa Thám",
    "Nguyễn Trung Trực",
    "Nguyễn Công Trứ",
    "Chu Văn An",
    "Hai Bà Trưng",
    "Triệu Thị Trinh",
    "Lê Quý Đôn",
    "Lê Hữu Trác",
    "Trần Đại Nghĩa",
    "Tạ Quang Bửu",
    "Nguyễn Văn Hiệu",
    "Đặng Văn Ngữ",
    "Tôn Thất Tùng",
    "Phạm Ngọc Thạch",
    "Võ Tòng Xuân",
    "Ngô Bảo Châu",
    "Nguyễn Ngọc Ký",
    "Võ Trọng Nghĩa",
    "Hoàng Thúc Hào",
    "Lê Quang Liêm",
    "Nguyễn Ngọc Trường Sơn",
    "Phạm Lê Thảo Nguyên",
    "Nguyễn Thị Mai Hưng",
    "Trần Tuấn Minh",
    "Đào Thiên Hải",
    "Nguyễn Anh Dũng",
    "Từ Hoàng Thông",
    "Nguyễn Thị Thanh An",
  ];
  expect(rows.filter((row) => removed.includes(row.display_name))).toEqual([]);
  const name = (id: string) =>
    rows.find((row) => row.user_id === id)?.display_name;
  expect(name("virtual:086")).toBe("Hồng Vân");
  expect(name("virtual:126")).toBe("H'Hen Niê");
  expect(name("virtual:137")).toBe("Charlie Nguyễn");
  expect(name("virtual:184")).toBe("Châu Tuyết Vân");
  expect(name("virtual:192")).toBe("Trần Văn Vũ");
});

test("bảng xếp hạng trả đủ 200 hạng theo Elo giảm dần", async () => {
  const body = await leaderboard(env);
  expect(body.total).toBe(200);
  expect(body.entries).toHaveLength(200);
  expect(body.entries[0]).toEqual({
    rank: 1,
    user_id: "virtual:001",
    display_name: "Trấn Thành",
    avatar_id: "fox",
    rating: 2000,
    peak_rating: 2000,
    games_count: 0,
    wins: 0,
  });
  expect(body.entries.at(-1)).toMatchObject({ rank: 200, rating: 200 });
  expect(body.entries.map((entry) => entry.rank)).toEqual(
    Array.from({ length: 200 }, (_, index) => index + 1),
  );
  expect(
    body.entries.every(
      (entry, index) =>
        index === 0 || body.entries[index - 1].rating >= entry.rating,
    ),
  ).toBe(true);
});
