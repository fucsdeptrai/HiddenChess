import {
  applyMove,
  captureView,
  gameView,
  opposite,
  promote,
  startGame,
} from "@hidden-chess/engine/game";
import type { Game, GameCommand, GameResult } from "@hidden-chess/engine/game";
import { projectBoard } from "@hidden-chess/engine";
import type { Color, Position } from "@hidden-chess/engine";

export type TimeControl = { minutes: number; increment: number };
export const ratingModes = ["bullet", "blitz", "rapid"] as const;
export type RatingMode = (typeof ratingModes)[number];
export const ratingMode = (minutes: number): RatingMode =>
  minutes < 3 ? "bullet" : minutes < 10 ? "blitz" : "rapid";

export const timePresets: readonly TimeControl[] = [
  { minutes: 1, increment: 0 },
  { minutes: 1, increment: 2 },
  { minutes: 2, increment: 1 },
  { minutes: 3, increment: 0 },
  { minutes: 3, increment: 2 },
  { minutes: 5, increment: 0 },
  { minutes: 10, increment: 0 },
  { minutes: 10, increment: 15 },
  { minutes: 30, increment: 0 },
];

export const activeGameLimit = 20;

export type Mode = "local" | "bot" | "friendly" | "ranked";
export type Offer = {
  id: string;
  by: Color;
  ply: number;
  kind: "draw" | "undo";
};
export type Clock = {
  remaining: Record<Color, number>;
  active: Color | null;
  anchorMs: number;
  opening?: Partial<Record<Color, true>>;
};
type Result =
  | GameResult
  | {
      winner: Color | null;
      reason: "timeout" | "resign" | "agreement" | "opening-timeout";
    };
type Command =
  | GameCommand
  | { type: "offer"; kind: Offer["kind"] }
  | { type: "reply"; offerId: string; accept: boolean }
  | { type: "withdraw"; offerId: string }
  | { type: "gift" }
  | { type: "resign" }
  | { type: "rematch" };
export type Envelope = {
  id: string;
  gameId: string;
  revision: number;
  command: Command;
};
type UndoFrame = Pick<Match, "game" | "lastMover">;
export type Match = {
  gameId: string;
  revision: number;
  mode: Mode;
  botOpponent?: boolean;
  players: Record<Color, string>;
  initialMs: number;
  incrementMs: number;
  clock: Clock;
  startedAtMs?: number;
  durationMs?: number;
  game: Game;
  initial?: Position;
  result: Result | null;
  offer: Offer | null;
  undo: UndoFrame | null;
  lastMover: Color | null;
  drawAfter: Partial<Record<Color, number>>;
  lastGift: Partial<Record<Color, number>>;
  rematch: readonly Color[];
  processed: readonly { actor: Color; id: string; payload: string }[];
  journal: readonly { kind: "undo"; ply: number }[];
};

export function createMatch(
  config: Pick<Match, "gameId" | "mode" | "players" | "initialMs"> & {
    incrementMs?: number;
    botOpponent?: boolean;
  },
  position: Position,
  now: number,
): Match {
  const game = startGame(position);
  return {
    ...config,
    incrementMs: config.incrementMs ?? 0,
    revision: 0,
    startedAtMs: now,
    durationMs: game.result ? 0 : undefined,
    clock: {
      remaining: { w: config.initialMs, b: config.initialMs },
      active: game.result ? null : game.sideToMove,
      anchorMs: now,
      opening: { w: true, b: true },
    },
    game,
    initial: position,
    result: game.result,
    offer: null,
    undo: null,
    lastMover: null,
    drawAfter: {},
    lastGift: {},
    rematch: [],
    processed: [],
    journal: [],
  };
}

const openingMs = 10_000;

export function openingDeadline(clock: Clock): number | undefined {
  if (clock.active && clock.opening?.[clock.active])
    return clock.anchorMs + openingMs;
}

