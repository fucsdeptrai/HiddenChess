import { captureView } from "@hidden-chess/engine/game";
import type { Color } from "@hidden-chess/engine";
import { z } from "zod";
import { activeGameLimit, ratingModes } from "@hidden-chess/match";
import { actorFor, authRoute, issueSession } from "./auth";
import { leaderboard } from "./leaderboard";
import { roomCall, roomConfig, timeConfig } from "./room";
import { fail, json } from "./types";
import type { Actor, Env } from "./types";
import { unlockRules } from "./results";
export { RoomDO } from "./room";

const photoKey = /^profile-images\/[a-f0-9-]{36}\.jpg$/;
const codeChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const codeFormat = /^[A-HJ-NP-Z2-9]{6}$/;
function isProfilePhoto(value: string, background: boolean) {
  const width = background ? 960 : 80;
  const height = background ? 320 : 80;
  if (
    value.length > (background ? 120000 : 7400) ||
    !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value)
  )
    return false;
  try {
    const bytes = atob(value.slice("data:image/jpeg;base64,".length));
    if (!bytes.endsWith("\xff\xd9")) return false;
    // Check the JPEG frame dimensions before accepting a profile image.
    for (let i = 2; i + 9 < bytes.length && bytes.charCodeAt(i) === 255;) {
      const marker = bytes.charCodeAt(i + 1);
      const size = bytes.charCodeAt(i + 2) * 256 + bytes.charCodeAt(i + 3);
      if (size < 2 || i + 2 + size > bytes.length) return false;
      if (marker === 0xc0 || marker === 0xc2)
        return (
          size >= 11 &&
          bytes.slice(i + 4, i + 9) ===
            String.fromCharCode(
              8,
              height >> 8,
              height & 255,
              width >> 8,
              width & 255,
            ) &&
          bytes.includes("\xff\xda", i + 2 + size)
        );
      i += 2 + size;
    }
  } catch {
    return false;
  }
  return false;
}

const configurations = z
  .object({
    displayName: z.string().trim().min(1).max(32),
    avatarId: z
      .enum(["fox", "cat", "owl", "hare", "bear", "wolf"])
      .or(z.string().refine((value) => isProfilePhoto(value, false))),
    backgroundId: z
      .enum(["charcoal", "midnight", "gray"])
      .or(z.string().refine((value) => isProfilePhoto(value, true))),
    skinId: z.enum(["A", "B", "C", "D", "E", "F"]),
  })
  .partial()
  .strict();
type Directory = {
  room_id: string;
  invite_code: string;
  status: string;
  expires_at: number;
};

async function bounded(
  env: Env,
  request: Request,
  action: string,
  limit: number,
) {
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  const bucket = Math.floor(Date.now() / 60000);
  const key = `${action}:${ip}`;
  await env.DB.prepare(
    "DELETE FROM request_limits WHERE bucket_key=? AND bucket<?",
  )
    .bind(key, bucket - 1)
    .run();
  const value = await env.DB.prepare(
    "INSERT INTO request_limits VALUES (?,?,1) ON CONFLICT DO UPDATE SET count=count+1 RETURNING count",
  )
    .bind(key, bucket)
    .first<number>("count");
  return (value ?? limit + 1) <= limit;
}

async function recordMembership(env: Env, actor: Actor, roomId: string) {
  await env.DB.prepare("INSERT OR IGNORE INTO room_memberships VALUES (?,?)")
    .bind(actor.ref, roomId)
    .run();
}

async function revokeSockets(env: Env, actor: Actor) {
  const rows = await env.DB.prepare(
    "SELECT room_id FROM room_memberships WHERE actor_ref=?",
  )
    .bind(actor.ref)
    .all<{ room_id: string }>();
  await Promise.allSettled(
    rows.results.map(({ room_id }) =>
      roomCall(env, room_id, "/revoke", actor, {}),
    ),
  );
}

