import worker from "../../apps/api/src/index";
import { RoomDO } from "../../apps/api/src/room";
import { actorFor } from "../../apps/api/src/auth";
import { createMatch } from "../../packages/match/src/index";
import type { Match } from "../../packages/match/src/index";
import { createGame } from "../../packages/engine/src/index";
import { positionFixture } from "../../packages/engine/src/fixtures";
import type { Env } from "../../apps/api/src/types";

export class TestRoomDO extends RoomDO {
  async fetch(request: Request) {
    const path = new URL(request.url).pathname;
    if (!path.startsWith("/__fixture/")) return super.fetch(request);
    return this.ctx.blockConcurrencyWhile(async () => {
      const room = await this.ctx.storage.get<{
        game: Match | null;
        lobby: { expires: number };
      }>("room");
      if (!room) return new Response(null, { status: 404 });
      if (path === "/__fixture/expire-invite") {
        room.lobby.expires = Date.now() - 1;
      } else if (room.game && path === "/__fixture/promotion") {
        room.game = createMatch(
          room.game,
          positionFixture({
            e1: { color: "w", role: "K", actual: "K", revealed: true },
            e8: { color: "b", role: "K", actual: "K", revealed: true },
            a1: { color: "w", role: "R", actual: "P", revealed: false },
          }),
          Date.now(),
        );
      } else if (room.game && path === "/__fixture/captures") {
        room.game = createMatch(
          room.game,
          createGame((max) => max - 1),
          Date.now(),
        );
      } else if (room.game && path === "/__fixture/expire-clock") {
        room.game.clock.anchorMs -=
          room.game.clock.remaining[room.game.clock.active ?? "w"] + 1;
        await this.ctx.storage.setAlarm(Date.now());
      } else return new Response(null, { status: 400 });
      await this.ctx.storage.put("room", room);
      return new Response(null, { status: 204 });
    });
  }
}

export default {
  async fetch(request: Parameters<typeof worker.fetch>[0], env: Env) {
    const url = new URL(request.url);
    if (
      request.method === "POST" &&
      url.hostname === "127.0.0.1" &&
      url.port === "8788"
    ) {
      const match = url.pathname.match(
        /^\/__fixture\/rooms\/([a-f0-9-]{36})\/(promotion|captures|expire-clock|expire-invite)$/,
      );
      if (match)
        return env.ROOMS.get(env.ROOMS.idFromName(match[1])).fetch(
          `https://room.internal/__fixture/${match[2]}`,
        );
      if (url.pathname === "/__fixture/active-games") {
        const actor = await actorFor(env, request);
        if (!actor) return new Response(null, { status: 401 });
        await env.DB.batch(
          Array.from({ length: 19 }, (_, index) =>
            env.DB.prepare("INSERT INTO active_games VALUES (?,?,?,?,?)").bind(
              env.ACTIVE_GAMES_SCOPE ?? "maskchess",
              actor.ref,
              `fixture-room-${index}`,
              `fixture-game-${index}`,
              Date.now() + 60000,
            ),
          ),
        );
        return new Response(null, { status: 204 });
      }
      if (url.pathname === "/__fixture/skin") {
        const actor = await actorFor(env, request);
        if (!actor?.userId) return new Response(null, { status: 401 });
        await env.DB.prepare(
          "INSERT OR IGNORE INTO unlocks VALUES(?,'B',?,'fixture')",
        )
          .bind(actor.userId, Date.now())
          .run();
        return new Response(null, { status: 204 });
      }
      if (url.pathname === "/__fixture/bullet-rating") {
        const actor = await actorFor(env, request);
        const { rating } = (await request.json()) as { rating: number };
        if (!actor?.userId?.startsWith("test:") || !Number.isInteger(rating))
          return new Response(null, { status: 400 });
        await env.DB.prepare(
          "UPDATE profiles SET bullet_rating=? WHERE user_id=?",
        )
          .bind(rating, actor.userId)
          .run();
        return new Response(null, { status: 204 });
      }
    }
    return worker.fetch(request, env);
  },
} satisfies ExportedHandler<Env>;
