import type { RoomDO } from "./room";

export type Env = {
  DB: D1Database;
  PHOTOS?: R2Bucket;
  PHOTO_ORIGIN?: string;
  ROOMS: DurableObjectNamespace<RoomDO>;
  ASSETS: Fetcher;
  RANKED_ENABLED: string;
  APP_ORIGIN?: string;
  ACTIVE_GAMES_SCOPE?: string;
  ONLINE_ENABLED?: string;
  CHAT_ENABLED?: string;
  LOCAL_TEST_AUTH: string;
  BETTER_AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
};
export type Actor = {
  ref: string;
  name: string;
  avatarId?: string;
  userId?: string;
  expires: number;
  guestHash?: string;
  authSession?: string;
};
export const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "cache-control": "no-store" } });
export const fail = (error: string, status = 400) => json({ error }, status);
export const hash = async (value: string) => {
  const buffer = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(buffer), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
};
