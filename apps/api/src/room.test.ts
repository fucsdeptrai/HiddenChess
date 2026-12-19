import { expect, test, vi } from "vitest";
import { RoomDO } from "./room";
import type { Actor, Env } from "./types";

vi.mock("cloudflare:workers", () => ({
  DurableObject: class {
    constructor(
      readonly ctx: DurableObjectState,
      readonly env: Env,
    ) {}
  },
}));

const owner: Actor = {
  ref: "user:linh",
  userId: "linh",
  name: "Linh",
  authSession: "session-a",
  expires: Number.MAX_SAFE_INTEGER,
};
const secondSession = { ...owner, authSession: "session-b" };

function rankedRoom(localTestAuth: "true" | "false") {
  const view = vi.fn(() => Response.json({ resumed: true }));
  const env = {
    LOCAL_TEST_AUTH: localTestAuth,
    ROOMS: { idFromName: (name: string) => name, get: () => ({ fetch: view }) },
  } as unknown as Env;
  const ctx = {
    blockConcurrencyWhile: (callback: () => Promise<Response>) => callback(),
    storage: {
      get: async (key: string) =>
        key === "waiting"
          ? {
              roomId: "room",
              ref: owner.ref,
              authSession: owner.authSession,
              until: Number.MAX_SAFE_INTEGER,
            }
          : {
              lobby: {
                mode: "ranked",
                owner,
                expires: Number.MAX_SAFE_INTEGER,
                guest: null,
                ready: [],
              },
              game: null,
              chat: [],
              outbox: [],
            },
    },
  } as unknown as DurableObjectState;

  const room = new RoomDO(ctx, env);
  return {
    view,
    request: (path: string, actor: Actor) =>
      room.fetch(
        new Request("https://room.internal" + path, {
          method: "POST",
          headers: {
            "x-room-actor": encodeURIComponent(JSON.stringify(actor)),
          },
          body: JSON.stringify({ minutes: 5, increment: 0, mode: "ranked" }),
        }),
      ),
  };
}

test("Ngoài dev, phiên thứ hai không tiếp quản lượt ghép xếp hạng của cùng tài khoản", async () => {
  const room = rankedRoom("false");
  expect((await room.request("/quick-queue", secondSession)).status).toBe(409);
  expect(room.view).not.toHaveBeenCalled();
  expect((await room.request("/quick-queue", owner)).status).toBe(200);
});

test("Ngoài dev, cùng tài khoản không thể dùng mã mời xếp hạng của chính mình", async () => {
  const room = rankedRoom("false");
  expect((await room.request("/join", secondSession)).status).toBe(403);
  expect((await room.request("/quick-pair", secondSession)).status).toBe(403);
});

test("Dev giữ luồng mở lại lượt ghép của tài khoản thử", async () => {
  const room = rankedRoom("true");
  expect((await room.request("/quick-queue", secondSession)).status).toBe(200);
});