export function clockDeadline(clock: Clock): number | undefined {
  if (!clock.active) return undefined;
  return (
    openingDeadline(clock) ?? clock.anchorMs + clock.remaining[clock.active]
  );
}

export function clockAt(clock: Clock, now: number): Clock {
  if (
    !clock.active ||
    openingDeadline(clock) !== undefined ||
    now <= clock.anchorMs
  )
    return clock;
  return {
    ...clock,
    remaining: {
      ...clock.remaining,
      [clock.active]: Math.max(
        0,
        clock.remaining[clock.active] - (now - clock.anchorMs),
      ),
    },
    anchorMs: now,
  };
}

function finish(match: Match, result: Result, endedAtMs: number): Match {
  return {
    ...match,
    result,
    durationMs:
      match.startedAtMs === undefined
        ? undefined
        : Math.max(0, endedAtMs - match.startedAtMs),
    offer: null,
    clock: { ...match.clock, active: null },
  };
}

export function expire(match: Match, now: number): Match {
  const deadline = clockDeadline(match.clock);
  if (deadline === undefined || now < deadline) return match;
  const clock = clockAt(match.clock, now);
  const result: Result =
    openingDeadline(clock) !== undefined
      ? { winner: null, reason: "opening-timeout" }
      : { winner: opposite(match.game.sideToMove), reason: "timeout" };
  return finish(
    { ...match, clock, revision: match.revision + 1 },
    result,
    deadline,
  );
}

type Reply = {
  match: Match;
  error?: string;
  duplicate?: true;
  archived?: Match;
};
type RematchFactory = () => { gameId: string; position: Position };

