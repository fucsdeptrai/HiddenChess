import { DurableObject } from "cloudflare:workers";
import { z } from "zod";
import {
  botMoveDelayMs,
  chooseMove,
  nearestBotTier,
  trialBotDepth,
} from "@hidden-chess/bot";
import { createGame, parseSquare, projectBoard } from "@hidden-chess/engine";
import { cryptoRandomInt } from "@hidden-chess/engine/crypto-random";
import {
  activeGameLimit,
  clockDeadline,
  createMatch,
  expire,
  matchView,
  ratingMode,
  reduceMatch,
  timePresets,
} from "@hidden-chess/match";
import type { Envelope, Match, TimeControl } from "@hidden-chess/match";
import { activeSession } from "./auth";
import {
  botRating,
  prepareRanked,
  ratingColumns,
  readSeatRatings,
  settle,
} from "./results";
import type { ResultTask, Seat } from "./results";
import { fail, json } from "./types";
import type { Actor, Env } from "./types";

const activeGameLimitMessage = "Chỉ có thể chơi tối đa 20 ván cùng lúc.";

const id = z.string().min(1).max(80);
const modes = z.enum(["friendly", "ranked"]);
const timeFields = { minutes: z.number(), increment: z.number().default(0) };
function validTime({ minutes, increment }: TimeControl) {
  return timePresets.some(
    (preset) => preset.minutes === minutes && preset.increment === increment,
  );
}
export const timeConfig = z
  .strictObject({ ...timeFields, mode: modes.default("friendly") })
  .refine(validTime);
const rev = z.number().int().nonnegative();
const coordinate = z
  .string()
  .length(2)
  .regex(/^[a-h][1-8]$/);
export const roomConfig = z
  .object({ ...timeFields, mode: modes, requestId: id })
  .strict()
  .refine(validTime);
const parsedCommand = z.discriminatedUnion("type", [
  z
    .object({ type: z.literal("move"), from: coordinate, to: coordinate })
    .strict(),
  z
    .object({
      type: z.literal("promote"),
      choice: z.enum(["Q", "R", "B", "N"]),
    })
    .strict(),
  z
    .object({ type: z.literal("offer"), kind: z.enum(["draw", "undo"]) })
    .strict(),
  z
    .object({ type: z.literal("reply"), offerId: id, accept: z.boolean() })
    .strict(),
  z.object({ type: z.literal("withdraw"), offerId: id }).strict(),
  z.object({ type: z.literal("gift") }).strict(),
  z.object({ type: z.literal("resign") }).strict(),
  z.object({ type: z.literal("rematch") }).strict(),
]);
const incoming = z.discriminatedUnion("type", [
  z.object({ v: z.literal(1), type: z.literal("sync") }).strict(),
  z
    .object({
      v: z.literal(1),
      type: z.literal("ready"),
      ready: z.boolean(),
      revision: rev,
    })
    .strict(),
  z
    .object({
      v: z.literal(1),
      type: z.literal("configure"),
      ...timeFields,
      mode: modes,
      revision: rev,
    })
    .strict()
    .refine(validTime),
  z.object({ v: z.literal(1), type: z.literal("leave") }).strict(),
  z
    .object({
      v: z.literal(1),
      type: z.literal("game"),
      gameId: id,
      id,
      expectedRev: rev,
      body: parsedCommand,
    })
    .strict(),
  z
    .object({
      v: z.literal(1),
      type: z.literal("chat"),
      id,
      text: z.string().trim().min(1).max(400),
    })
    .strict(),
]);

const wireCommands = new Set([
  "move",
  "promote",
  "offer",
  "respond",
  "cancelOffer",
  "giveTime",
  "resign",
  "rematch",
]);
const wireNames: Record<string, string> = {
  respond: "reply",
  cancelOffer: "withdraw",
  giveTime: "gift",
};
function normalizePacket(value: unknown): unknown {
  if (
    !value ||
    typeof value !== "object" ||
    !("type" in value) ||
    typeof value.type !== "string" ||
    !wireCommands.has(value.type)
  )
    return value;
  const packet = value as Record<string, unknown>;
  const type = value.type;
  if (
    packet.body !== undefined &&
    (!packet.body ||
      typeof packet.body !== "object" ||
      Array.isArray(packet.body))
  )
    return value;
  const body: Record<string, unknown> = {
    ...(packet.body as Record<string, unknown>),
    type: wireNames[type] ?? type,
  };
  if (type === "offer" && typeof body.kind === "string")
    body.kind = body.kind.toLowerCase();
  return {
    v: packet.v,
    gameId: packet.gameId,
    id: packet.id,
    expectedRev: packet.expectedRev,
    type: "game",
    body,
  };
}