async function createRoom(env: Env, actor: Actor, request: Request) {
  const input = roomConfig.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("Cấu hình bàn không hợp lệ.");
  if (
    input.data.mode === "ranked" &&
    (!actor.userId || env.RANKED_ENABLED !== "true")
  )
    return fail("Xếp hạng chưa khả dụng.", 403);
  const db = env.DB;
  const byRequest = () =>
    db
      .prepare("SELECT * FROM rooms WHERE owner_ref=? AND create_request_id=?")
      .bind(actor.ref, input.data.requestId)
      .first<Directory>();
  let row = await byRequest();
  const expires = Date.now() + 15 * 60 * 1000;
  for (let attempt = 0; attempt < 8 && !row; attempt++) {
    const roomId = crypto.randomUUID();
    const code = Array.from(
      crypto.getRandomValues(new Uint8Array(6)),
      (value) => codeChars[value % codeChars.length],
    ).join("");
    await db
      .prepare("INSERT OR IGNORE INTO rooms VALUES (?,?,?,?,?,?)")
      .bind(roomId, code, actor.ref, "pending", expires, input.data.requestId)
      .run();
    row = await byRequest();
  }
  if (!row) return fail("Chưa tạo được mã mời.", 503);
  if (row.expires_at <= Date.now() && row.status === "pending")
    return fail("Mã đã hết hạn.", 410);
  if (row.status === "ready") {
    await recordMembership(env, actor, row.room_id);
    return roomCall(env, row.room_id, "/view", actor);
  }
  const response = await roomCall(env, row.room_id, "/init", actor, {
    id: row.room_id,
    code: row.invite_code,
    minutes: input.data.minutes,
    increment: input.data.increment,
    mode: input.data.mode,
    expires: row.expires_at,
  });
  if (response.ok) {
    await recordMembership(env, actor, row.room_id);
    await db
      .prepare("UPDATE rooms SET status='ready' WHERE room_id=?")
      .bind(row.room_id)
      .run();
  }
  return response;
}

