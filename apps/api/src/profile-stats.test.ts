import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { URL } from "node:url";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import worker from "./index";
import type { Env } from "./types";

vi.mock("cloudflare:workers", () => ({
  DurableObject: class {
    constructor(
      readonly ctx: DurableObjectState,
      readonly env: Env,
    ) {}
  },
}));

let runtime: Miniflare;
let env: Env;
let storage: string;

async function migrate(file: string) {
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

beforeEach(async () => {
  storage = await mkdtemp(join(tmpdir(), "hidden-chess-profile-stats-"));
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
    LOCAL_TEST_AUTH: "true",
    ASSETS: { fetch: () => new Response() },
  } as unknown as Env;
  await migrate("0001_initial.sql");
  await migrate("0002_ratings.sql");
  await migrate("0008_time_control_ratings.sql");
});

afterEach(async () => {
  await runtime?.dispose();
  if (storage) await rm(storage, { recursive: true, force: true });
});

test("Hồ sơ đếm toàn bộ ván đã kết thúc từ lịch sử, kể cả ván bot và quá 20 ván", async () => {
  const origin = "http://127.0.0.1:8788";
  await env.DB.prepare(
    "INSERT INTO profiles(user_id,display_name,games_count,wins) VALUES ('test:an','An',1,1)",
  ).run();
  const insertGame = env.DB.prepare(
    "INSERT INTO games VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
  );
  const insertSeat = env.DB.prepare("INSERT INTO seats VALUES (?,?,?)");
  const statements: D1PreparedStatement[] = [];
  for (let index = 1; index <= 25; index++) {
    const side = index % 2 === 0 ? "w" : "b";
    const outcome = index <= 10 ? side : index <= 15 ? (side === "w" ? "b" : "w") : "draw";
    const id = `finished-${index}`;
    statements.push(
      insertGame.bind(
        id,
        "room",
        "up-3",
        index % 3 === 0 ? "bot" : "ranked",
        side === "w" ? "test:an" : "bot:1",
        side === "w" ? "bot:1" : "test:an",
        index,
        index + 1,
        outcome,
        index % 3 === 0 ? "resign" : "timeout",
        4,
        "done",
        null,
      ),
      insertSeat.bind(id, side, "test:an"),
    );
  }
  for (const id of ["unfinished-w", "unfinished-b"]) {
    statements.push(
      insertGame.bind(
        id,
        "room",
        "up-3",
        "friendly",
        "test:an",
        "guest:other",
        0,
        null,
        null,
        null,
        0,
        "done",
        null,
      ),
      insertSeat.bind(id, "w", "test:an"),
    );
  }
  statements.push(
    insertGame.bind(
      "other-user",
      "room",
      "up-3",
      "friendly",
      "test:minh",
      "guest:other",
      0,
      1,
      "w",
      "resign",
      0,
      "done",
      null,
    ),
    insertSeat.bind("other-user", "w", "test:minh"),
  );
  await env.DB.batch(statements);

  const login = await worker.fetch(
    new Request(`${origin}/api/auth/test`, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ id: "an" }),
    }),
    env,
  );
  expect(login.ok).toBe(true);
  const cookie = login.headers.get("set-cookie")!.split(";")[0]!;
  const response = await worker.fetch(
    new Request(`${origin}/api/me`, { headers: { cookie } }),
    env,
  );
  expect(response.status).toBe(200);
  const profile = (await response.json()) as Record<string, unknown>;
  expect(profile).toMatchObject({
    games_count: 25,
    wins: 10,
    history_count: 25,
    ranked_games_count: 0,
  });
});