export function reduceMatch(
  state: Match,
  actor: Color,
  envelope: Envelope,
  now: number,
  newGame?: RematchFactory,
): Reply {
  const timed = expire(state, now);
  if (timed !== state) return { match: timed, error: timed.result?.reason };
  if (envelope.gameId !== state.gameId)
    return { match: state, error: "wrong-game" };
  const { command } = envelope;
  const payload = JSON.stringify(command);
  const previous = state.processed.find(
    (entry) => entry.actor === actor && entry.id === envelope.id,
  );
  if (previous)
    return previous.payload === payload
      ? { match: state, duplicate: true }
      : { match: state, error: "id-conflict" };
  if (envelope.revision !== state.revision)
    return { match: state, error: "stale" };

  const reject = (error: string): Reply => ({ match: state, error });
  const clock = clockAt(state.clock, now);
  let next: Match = {
    ...state,
    clock,
    revision: state.revision + 1,
    processed: [...state.processed, { actor, id: envelope.id, payload }],
  };

  if (command.type === "rematch") {
    if (!state.result || state.rematch.includes(actor))
      return reject("unavailable");
    if (!state.rematch.length && state.mode !== "bot" && !state.botOpponent)
      return { match: { ...next, rematch: [actor] } };
    if (!newGame) return reject("unavailable");
    const { gameId, position } = newGame();
    if (gameId === state.gameId) return reject("wrong-game");
    const players = { w: state.players.b, b: state.players.w };
    return {
      archived: state,
      match: createMatch(
        {
          players,
          gameId,
          mode: state.mode,
          botOpponent: state.botOpponent,
          initialMs: state.initialMs,
          incrementMs: state.incrementMs ?? 0,
        },
        position,
        now,
      ),
    };
  }

  if (state.result) return reject("finished");
  if (
    state.game.pendingPromotion &&
    command.type !== "promote" &&
    command.type !== "resign"
  )
    return reject("promotion-required");
  switch (command.type) {
    case "move":
    case "promote": {
      if (actor !== state.game.sideToMove) return reject("wrong-turn");
      const response =
        command.type === "move"
          ? applyMove(state.game, command.move)
          : promote(state.game, command.choice);
      if (!response.ok) return reject(response.error);
      const game = response.game;
      const opening = clock.opening ? { ...clock.opening } : undefined;
      if (opening) delete opening[actor];
      const completed = command.type === "promote" || !game.pendingPromotion;
      const increment = completed ? (state.incrementMs ?? 0) : 0;
      next = {
        ...next,
        game,
        offer: null,
        undo:
          command.type === "move"
            ? { game: state.game, lastMover: state.lastMover }
            : state.undo,
        lastMover: game.pendingPromotion ? state.lastMover : actor,
        clock: {
          ...clock,
          remaining: {
            ...clock.remaining,
            [actor]: clock.remaining[actor] + increment,
          },
          active: game.sideToMove,
          anchorMs: now,
          opening,
        },
      };
      if (game.result) next = finish(next, game.result, now);
      break;
    }
    case "resign":
      next = finish(next, { winner: opposite(actor), reason: "resign" }, now);
      break;
    case "gift": {
      if (now - (state.lastGift[actor] ?? -Infinity) < 500)
        return reject("cooldown");
      const receiver = opposite(actor);
      next = {
        ...next,
        lastGift: { ...state.lastGift, [actor]: now },
        clock: {
          ...clock,
          remaining: {
            ...clock.remaining,
            [receiver]: clock.remaining[receiver] + 15000,
          },
        },
      };
      break;
    }
    case "offer":
      if (state.offer) return reject("offer-pending");
      if (
        command.kind === "undo" &&
        (state.mode === "ranked" ||
          state.mode === "bot" ||
          !state.undo ||
          state.lastMover !== actor)
      )
        return reject("unavailable");
      if (
        command.kind === "draw" &&
        state.game.history.length < (state.drawAfter[actor] ?? 0)
      )
        return reject("cooldown");
      next = {
        ...next,
        offer: {
          id: envelope.id,
          by: actor,
          kind: command.kind,
          ply: state.game.history.length,
        },
      };
      break;
    case "withdraw":
    case "reply": {
      const offer = state.offer;
      if (
        !offer ||
        offer.id !== command.offerId ||
        offer.ply !== state.game.history.length
      )
        return reject("wrong-offer");
      if ((command.type === "withdraw") !== (actor === offer.by))
        return reject("wrong-player");
      next = { ...next, offer: null };
      if (command.type === "withdraw") break;
      if (!command.accept) {
        if (offer.kind === "draw")
          next = {
            ...next,
            drawAfter: { ...state.drawAfter, [offer.by]: offer.ply + 2 },
          };
        break;
      }
      if (offer.kind === "draw") {
        next = finish(next, { winner: null, reason: "agreement" }, now);
      } else if (state.undo) {
        next = {
          ...next,
          game: state.undo.game,
          lastMover: state.undo.lastMover,
          undo: null,
          journal: [...state.journal, { kind: "undo", ply: offer.ply }],
          clock: {
            ...clock,
            active: state.undo.game.sideToMove,
            anchorMs: now,
          },
        };
      }
      break;
    }
  }
  return { match: next };
}

export function matchView(state: Match, viewer: Color | null = null) {
  const game = gameView(state.game);
  const captures = captureView(
    game.history,
    game.pendingPromotion,
    viewer,
    state.initial && projectBoard(state.initial.board),
  );
  return {
    ...game,
    history: captures.history,
    moves: state.result ? [] : game.moves,
    pendingPromotion: state.result ? null : captures.pendingPromotion,
    gameId: state.gameId,
    revision: state.revision,
    mode: state.mode,
    players: state.players,
    clock: state.clock,
    durationMs: state.durationMs,
    result: state.result,
    offer: state.offer,
    rematch: state.rematch,
    undoBy: state.undo ? state.lastMover : null,
  };
}

export interface GameSession {
  subscribe(listener: (view: ReturnType<typeof matchView>) => void): () => void;
  send(command: Envelope): void | Promise<void>;
  reconnect(): void | Promise<void>;
  dispose(): void;
}
