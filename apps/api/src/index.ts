import { z } from "zod";
import { actorFor, authRoute, issueSession } from "./auth";
import { leaderboard } from "./leaderboard";
import { roomCall, roomConfig } from "./room";
import { fail, json } from "./types";
import type { Actor, Env } from "./types";
import { unlockRules } from "./results";
export { RoomDO } from "./room";

const codeChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const codeFormat = /^[A-HJ-NP-Z2-9]{6}$/;
function isAvatarPhoto(value: string) {
  if (
    value.length > 7400 ||
    !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value)
  )
    return false;
  try {
    const bytes = atob(value.slice("data:image/jpeg;base64,".length));
    if (!bytes.endsWith("\xff\xd9")) return false;
    // Check the JPEG frame dimensions before accepting a public thumbnail.
    for (let i = 2; i + 9 < bytes.length && bytes.charCodeAt(i) === 255;) {
      const marker = bytes.charCodeAt(i + 1);
      const size = bytes.charCodeAt(i + 2) * 256 + bytes.charCodeAt(i + 3);
      if (size < 2 || i + 2 + size > bytes.length) return false;
      if (marker === 0xc0 || marker === 0xc2)
        return (
          size >= 11 &&
          bytes.slice(i + 4, i + 9) === "\x08\x00P\x00P" &&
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
      .or(z.string().refine(isAvatarPhoto)),
    backgroundId: z.enum(["charcoal", "midnight", "gray"]),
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
  if (request.method === "PATCH") {
    const data = configurations.safeParse(
      await request.json().catch(() => null),
    );
    if (!data.success) return fail("Cài đặt hồ sơ không hợp lệ.");
    const { displayName, avatarId, backgroundId, skinId } = data.data;
    if (
      skinId &&
      skinId !== "A" &&
      !(await env.DB.prepare(
        "SELECT 1 FROM unlocks WHERE user_id=? AND skin_id=?",
      )
        .bind(userId, skinId)
        .first())
    )
      return fail("Bộ quân chưa mở khóa.", 403);
    await env.DB.prepare(
      "UPDATE profiles SET display_name=coalesce(?,display_name),avatar_id=coalesce(?,avatar_id),background_id=coalesce(?,background_id),skin_id=coalesce(?,skin_id),version=version+1 WHERE user_id=?",
    )
      .bind(
        displayName ?? null,
        avatarId ?? null,
        backgroundId ?? null,
        skinId ?? null,
        userId,
      )
      .run();
  }
  const profile = await env.DB.prepare(
    "SELECT display_name,avatar_id,background_id,skin_id,rating,peak_rating,games_count,wins FROM profiles WHERE user_id=?",
  )
    .bind(userId)
    .first();
  const unlocked = await env.DB.prepare(
    "SELECT skin_id FROM unlocks WHERE user_id=?",
  )
    .bind(userId)
    .all<{ skin_id: string }>();
  return json({
    ...profile,
    guest: false,
    unlocked: ["A", ...unlocked.results.map(({ skin_id }) => skin_id)],
    rules: unlockRules,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!path.startsWith("/api/") && !path.startsWith("/ws/"))
      return env.ASSETS.fetch(request);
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
      Number(request.headers.get("content-length") ?? 0) > 8192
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
    if (path === "/api/leaderboard" && request.method === "GET")
      return json(await leaderboard(env));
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
      const input = z
        .object({
          minutes: z.union([z.literal(3), z.literal(5), z.literal(10)]),
        })
        .strict()
        .safeParse(await request.json().catch(() => null));
      if (!input.success) return fail("Thời gian không hợp lệ.");
      if (!(await bounded(env, request, `quick:${actor.ref}`, 10)))
        return fail("Thử lại sau một phút.", 429);
      const duration = input.data.minutes;
      const room = await roomCall(
        env,
        `quick-queue:${duration}`,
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
    if (path === "/api/me/games" && request.method === "GET") {
      const list = await env.DB.prepare(
        "SELECT id,mode,ended_at,outcome,reason,ply,rating_status FROM games JOIN seats ON seats.game_id=games.id WHERE actor_ref=? AND ended_at<? ORDER BY ended_at DESC LIMIT 20",
      )
        .bind(
          actor.ref,
          Number(url.searchParams.get("cursor")) || Date.now() + 1,
        )
        .all();
      return json(list.results);
    }
    const game = path.match(/^\/api\/games\/([0-9a-f-]{36})$/);
    if (game && request.method === "GET") {
      const record = await env.DB.prepare(
        "SELECT mode,ended_at,outcome,reason,ply,rating_status,public_replay FROM games JOIN seats ON seats.game_id=games.id WHERE actor_ref=? AND games.id=?",
      )
        .bind(actor.ref, game[1])
        .first();
      return record ? json(record) : fail("Không tìm thấy ván.", 404);
    }
    return fail("Không tìm thấy trang.", 404);
  },
} satisfies ExportedHandler<Env>;