type Lobby = {
  id: string;
  code: string;
  owner: Seat;
  guest: Seat | null;
  ready: string[];
  minutes: number;
  increment?: number;
  mode: z.infer<typeof modes>;
  expires: number;
  revision: number;
  ownerAway?: number;
  closed?: true;
  quickAt?: number;
  noCloseOpponent?: true;
  gameLimit?: true;
};
type Chat = { id: string; side: "w" | "b"; text: string; at: number };
type Room = {
  lobby: Lobby;
  game: Match | null;
  seats: ResultTask["seats"] | null;
  startedAt: number;
  rating?: {
    gameId: string;
    w: { before: number; after: number };
    b: { before: number; after: number };
  };
  outbox: ResultTask[];
  retryAt?: number;
  blockedSettlements?: string[];
  rankedStart?: { match: Match; seats: ResultTask["seats"]; retryAt: number };
  chat: Chat[];
  chatted: Record<"w" | "b", number[]>;
  botRef?: string;
  botAvatar?: string;
};
type QueueEntry = {
  roomId: string;
  ref: string;
  until: number;
  authSession?: string;
  rating?: number;
};
const rankedRatingGap = 100;
const rankedSelfMatch = "Không thể đấu xếp hạng với cùng một tài khoản.";
type Attachment = { actor: Actor; connection: string };
const startPosition = () => createGame(cryptoRandomInt(crypto));
const nextGame = () => ({
  gameId: crypto.randomUUID(),
  position: startPosition(),
});
const member = (lobby: Lobby, ref: string) =>
  lobby.owner.ref === ref || lobby.guest?.ref === ref;
const seat = (actor: Actor): Seat => ({
  ref: actor.ref,
  name: actor.name,
  userId: actor.userId,
  avatarId: actor.avatarId,
});
const chatTtl = 30 * 60 * 1000;

