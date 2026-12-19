import { betterAuth } from "better-auth";
import { fail, hash, json } from "./types";
import type { Actor, Env } from "./types";

const sessionDuration = 7 * 24 * 60 * 60 * 1000;
const cookieName = "hc_session";
const testUsers = { linh: "Linh", minh: "Minh", an: "An" } as const;

function auth(env: Env, origin: string) {
  if (
    !env.BETTER_AUTH_SECRET ||
    !env.GOOGLE_CLIENT_ID ||
    !env.GOOGLE_CLIENT_SECRET
  )
    return null;
  return betterAuth({
    appName: "MaskChess",
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.APP_ORIGIN ?? origin,
    database: env.DB,
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
      },
    },
  });
}

function cookie(request: Request) {
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
}

function sessionHeader(request: Request, token: string, age: number) {
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${new URL(request.url).protocol === "https:" ? "; Secure" : ""}`;
}

export function localAuthAllowed(env: Env, request: Request) {
  const url = new URL(request.url);
  return (
    env.LOCAL_TEST_AUTH === "true" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1")
  );
}

export async function issueSession(env: Env, request: Request, ref: string) {
  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`;
  const expires = Date.now() + sessionDuration;
  await env.DB.prepare("INSERT INTO guest_sessions VALUES (?, ?, ?)")
    .bind(await hash(token), ref, expires)
    .run();
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "content-type": "application/json",
      "set-cookie": sessionHeader(request, token, sessionDuration / 1000),
      "cache-control": "no-store",
    },
  });
}

async function actorProfile(env: Env, userId: string, initialName: string) {
  await env.DB.prepare(
    "INSERT INTO profiles(user_id,display_name) VALUES(?,?) ON CONFLICT(user_id) DO NOTHING",
  )
    .bind(userId, initialName.trim().slice(0, 32) || "Người chơi")
    .run();
  const profile = await env.DB.prepare(
    "SELECT display_name, avatar_id, rating FROM profiles WHERE user_id=?",
  )
    .bind(userId)
    .first<{ display_name: string; avatar_id: string; rating: number }>();
  return {
    name: profile?.display_name ?? initialName,
    avatarId: profile?.avatar_id,
    rating: profile?.rating,
  };
}

export async function actorFor(
  env: Env,
  request: Request,
): Promise<Actor | null> {
  const provider = auth(env, new URL(request.url).origin);
  if (provider) {
    const identity = await provider.api.getSession({
      headers: request.headers,
    });
    if (identity)
      return {
        ref: `user:${identity.user.id}`,
        userId: identity.user.id,
        expires: identity.session.expiresAt.getTime(),
        ...(await actorProfile(env, identity.user.id, identity.user.name)),
        authSession: identity.session.id,
      };
  }
  const token = cookie(request);
  if (!token) return null;
  const guestHash = await hash(token);
  const entry = await env.DB.prepare(
    "SELECT actor_ref,expires_at FROM guest_sessions WHERE token_hash=? AND expires_at>?",
  )
    .bind(guestHash, Date.now())
    .first<{ actor_ref: string; expires_at: number }>();
  if (!entry) return null;
  const { actor_ref: ref, expires_at: expires } = entry;
  if (!ref.startsWith("test:"))
    return { ref, name: "Khách", expires, guestHash };
  if (!localAuthAllowed(env, request)) return null;
  const userId = ref;
  const key = ref.slice(5) as keyof typeof testUsers;
  return {
    ref,
    userId,
    ...(await actorProfile(env, userId, testUsers[key])),
    expires,
    guestHash,
  };
}

export async function activeSession(env: Env, actor: Actor) {
  if (actor.expires <= Date.now()) return false;
  if (actor.guestHash) {
    return !!(await env.DB.prepare(
      "SELECT 1 FROM guest_sessions WHERE token_hash=? AND actor_ref=? AND expires_at>?",
    )
      .bind(actor.guestHash, actor.ref, Date.now())
      .first());
  }
  return (
    !!actor.authSession &&
    !!(await env.DB.prepare("SELECT 1 FROM session WHERE id=? AND userId=?")
      .bind(actor.authSession, actor.userId)
      .first())
  );
}

export async function authRoute(env: Env, request: Request, path: string) {
  if (path === "/api/auth/options")
    return json({
      google: !!auth(env, new URL(request.url).origin),
      testAccounts: localAuthAllowed(env, request)
        ? Object.entries(testUsers).map(([id, name]) => ({ id, name }))
        : [],
    });
  if (
    path === "/api/auth/test" &&
    request.method === "POST" &&
    localAuthAllowed(env, request)
  ) {
    const body = await request.json<{ id?: string }>().catch(() => null);
    if (!body?.id || !Object.hasOwn(testUsers, body.id))
      return fail("Tài khoản thử không tồn tại.");
    return issueSession(env, request, `test:${body.id}`);
  }
  const provider = auth(env, new URL(request.url).origin);
  if (path === "/api/auth/logout" && request.method === "POST") {
    const token = cookie(request);
    if (token)
      await env.DB.prepare("DELETE FROM guest_sessions WHERE token_hash=?")
        .bind(await hash(token))
        .run();
    const headers = new Headers({
      "set-cookie": sessionHeader(request, "", 0),
    });
    if (provider) {
      const response = await provider.api.signOut({
        headers: request.headers,
        asResponse: true,
      });
      if (!response.ok) return response;
      for (const value of response.headers.getAll("Set-Cookie"))
        headers.append("set-cookie", value);
    }
    return new Response(null, { status: 204, headers });
  }
  return provider
    ? provider.handler(request)
    : fail("Chưa cấu hình đăng nhập.", 404);
}