async function me(env: Env, actor: Actor, request: Request) {
  const { userId } = actor;
  if (!userId)
    return request.method === "GET"
      ? json({ guest: true, display_name: actor.name, skin_id: "A" })
      : fail("Đăng nhập để đổi hồ sơ.", 403);
  const counts = await env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM seats JOIN games ON games.id = seats.game_id
        WHERE actor_ref = ? AND ended_at IS NOT NULL) AS history_count,
       (SELECT COUNT(*) FROM seats JOIN games ON games.id = seats.game_id
        WHERE actor_ref = ? AND ended_at IS NOT NULL AND games.outcome = seats.side) AS history_wins,
       (SELECT COUNT(*) FROM rating_events WHERE user_id = ?) AS ranked_games_count`,
  )
    .bind(actor.ref, actor.ref, userId)
    .first<{
      history_count: number;
      history_wins: number;
      ranked_games_count: number;
    }>();
  const gamesCount = counts?.history_count ?? 0;
  const historyWins = counts?.history_wins ?? 0;
  const owned = await env.DB.prepare(
    "SELECT skin_id FROM unlocks WHERE user_id=?",
  )
    .bind(userId)
    .all<{ skin_id: string }>();
  const unlocked = new Set([
    "A",
    ...owned.results.map(({ skin_id }) => skin_id),
  ]);
  for (const [skin, { target }] of Object.entries(unlockRules))
    if ((counts?.ranked_games_count ?? 0) >= target) unlocked.add(skin);
  if (request.method === "PATCH") {
    const data = configurations.safeParse(
      await request.json().catch(() => null),
    );
    if (!data.success) return fail("Cài đặt hồ sơ không hợp lệ.");
    const { displayName, avatarId, backgroundId, skinId } = data.data;
    if (skinId && !unlocked.has(skinId))
      return fail("Bộ quân chưa mở khóa.", 403);
    const photos = env.PHOTOS;
    const origin = env.PHOTO_ORIGIN ?? "/api";
    const uploads: string[] = [];
    async function store(value?: string) {
      if (!value?.startsWith("data:") || !photos) return value ?? null;
      const key = `profile-images/${crypto.randomUUID()}.jpg`;
      const bytes = Uint8Array.from(atob(value.split(",")[1]!), (c) =>
        c.charCodeAt(0),
      );
      await photos.put(key, bytes, {
        httpMetadata: { contentType: "image/jpeg" },
      });
      uploads.push(key);
      return `${origin}/${key}`;
    }
    if (
      photos &&
      [avatarId, backgroundId].some((v) => v?.startsWith("data:")) &&
      !(await bounded(env, request, "photo", 20))
    )
      return fail("Thử tải ảnh lại sau một phút.", 429);
    const previous = await env.DB.prepare(
      "SELECT avatar_id,background_id,version FROM profiles WHERE user_id=?",
    )
      .bind(userId)
      .first<{ avatar_id: string; background_id: string; version: number }>();
    if (!previous) return fail("Không tìm thấy hồ sơ.", 404);
    let updated;
    try {
      updated = await env.DB.prepare(
        "UPDATE profiles SET display_name=coalesce(?,display_name),avatar_id=coalesce(?,avatar_id),background_id=coalesce(?,background_id),skin_id=coalesce(?,skin_id),version=version+1 WHERE user_id=? AND version=?",
      )
        .bind(
          displayName ?? null,
          await store(avatarId),
          await store(backgroundId),
          skinId ?? null,
          userId,
          previous.version,
        )
        .run();
    } catch {
      if (uploads.length) await photos?.delete(uploads).catch(() => {});
      return fail("Không lưu được hồ sơ. Hãy thử lại.", 503);
    }
    if (!updated.meta.changes) {
      if (uploads.length) await photos?.delete(uploads).catch(() => {});
      return fail("Hồ sơ vừa thay đổi. Hãy tải lại trang.", 409);
    }
    const obsolete = [
      avatarId && previous.avatar_id,
      backgroundId && previous.background_id,
    ].flatMap((url) => {
      if (!url?.startsWith(origin + "/")) return [];
      const key = url.slice(origin.length + 1);
      return photoKey.test(key) ? [key] : [];
    });
    if (obsolete.length) await photos?.delete(obsolete).catch(() => {});
  }
  const profile = await env.DB.prepare(
    `SELECT display_name,avatar_id,background_id,skin_id,rating,peak_rating,games_count,wins,
            bullet_rating,bullet_peak_rating,rapid_rating,rapid_peak_rating
     FROM profiles WHERE user_id=?`,
  )
    .bind(userId)
    .first();
  return json({
    ...profile,
    history_count: gamesCount,
    ranked_games_count: counts?.ranked_games_count ?? 0,
    games_count: gamesCount,
    wins: historyWins,
    guest: false,
    unlocked: [...unlocked],
    rules: unlockRules,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!path.startsWith("/api/") && !path.startsWith("/ws/"))
      return env.ASSETS.fetch(request);
    if (
      request.method === "GET" &&
      !env.PHOTO_ORIGIN &&
      path.startsWith("/api/profile-images/")
    ) {
      const key = path.slice(5);
      const file = photoKey.test(key) && (await env.PHOTOS?.get(key));
      if (!file) return fail("Không tìm thấy ảnh.", 404);
      return new Response(file.body, {
        headers: {
          "content-type": "image/jpeg",
          "x-content-type-options": "nosniff",
        },
      });
    }
    if (path === "/api/health" && request.method === "GET")
      return json({ ok: true });
    const upgrade = request.headers.get("upgrade");
    const origin = request.headers.get("origin");
    if (
      (upgrade || request.method !== "GET") &&
      origin !== (env.APP_ORIGIN ?? url.origin)
    )
      return fail("Nguồn yêu cầu không hợp lệ.", 403);
    if (
      request.method !== "GET" &&
      Number(request.headers.get("content-length") ?? 0) >
        (path === "/api/me" && request.method === "PATCH" ? 128192 : 8192)
    )
      return fail("Yêu cầu quá dài.", 413);
    if (path.startsWith("/api/auth/")) {
      if (
        request.method === "POST" &&
        ["/api/auth/logout", "/api/auth/sign-out"].includes(path)
      ) {
        const previous = await actorFor(env, request);
        const response = await authRoute(env, request, path);
        if (response.ok && previous) await revokeSockets(env, previous);
        return response;
      }
      return authRoute(env, request, path);
    }
    if (path === "/api/leaderboard" && request.method === "GET") {
      const category = z
        .enum(ratingModes)
        .safeParse(url.searchParams.get("category") ?? "blitz");
      if (!category.success) return fail("Hạng Elo không hợp lệ.");
      const actor = await actorFor(env, request);
      return json(await leaderboard(env, category.data, actor?.userId));
    }
    if (
      (path === "/api/rooms" ||
        path === "/api/rooms/join" ||
        path === "/api/quick-match") &&
      env.ONLINE_ENABLED === "false"
    ) {
      return fail("Bàn mời đang tạm đóng.", 503);
    }
    const actor = await actorFor(env, request);
    if (path === "/api/guest" && request.method === "POST") {
      if (actor) return json({ ok: true });
      if (!(await bounded(env, request, "guest", 60)))
        return fail("Thử lại sau một phút.", 429);
      return issueSession(env, request, `guest:${crypto.randomUUID()}`);
    }
    if (!actor) return fail("Cần phiên hợp lệ.", 401);
    if (path === "/api/rooms/active" && request.method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT room_id FROM active_games WHERE scope=? AND actor_ref=? AND deadline_ms>? ORDER BY deadline_ms DESC LIMIT ?",
      )
        .bind(
          env.ACTIVE_GAMES_SCOPE ?? "maskchess",
          actor.ref,
          Date.now(),
          activeGameLimit,
        )
        .all<{ room_id: string }>();
      return json(results.map(({ room_id }) => room_id));
    }
    const activeRoom = path.match(/^\/api\/rooms\/([0-9a-f-]{36})\/active$/);
    if (activeRoom && request.method === "GET")
      return roomCall(env, activeRoom[1], "/active", actor);
    if (path === "/api/me" && ["GET", "PATCH"].includes(request.method))
      return me(env, actor, request);
    if (path === "/api/quick-match/cancel" && request.method === "POST") {
      const input = z
        .object({ roomId: z.uuid() })
        .strict()
        .safeParse(await request.json().catch(() => null));
      if (!input.success) return fail("Bàn không hợp lệ.");
      return roomCall(env, input.data.roomId, "/quick-cancel", actor, {});
    }
    if (path === "/api/quick-match" && request.method === "POST") {
      const input = timeConfig.safeParse(
        await request.json().catch(() => null),
      );
      if (!input.success) return fail("Thời gian không hợp lệ.");
      if (
        input.data.mode === "ranked" &&
        (!actor.userId || env.RANKED_ENABLED !== "true")
      )
        return fail(
          !actor.userId
            ? "Đăng nhập để ghép trận xếp hạng."
            : "Xếp hạng chưa khả dụng.",
          403,
        );
      if (!(await bounded(env, request, `quick:${actor.ref}`, 10)))
        return fail("Thử lại sau một phút.", 429);
      const duration = input.data;
      const room = await roomCall(
        env,
        `quick-queue:${duration.mode}:${duration.minutes}+${duration.increment}`,
        "/quick-queue",
        actor,
        duration,
      );
      if (room.ok) {
        const snapshot = await room.clone().json<{ lobby: { id: string } }>();
        await recordMembership(env, actor, snapshot.lobby.id);
      }
      return room;
    }
    if (path === "/api/rooms" && request.method === "POST") {
      if (!(await bounded(env, request, "create", 20)))
        return fail("Tạo quá nhiều bàn.", 429);
      return createRoom(env, actor, request);
    }
    if (path === "/api/rooms/join" && request.method === "POST") {
      if (!(await bounded(env, request, "join", 60)))
        return fail("Thử lại sau một phút.", 429);
      const input = await request.json<{ code?: unknown }>().catch(() => null);
      const code =
        typeof input?.code === "string"
          ? input.code.replace(/\s/g, "").toUpperCase()
          : "";
      if (!codeFormat.test(code)) return fail("Mã phải có sáu ký tự hợp lệ.");
      const row = await env.DB.prepare(
        "SELECT * FROM rooms WHERE invite_code=? AND status='ready'",
      )
        .bind(code)
        .first<Directory>();
      if (!row) return fail("Không tìm thấy mã mời.", 404);
      const joined = await roomCall(env, row.room_id, "/join", actor, {});
      if (joined.ok) await recordMembership(env, actor, row.room_id);
      return joined;
    }
    const ws = path.match(/^\/ws\/rooms\/([0-9a-f-]{36})$/);
    if (ws && upgrade?.toLowerCase() === "websocket")
      return roomCall(env, ws[1], "/ws", actor, undefined, "websocket");
    if (path === "/api/me/ratings" && request.method === "GET") {
      if (!actor.userId) return json([]);
      const ratings = await env.DB.prepare(
        `SELECT category, started_at, ended_at, before_rating, after_rating
         FROM rating_events JOIN games ON games.id = rating_events.game_id
         WHERE user_id = ? ORDER BY ended_at, rating_events.rowid`,
      )
        .bind(actor.userId)
        .all();
      return json(ratings.results);
    }
    if (path === "/api/me/games" && request.method === "GET") {
      const list = await env.DB.prepare(
        `WITH mine AS (
           SELECT games.id, mode, started_at, ended_at, outcome, reason, ply, rating_status,
                  side, CASE side WHEN 'w' THEN black_ref ELSE white_ref END AS opponent,
                  COUNT(*) OVER () AS total
           FROM games JOIN seats ON seats.game_id = games.id
           WHERE actor_ref = ? AND ended_at IS NOT NULL
         ), page AS (
           SELECT *, CASE WHEN opponent LIKE 'user:%' THEN substr(opponent,6)
                          WHEN opponent LIKE 'test:%' THEN opponent END AS opponent_id
           FROM mine WHERE ended_at < ? OR (ended_at = ? AND id < ?)
           ORDER BY ended_at DESC, id DESC LIMIT 20
         )
         SELECT page.id, page.mode, page.started_at, page.ended_at, page.outcome, page.reason,
                page.ply, page.rating_status, page.side, page.total,
                json_extract(replay.public_replay, '$.initialMs') AS initial_ms,
                json_extract(replay.public_replay, '$.incrementMs') AS increment_ms,
                coalesce(p.display_name, virtual.display_name, 'Virtual Player ' || bot.id, 'Khách') AS opponent_name,
                coalesce(p.avatar_id, virtual.avatar_id) AS opponent_avatar,
                other.before_rating AS opponent_rating,
                own.before_rating AS my_rating, own.delta
         FROM page
         JOIN games replay ON replay.id = page.id
         LEFT JOIN profiles p ON p.user_id = page.opponent_id
         LEFT JOIN bot_profiles bot ON page.opponent LIKE 'bot:%' AND bot.id = substr(page.opponent,5)
         LEFT JOIN profiles virtual ON page.opponent LIKE 'bot:%'
           AND virtual.user_id = printf('virtual:%03d', CAST(substr(page.opponent,5) AS INTEGER))
         LEFT JOIN rating_events own ON own.game_id = page.id AND own.user_id = ?
         LEFT JOIN rating_events other ON other.game_id = page.id AND other.user_id = page.opponent_id
         ORDER BY page.ended_at DESC, page.id DESC`,
      );
      const cursor = Number(url.searchParams.get("cursor")) || Date.now() + 1;
      const rows = await list
        .bind(
          actor.ref,
          cursor,
          cursor,
          url.searchParams.get("before") ?? "",
          actor.userId ?? null,
        )
        .all();
      return json(rows.results);
    }
    const game = path.match(/^\/api\/games\/([0-9a-f-]{36})$/);
    if (game && request.method === "GET") {
      const record = await env.DB.prepare(
        "SELECT mode,ended_at,outcome,reason,ply,rating_status,rules_version,public_replay,seats.side FROM games JOIN seats ON seats.game_id=games.id WHERE actor_ref=? AND games.id=?",
      )
        .bind(actor.ref, game[1])
        .first<{ side: Color; public_replay: string | null }>();
      if (!record) return fail("Không tìm thấy ván.", 404);
      const { side, public_replay, ...summary } = record;
      if (!public_replay) return json({ ...summary, public_replay });
      const replay = JSON.parse(public_replay);
      const captures = captureView(
        replay.history,
        replay.pendingPromotion ?? null,
        side,
        replay.initialBoard,
      );
      return json({
        ...summary,
        public_replay: JSON.stringify({ ...replay, ...captures }),
      });
    }
    return fail("Không tìm thấy trang.", 404);
  },
} satisfies ExportedHandler<Env>;