export function roomCall(
  env: Env,
  roomId: string,
  path: string,
  actor: Actor,
  body?: unknown,
  upgrade?: string,
) {
  const headers = new Headers({
    "x-room-actor": encodeURIComponent(JSON.stringify(actor)),
  });
  if (upgrade) headers.set("upgrade", upgrade);
  return env.ROOMS.get(env.ROOMS.idFromName(roomId)).fetch(
    new Request("https://room.internal" + path, {
      method: body === undefined ? "GET" : "POST",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

export class RoomDO extends DurableObject<Env> {
  private read() {
    return this.ctx.storage.get<Room>("room");
  }

  private activeGameActors(seats: ResultTask["seats"]) {
    return JSON.stringify(
      [...new Set([seats.w.ref, seats.b.ref])].filter(
        (ref) => !ref.startsWith("bot:"),
      ),
    );
  }

  private async reserveGame(
    room: Room,
    game: Match,
    seats: ResultTask["seats"],
    now: number,
  ) {
    const actors = this.activeGameActors(seats);
    // One statement checks and reserves both seats, even when different rooms start concurrently.
    const result = await this.env.DB.prepare(
      `WITH actors AS (SELECT value AS ref FROM json_each(?1))
       INSERT INTO active_games (scope, actor_ref, room_id, game_id, deadline_ms)
       SELECT ?7, ref, ?2, ?3, ?4 FROM actors
       WHERE NOT EXISTS (
         SELECT 1 FROM actors AS player WHERE (
           SELECT COUNT(*) FROM active_games
           WHERE scope=?7 AND actor_ref=player.ref AND room_id<>?2 AND deadline_ms>?5
         ) >= ?6
       )
       ON CONFLICT(scope, actor_ref, room_id) DO UPDATE SET
         game_id=excluded.game_id, deadline_ms=excluded.deadline_ms`,
    )
      .bind(
        actors,
        room.lobby.id,
        game.gameId,
        clockDeadline(game.clock) ?? now,
        now,
        activeGameLimit,
        this.env.ACTIVE_GAMES_SCOPE ?? "maskchess",
      )
      .run();
    return result.meta.changes > 0;
  }

  private async write(room: Room) {
    const { lobby, game } = room;
    const deadlines = [
      lobby.closed || game || room.rankedStart ? undefined : lobby.expires,
      lobby.closed || game || room.rankedStart ? undefined : lobby.ownerAway,
      game ? clockDeadline(game.clock) : undefined,
      room.retryAt,
      room.rankedStart?.retryAt,
      room.chat[0] ? room.chat[0].at + chatTtl : undefined,
      !lobby.closed && !game && !room.rankedStart && this.ownerConnected(room)
        ? lobby.quickAt
        : undefined,
      this.botDue(room),
    ].filter((time): time is number => time !== undefined);
    await this.ctx.storage.transaction(async (transaction) => {
      await transaction.put("room", room);
      if (deadlines.length) await transaction.setAlarm(Math.min(...deadlines));
      else await transaction.deleteAlarm();
    });
    if (!game || !room.seats) return;
    if (game.result || lobby.closed) {
      await this.env.DB.prepare(
        "DELETE FROM active_games WHERE scope=? AND room_id=?",
      )
        .bind(this.env.ACTIVE_GAMES_SCOPE ?? "maskchess", lobby.id)
        .run();
      return;
    }
    await this.env.DB.prepare(
      `INSERT INTO active_games (scope, actor_ref, room_id, game_id, deadline_ms)
       SELECT ?5, value, ?2, ?3, ?4 FROM json_each(?1) WHERE true
       ON CONFLICT(scope, actor_ref, room_id) DO UPDATE SET
         game_id=excluded.game_id, deadline_ms=excluded.deadline_ms`,
    )
      .bind(
        this.activeGameActors(room.seats),
        lobby.id,
        game.gameId,
        clockDeadline(game.clock) ?? 0,
        this.env.ACTIVE_GAMES_SCOPE ?? "maskchess",
      )
      .run();
  }

  private chatAvailable(room: Room) {
    return (
      this.env.CHAT_ENABLED !== "false" &&
      !room.lobby.closed &&
      (room.game?.mode === "friendly" || room.game?.mode === "bot") &&
      !room.game.result
    );
  }

  private snapshot(room: Room, actor: Actor) {
    const { lobby, game, seats } = room;
    const side: "w" | "b" | null =
      seats?.w.ref === actor.ref
        ? "w"
        : seats?.b.ref === actor.ref
          ? "b"
          : null;
    const player = (color: "w" | "b") => {
      const seat = seats?.[color];
      const bot = !!seat && seat.ref === room.botRef;
      const settled =
        room.rating?.gameId === game?.gameId ? room.rating?.[color] : undefined;
      return {
        avatarId: bot ? room.botAvatar : seat?.avatarId,
        rating: settled?.after ?? seat?.rating ?? (bot ? botRating : undefined),
      };
    };
    return {
      v: 1,
      type: "snapshot",
      serverNow: Date.now(),
      side,
      lobby: {
        code: lobby.code,
        id: lobby.id,
        owner: lobby.owner.name,
        guest: lobby.guest?.name ?? null,
        ownerReady: lobby.ready.includes(lobby.owner.ref),
        guestReady: !!lobby.guest && lobby.ready.includes(lobby.guest.ref),
        isOwner: lobby.owner.ref === actor.ref,
        minutes: lobby.minutes,
        increment: lobby.increment ?? 0,
        mode: lobby.mode,
        revision: lobby.revision,
        closed: !!lobby.closed,
        quick: lobby.quickAt !== undefined,
        noCloseOpponent: lobby.noCloseOpponent,
        gameLimit: lobby.gameLimit,
        bot: !!room.botRef,
        botAvatar: room.botAvatar,
        rankedAvailable:
          this.env.RANKED_ENABLED === "true" &&
          !!lobby.owner.userId &&
          !!lobby.guest?.userId,
      },
      game: game ? matchView(game, side) : null,
      playerProfiles: seats ? { w: player("w"), b: player("b") } : undefined,
      chat: this.chatAvailable(room) ? room.chat : [],
      chatEnabled: this.chatAvailable(room),
      rating: room.rating?.gameId === game?.gameId ? room.rating : undefined,
      ratingBlocked: !!game && !!room.blockedSettlements?.includes(game.gameId),
      ratingPending: room.outbox.some(
        (entry) =>
          entry.match.gameId === game?.gameId && game.mode === "ranked",
      ),
    };
  }

  private send(socket: WebSocket, payload: unknown) {
    if (socket.readyState === WebSocket.READY_STATE_OPEN)
      socket.send(JSON.stringify(payload));
  }

  private broadcast(room: Room, acknowledged?: WebSocket) {
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === acknowledged) continue;
      const attachment = socket.deserializeAttachment() as Attachment;
      if (attachment.actor.expires <= Date.now())
        socket.close(4003, "session-expired");
      else if (member(room.lobby, attachment.actor.ref))
        this.send(socket, this.snapshot(room, attachment.actor));
      else socket.close(4003, "seat-left");
    }
  }

  private ownerConnected(room: Room) {
    return this.ctx
      .getWebSockets(room.lobby.owner.ref)
      .some((socket) => socket.readyState === WebSocket.READY_STATE_OPEN);
  }

  private async beginGame(room: Room, opponent: Seat, now: number) {
    const { lobby } = room;
    delete lobby.gameLimit;
    const seats =
      cryptoRandomInt(crypto)(2) === 0
        ? { w: lobby.owner, b: opponent }
        : { w: opponent, b: lobby.owner };
    const origin = nextGame();
    const match = createMatch(
      {
        gameId: origin.gameId,
        initialMs: lobby.minutes * 60000,
        incrementMs: (lobby.increment ?? 0) * 1000,
        mode:
          lobby.mode === "ranked" ? "ranked" : room.botRef ? "bot" : "friendly",
        botOpponent: !!room.botRef,
        players: { w: seats.w.name, b: seats.b.name },
      },
      origin.position,
      now,
    );
    const rated =
      match.mode === "ranked" ? seats : await this.ratedSeats(seats, match);
    if (
      match.mode !== "ranked" &&
      !(await this.reserveGame(room, match, seats, now))
    )
      return false;
    lobby.guest = opponent;
    lobby.ready = [lobby.owner.ref, opponent.ref];
    lobby.revision++;
    if (match.mode === "ranked") {
      await this.beginRanked(room, match, seats, now);
      return true;
    }
    room.seats = rated;
    room.game = match;
    room.startedAt = now;
    return true;
  }

  private botSide(room: Room) {
    if (!room.botRef || !room.seats) return undefined;
    return room.seats.w.ref === room.botRef ? "w" : "b";
  }

  private botDue(room: Room) {
    const { game } = room;
    const side = this.botSide(room);
    if (!side || !game || game.result || room.lobby.closed) return undefined;
    if (game.offer && game.offer.by !== side) return game.clock.anchorMs + 300;
    if (game.clock.active === side)
      return (
        game.clock.anchorMs + (game.game.pendingPromotion ? 0 : botMoveDelayMs)
      );
    return undefined;
  }

  private async quickQueue(actor: Actor, duration: z.infer<typeof timeConfig>) {
    const stored = await this.ctx.storage.get<QueueEntry | QueueEntry[]>(
      "waiting",
    );
    let waitingRooms = (
      Array.isArray(stored) ? stored : stored ? [stored] : []
    ).filter(({ until }) => until > Date.now());
    const ownRoom = waitingRooms.find(({ ref }) => ref === actor.ref);
    const rating =
      duration.mode === "ranked" && !ownRoom
        ? await this.profileRating(seat(actor), duration.minutes)
        : undefined;
    for (const waiting of ownRoom
      ? [ownRoom]
      : waitingRooms
          .filter(
            (entry) =>
              rating === undefined ||
              Math.abs(rating - (entry.rating ?? botRating)) <= rankedRatingGap,
          )
          .sort((a, b) =>
            rating === undefined
              ? 0
              : Math.abs(rating - (a.rating ?? botRating)) -
                Math.abs(rating - (b.rating ?? botRating)),
          )) {
      const isOwner = waiting.ref === actor.ref;
      if (
        duration.mode === "ranked" &&
        this.env.LOCAL_TEST_AUTH !== "true" &&
        isOwner &&
        waiting.authSession &&
        waiting.authSession !== actor.authSession
      )
        return fail(rankedSelfMatch, 409);
      const matched = await roomCall(
        this.env,
        waiting.roomId,
        isOwner ? "/view" : "/quick-pair",
        actor,
        isOwner ? undefined : {},
      );
      if (matched.ok) {
        if (!isOwner)
          await this.ctx.storage.put(
            "waiting",
            waitingRooms.filter((entry) => entry !== waiting),
          );
        return matched;
      }
      if (matched.status === 412) continue;
      if (matched.status !== 409 && matched.status !== 410) return matched;
      waitingRooms = waitingRooms.filter((entry) => entry !== waiting);
    }
    const queuedRating =
      rating ??
      (duration.mode === "ranked"
        ? await this.profileRating(seat(actor), duration.minutes)
        : undefined);
    const roomId = crypto.randomUUID();
    const until = Date.now() + 5000;
    // Keep quick rooms in the directory for membership and logout, without an invite code.
    await this.env.DB.prepare("INSERT INTO rooms VALUES (?,?,?,?,?,?)")
      .bind(roomId, roomId, actor.ref, "quick", until + 60000, roomId)
      .run();
    const created = await roomCall(this.env, roomId, "/init", actor, {
      id: roomId,
      code: "",
      ...duration,
      quickAt: until,
      expires: until + 60000,
    });
    if (created.ok)
      await this.ctx.storage.put<QueueEntry[]>("waiting", [
        ...waitingRooms,
        {
          roomId,
          ref: actor.ref,
          until,
          authSession: actor.authSession,
          rating: queuedRating,
        },
      ]);
    return created;
  }

  private async tick(room: Room, now: number) {
    let changed = false;
    if (room.rankedStart && room.rankedStart.retryAt <= now) {
      await this.completeRankedStart(room, now);
      changed = true;
    }
    if (
      !room.lobby.closed &&
      !room.game &&
      !room.rankedStart &&
      Math.min(room.lobby.expires, room.lobby.ownerAway ?? Infinity) <= now
    ) {
      room.lobby.closed = true;
      room.lobby.revision++;
      changed = true;
    }
    const chat = room.chat.filter((message) => message.at + chatTtl > now);
    if (chat.length !== room.chat.length) {
      room.chat = chat;
      changed = true;
    }
    if (room.game) {
      const timed = expire(room.game, now);
      if (timed !== room.game) {
        this.changeGame(room, timed, now);
        changed = true;
      }
    }
    const quickAt = room.lobby.quickAt;
    if (
      !room.game &&
      !room.lobby.closed &&
      !room.rankedStart &&
      quickAt !== undefined &&
      quickAt <= now &&
      this.ownerConnected(room)
    ) {
      const { rating: column } = ratingColumns[ratingMode(room.lobby.minutes)];
      const ranked = room.lobby.mode === "ranked";
      const rating = ranked
        ? await this.profileRating(room.lobby.owner, room.lobby.minutes)
        : undefined;
      const choice =
        rating === undefined
          ? this.env.DB.prepare(
              `SELECT bot.id, COALESCE(p.display_name, 'Virtual Player ' || bot.id) AS display_name, p.avatar_id, p.${column} AS rating
         FROM bot_profiles bot
         LEFT JOIN profiles p ON p.user_id = printf('virtual:%03d', bot.id)
         WHERE bot.id=?`,
            ).bind(1 + cryptoRandomInt(crypto)(100))
          : this.env.DB.prepare(
              `SELECT CAST(substr(user_id, 9) AS INTEGER) AS id, display_name, avatar_id, ${column} AS rating
         FROM profiles
         WHERE user_id BETWEEN 'virtual:001' AND 'virtual:200'
           AND ${column} BETWEEN ? AND ?
         ORDER BY random() LIMIT 1`,
            ).bind(rating - rankedRatingGap, rating + rankedRatingGap);
      const bot = await choice.first<{
        id: number;
        display_name: string;
        avatar_id: string | null;
        rating: number | null;
      }>();
      if (!bot && ranked) {
        room.lobby.noCloseOpponent = true;
        room.lobby.closed = true;
        room.lobby.revision++;
        await this.write(room);
        this.broadcast(room);
        return true;
      }
      if (!bot) throw new Error("BOT_PROFILE_MISSING");
      room.botRef = `bot:${bot.id}`;
      room.botAvatar = bot.avatar_id ?? undefined;
      const started = await this.beginGame(
        room,
        {
          ref: room.botRef,
          name: bot.display_name,
          rating: bot.rating ?? botRating,
        },
        now,
      );
      if (!started) {
        delete room.botRef;
        delete room.botAvatar;
        room.lobby.closed = true;
        room.lobby.gameLimit = true;
        room.lobby.revision++;
      }
      changed = true;
    }
    const botAt = this.botDue(room);
    const side = this.botSide(room);
    const game = room.game;
    if (botAt !== undefined && botAt <= now && side && game) {
      const tier = nearestBotTier(room.seats?.[side].rating ?? botRating);
      const timeDepth = trialBotDepth[ratingMode(game.initialMs / 60000)];
      const depth = tier.depth < timeDepth ? tier.depth : timeDepth;
      const budget =
        this.env.LOCAL_TEST_AUTH === "true"
          ? depth === 4
            ? 1700
            : depth === 3
              ? 650
              : 75
          : 75;
      const command: Envelope["command"] | null =
        game.offer && game.offer.by !== side
          ? { type: "reply", offerId: game.offer.id, accept: false }
          : chooseMove(
              matchView(game, side),
              {
                level: 2,
                depth,
                search: "iterative",
                technique: "quiescence",
                hiddenRoleWeight: 0.1,
                samples: tier.samples,
                deadline: Math.min(
                  Date.now() + budget,
                  clockDeadline(game.clock) ?? Infinity,
                ),
                now: Date.now,
                maxSteps: tier.maxSteps,
              },
              cryptoRandomInt(crypto),
            );
      if (command) {
        const reply = reduceMatch(
          game,
          side,
          {
            gameId: game.gameId,
            revision: game.revision,
            id: `bot:${game.revision}`,
            command,
          },
          now,
        );
        this.changeGame(room, reply.match, now);
        changed ||= reply.match !== game;
      }
    }
    if (changed) {
      await this.write(room);
      this.broadcast(room);
    }
    return changed;
  }

  private async ratedSeats(seats: ResultTask["seats"], match: Match) {
    const ratings = await readSeatRatings(
      this.env.DB,
      seats,
      ratingMode(match.initialMs / 60000),
    );
    return {
      w: { ...seats.w, rating: ratings.w },
      b: { ...seats.b, rating: ratings.b },
    };
  }

  private async profileRating(player: Seat, minutes: number) {
    const { rating } = ratingColumns[ratingMode(minutes)];
    return (
      (await this.env.DB.prepare(
        `SELECT ${rating} AS elo FROM profiles WHERE user_id=?`,
      )
        .bind(player.userId ?? null)
        .first<number>("elo")) ?? botRating
    );
  }

  private async completeRankedStart(room: Room, now: number) {
    const pending = room.rankedStart;
    if (!pending) return false;
    let reserved: boolean;
    try {
      reserved = await prepareRanked(
        this.env,
        pending.match.gameId,
        pending.seats,
        now,
      );
      if (reserved) {
        pending.seats = await this.ratedSeats(pending.seats, pending.match);
        if (
          room.lobby.quickAt !== undefined &&
          !room.game &&
          Math.abs(
            (pending.seats.w.rating ?? botRating) -
              (pending.seats.b.rating ?? botRating),
          ) > rankedRatingGap
        ) {
          await this.env.DB.prepare("DELETE FROM ranked_locks WHERE game_id=?")
            .bind(pending.match.gameId)
            .run();
          room.lobby.noCloseOpponent = true;
          reserved = false;
        }
      }
      if (
        reserved &&
        !(await this.reserveGame(
          room,
          {
            ...pending.match,
            clock: { ...pending.match.clock, anchorMs: now },
          },
          pending.seats,
          now,
        ))
      ) {
        await this.env.DB.prepare("DELETE FROM ranked_locks WHERE game_id=?")
          .bind(pending.match.gameId)
          .run();
        room.lobby.gameLimit = true;
        reserved = false;
      }
    } catch {
      pending.retryAt = now + 5000;
      await this.write(room);
      return false;
    }
    delete room.rankedStart;
    if (reserved) {
      const match = {
        ...pending.match,
        clock: { ...pending.match.clock, anchorMs: now },
      };
      this.changeGame(room, match, now);
      room.seats = pending.seats;
      room.startedAt = now;
    } else if (!room.game) {
      room.lobby.ready = [];
      if (room.lobby.quickAt !== undefined) room.lobby.closed = true;
      else room.lobby.guest = null;
    }
    await this.write(room);
    return reserved;
  }

  private async beginRanked(
    room: Room,
    match: Match,
    seats: ResultTask["seats"],
    now: number,
  ) {
    delete room.lobby.gameLimit;
    room.rankedStart = { match, seats, retryAt: now };
    await this.write(room);
    return this.completeRankedStart(room, now);
  }

  private changeGame(room: Room, game: Match, now: number) {
    if (game.result && !room.game?.result && room.seats) {
      room.outbox.push({
        roomId: room.lobby.id,
        startedAt: room.startedAt,
        endedAt: now,
        match: game,
        seats: room.seats,
      });
      room.retryAt = now;
    }
    if (room.game && game.gameId !== room.game.gameId && room.seats) {
      room.seats = { w: room.seats.b, b: room.seats.w };
      room.startedAt = now;
      room.chat = [];
      room.chatted = { w: [], b: [] };
    }
    room.game = game;
  }

  async fetch(request: Request) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const url = new URL(request.url);
      const actor = JSON.parse(
        decodeURIComponent(request.headers.get("x-room-actor") ?? "null"),
      ) as Actor | null;
      if (!actor) return fail("Cần phiên hợp lệ.", 401);
      if (url.pathname === "/quick-queue") {
        const duration = timeConfig.safeParse(await request.json());
        return duration.success
          ? this.quickQueue(actor, duration.data)
          : fail("Thời gian không hợp lệ.");
      }
      let room = await this.read();
      const now = Date.now();
      if (url.pathname === "/init") {
        if (room)
          return room.lobby.owner.ref === actor.ref
            ? json(this.snapshot(room, actor))
            : fail("Phòng đã tồn tại.", 409);
        const data =
          await request.json<
            Pick<
              Lobby,
              | "id"
              | "code"
              | "minutes"
              | "increment"
              | "mode"
              | "expires"
              | "quickAt"
            >
          >();
        room = {
          lobby: {
            ...data,
            owner: seat(actor),
            guest: null,
            ready: [],
            revision: 0,
          },
          game: null,
          seats: null,
          startedAt: 0,
          outbox: [],
          chat: [],
          chatted: { w: [], b: [] },
        };
        await this.write(room);
        return json(this.snapshot(room, actor));
      }
      if (!room) return fail("Không tìm thấy phòng.", 404);
      if (url.pathname === "/revoke") {
        for (const socket of this.ctx.getWebSockets(actor.ref)) {
          const previous = (socket.deserializeAttachment() as Attachment).actor;
          if (
            (actor.guestHash && actor.guestHash === previous.guestHash) ||
            (actor.authSession && actor.authSession === previous.authSession)
          ) {
            socket.close(4003, "session-expired");
          }
        }
        return json({ ok: true });
      }
      if (url.pathname === "/quick-cancel") {
        const { lobby } = room;
        if (lobby.quickAt === undefined || lobby.owner.ref !== actor.ref)
          return fail("Bạn chưa có quyền hủy.", 403);
        if (room.game || room.rankedStart) return fail("Ván đã bắt đầu.", 409);
        if (!lobby.closed) {
          lobby.closed = true;
          lobby.revision++;
          await this.write(room);
          this.broadcast(room);
        }
        return json({ ok: true });
      }
      await this.tick(room, now);
      if (url.pathname === "/active") {
        if (!member(room.lobby, actor.ref))
          return fail("Bạn chưa có ghế ở bàn này.", 403);
        const game = room.game;
        if (!game || game.result || room.lobby.closed)
          return json({ active: false });
        const last = game.game.pendingPromotion ?? game.game.history.at(-1);
        return json({
          active: true,
          preview: {
            board: projectBoard(game.game.board),
            mode: game.mode,
            opponent: game.players[room.seats?.b.ref === actor.ref ? "w" : "b"],
            startedAt: room.startedAt,
            side: room.seats?.b.ref === actor.ref ? "b" : "w",
            last: last && { from: last.from, to: last.to },
          },
        });
      }
      if (room.lobby.closed)
        return fail("Bàn đã đóng hoặc mã đã hết hạn.", 410);
      if (url.pathname === "/quick-pair") {
        const { lobby } = room;
        if (
          lobby.mode === "ranked" &&
          this.env.LOCAL_TEST_AUTH !== "true" &&
          actor.userId &&
          actor.userId === lobby.owner.userId
        )
          return fail(rankedSelfMatch, 403);
        if (lobby.quickAt !== undefined && lobby.guest?.ref === actor.ref)
          return json(this.snapshot(room, actor));
        if (
          room.rankedStart ||
          lobby.quickAt === undefined ||
          lobby.quickAt <= now ||
          lobby.ownerAway ||
          room.game ||
          member(lobby, actor.ref)
        )
          return fail("Không còn đối thủ chờ.", 409);
        if (lobby.mode === "ranked") {
          const ratings = await readSeatRatings(
            this.env.DB,
            { w: lobby.owner, b: seat(actor) },
            ratingMode(lobby.minutes),
          );
          if (
            Math.abs((ratings.w ?? botRating) - (ratings.b ?? botRating)) >
            rankedRatingGap
          )
            return fail("Không có đối thủ trong phạm vi 100 Elo.", 412);
        }
        if (!(await this.beginGame(room, seat(actor), now)))
          return fail(activeGameLimitMessage, 429);
        await this.write(room);
        this.broadcast(room);
        return json(this.snapshot(room, actor));
      }
      if (url.pathname === "/join") {
        if (
          room.lobby.mode === "ranked" &&
          this.env.LOCAL_TEST_AUTH !== "true" &&
          actor.userId &&
          actor.userId === room.lobby.owner.userId
        )
          return fail(rankedSelfMatch, 403);
        if (!member(room.lobby, actor.ref)) {
          if (room.lobby.guest || room.game)
            return fail("Bàn đã đủ hai người.", 409);
          if (
            room.lobby.mode === "ranked" &&
            (this.env.RANKED_ENABLED !== "true" ||
              !room.lobby.owner.userId ||
              !actor.userId)
          )
            return fail("Xếp hạng cần hai tài khoản.", 403);
          if (!(await this.beginGame(room, seat(actor), now)))
            return fail(activeGameLimitMessage, 429);
          await this.write(room);
          this.broadcast(room);
          if (!room.game && !room.rankedStart)
            return room.lobby.gameLimit
              ? fail(activeGameLimitMessage, 429)
              : fail("Chưa thể vào ván xếp hạng.", 409);
        }
        return json(this.snapshot(room, actor));
      }
      if (!member(room.lobby, actor.ref))
        return fail("Bạn chưa có ghế ở bàn này.", 403);
      if (request.headers.get("upgrade") !== "websocket")
        return json(this.snapshot(room, actor));
      const sockets = new WebSocketPair();
      const [client, server] = Object.values(sockets);
      for (const old of this.ctx.getWebSockets(actor.ref)) {
        this.send(old, { v: 1, type: "superseded" });
        old.close(4002, "superseded");
      }
      const attachment: Attachment = { actor, connection: crypto.randomUUID() };
      this.ctx.acceptWebSocket(server, [actor.ref]);
      server.serializeAttachment(attachment);
      if (
        actor.ref === room.lobby.owner.ref &&
        (room.lobby.ownerAway ||
          (!room.game && room.lobby.quickAt !== undefined))
      ) {
        delete room.lobby.ownerAway;
        await this.tick(room, now);
        await this.write(room);
      }
      this.send(server, this.snapshot(room, actor));
      return new Response(null, { status: 101, webSocket: client });
    });
  }

  async webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const { actor } = socket.deserializeAttachment() as Attachment;
      if (socket.readyState !== WebSocket.READY_STATE_OPEN) return;
      const reject = (error: string, room?: Room) =>
        this.send(socket, {
          v: 1,
          type: "rejected",
          error,
          snapshot: room ? this.snapshot(room, actor) : undefined,
        });
      if (typeof raw !== "string" || raw.length > 4096)
        return reject("Lệnh quá dài hoặc sai định dạng.");
      let body: unknown;
      try {
        body = JSON.parse(raw);
      } catch {
        return reject("Lệnh không hợp lệ.");
      }
      const parsed = incoming.safeParse(normalizePacket(body));
      if (!parsed.success) return reject("Lệnh không hợp lệ.");
      const message = parsed.data;
      const [room, active] = await Promise.all([
        this.read(),
        activeSession(this.env, actor),
      ]);
      if (!room || !member(room.lobby, actor.ref) || !active) {
        socket.close(4003, "session-expired");
        return;
      }
      const now = Date.now();
      await this.tick(room, now);
      const lobby = room.lobby;
      if (lobby.closed) return reject("Bàn đã đóng.", room);
      if (room.rankedStart && message.type !== "sync")
        return reject("Đang xác nhận xếp hạng.", room);
      if (message.type === "sync")
        return this.send(socket, this.snapshot(room, actor));
      if (message.type === "leave") {
        if (room.game && !room.game.result && room.seats) {
          const side = room.seats.w.ref === actor.ref ? "w" : "b";
          const { match } = reduceMatch(
            room.game,
            side,
            {
              id: crypto.randomUUID(),
              gameId: room.game.gameId,
              revision: room.game.revision,
              command: { type: "resign" },
            },
            now,
          );
          this.changeGame(room, match, now);
        }
        if (lobby.owner.ref === actor.ref || room.game) lobby.closed = true;
        else lobby.guest = null;
        lobby.ready = [];
        lobby.revision++;
      } else if (message.type === "ready" || message.type === "configure") {
        if (lobby.quickAt !== undefined)
          return reject("Không đổi thiết lập khi ghép trận nhanh.", room);
        if (room.game || lobby.revision !== message.revision)
          return reject("Bàn đã thay đổi. Hãy thử lại.", room);
        if (message.type === "configure") {
          if (lobby.owner.ref !== actor.ref)
            return reject("Chỉ chủ bàn được đổi thiết lập.", room);
          if (
            message.mode === "ranked" &&
            (this.env.RANKED_ENABLED !== "true" ||
              !lobby.owner.userId ||
              !lobby.guest?.userId)
          )
            return reject("Xếp hạng cần hai tài khoản.", room);
          lobby.minutes = message.minutes;
          lobby.increment = message.increment;
          lobby.mode = message.mode;
          lobby.ready = [];
        } else {
          lobby.ready = lobby.ready.filter((ref) => ref !== actor.ref);
          if (message.ready) lobby.ready.push(actor.ref);
          if (lobby.guest && lobby.ready.length === 2) {
            if (!(await this.beginGame(room, lobby.guest, now)))
              return reject(activeGameLimitMessage, room);
          }
        }
        lobby.revision++;
      } else {
        const side: "w" | "b" | null =
          room.seats?.w.ref === actor.ref
            ? "w"
            : room.seats?.b.ref === actor.ref
              ? "b"
              : null;
        if (!side || !room.game) return reject("Ván chưa bắt đầu.", room);
        if (message.type === "chat") {
          if (!this.chatAvailable(room)) return reject("Chat đang tắt.", room);
          if (Array.from(message.text).length > 200)
            return reject("Tin nhắn tối đa 200 ký tự.", room);
          if (
            room.chat.some(
              (entry) => entry.side === side && entry.id === message.id,
            )
          )
            return;
          const recent = room.chatted[side].filter((at) => now - at < 10000);
          if (recent.length >= 5) return reject("Bạn gửi tin quá nhanh.", room);
          room.chatted[side] = [...recent, now];
          room.chat = [
            ...room.chat,
            { id: message.id, side, text: message.text, at: now },
          ].slice(-50);
        } else {
          const command = message.body;
          const converted: Envelope["command"] =
            command.type === "move"
              ? {
                  type: "move",
                  move: {
                    from: parseSquare(command.from)!,
                    to: parseSquare(command.to)!,
                  },
                }
              : command;
          const origin =
            converted.type === "rematch" &&
            (room.botRef || room.game.rematch.length)
              ? nextGame()
              : undefined;
          const reply = reduceMatch(
            room.game,
            side,
            {
              gameId: message.gameId,
              id: message.id,
              revision: message.expectedRev,
              command: converted,
            },
            now,
            origin ? () => origin : undefined,
          );
          if (reply.error) return reject(reply.error, room);
          if (reply.duplicate)
            return this.send(socket, {
              v: 1,
              type: "ack",
              id: message.id,
              snapshot: this.snapshot(room, actor),
            });
          if (
            origin &&
            reply.match.gameId === origin.gameId &&
            reply.match.mode === "ranked" &&
            room.seats
          ) {
            if (room.outbox.length)
              return reject("Đang chờ chốt xếp hạng.", room);
            const started = await this.beginRanked(
              room,
              reply.match,
              { w: room.seats.b, b: room.seats.w },
              now,
            );
            if (!started) return reject("Chưa thể tái đấu xếp hạng.", room);
          } else {
            if (
              origin &&
              reply.match.gameId === origin.gameId &&
              room.seats &&
              !(await this.reserveGame(room, reply.match, room.seats, now))
            )
              return reject(activeGameLimitMessage, room);
            this.changeGame(room, reply.match, now);
          }
          await this.write(room);
          this.send(socket, {
            v: 1,
            type: "ack",
            id: message.id,
            snapshot: this.snapshot(room, actor),
          });
          this.broadcast(room, socket);
          return;
        }
      }
      await this.write(room);
      this.broadcast(room);
    });
  }

  async webSocketClose(socket: WebSocket) {
    await this.ctx.blockConcurrencyWhile(async () => {
      const room = await this.read();
      const attachment = socket.deserializeAttachment() as Attachment | null;
      if (
        !room ||
        room.game ||
        room.lobby.closed ||
        room.lobby.owner.ref !== attachment?.actor.ref
      )
        return;
      if (
        this.ctx
          .getWebSockets(attachment.actor.ref)
          .some(
            (other) =>
              other !== socket &&
              other.readyState === WebSocket.READY_STATE_OPEN,
          )
      )
        return;
      room.lobby.ownerAway = Date.now() + 60000;
      await this.write(room);
    });
  }

  async alarm() {
    await this.ctx.blockConcurrencyWhile(async () => {
      const room = await this.read();
      if (!room) return;
      const now = Date.now();
      const changed = await this.tick(room, now);
      if (room.retryAt !== undefined && room.retryAt <= now) {
        const remaining: ResultTask[] = [];
        let retry = false;
        for (const task of room.outbox) {
          const gameId = task.match.gameId;
          if (room.blockedSettlements?.includes(gameId)) {
            remaining.push(task);
            continue;
          }
          try {
            await settle(this.env, task);
            if (task.match.mode !== "ranked" || gameId !== room.game?.gameId)
              continue;
            const rows = await this.env.DB.prepare(
              "SELECT user_id,before_rating AS before,after_rating AS after FROM rating_events WHERE game_id=?",
            )
              .bind(gameId)
              .all<{ user_id: string; before: number; after: number }>();
            const fixed = (seat: Seat) => {
              const rating = seat.rating ?? botRating;
              return { before: rating, after: rating };
            };
            const w = task.seats.w.ref.startsWith("bot:")
              ? fixed(task.seats.w)
              : rows.results.find((row) => row.user_id === task.seats.w.userId);
            const b = task.seats.b.ref.startsWith("bot:")
              ? fixed(task.seats.b)
              : rows.results.find((row) => row.user_id === task.seats.b.userId);
            if (w && b) {
              if (room.seats) {
                room.seats.w.rating = w.after;
                room.seats.b.rating = b.after;
              }
              room.rating = {
                gameId,
                w: { before: w.before, after: w.after },
                b: { before: b.before, after: b.after },
              };
            }
          } catch (error) {
            remaining.push(task);
            if (
              error instanceof Error &&
              error.message === "RESULT_DIGEST_MISMATCH"
            ) {
              room.blockedSettlements = [
                ...(room.blockedSettlements ?? []),
                gameId,
              ];
              console.error(
                JSON.stringify({ code: "RESULT_DIGEST_MISMATCH", gameId }),
              );
            } else {
              retry = true;
            }
          }
        }
        room.outbox = remaining;
        if (retry) room.retryAt = now + 30000;
        else delete room.retryAt;
        await this.write(room);
        this.broadcast(room);
      } else if (!changed) {
        await this.write(room);
      }
    });
  }
}
