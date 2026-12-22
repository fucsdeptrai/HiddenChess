import { expect, test } from "vitest";
import { createGame, parseSquare } from "@hidden-chess/engine";
import {
  clockAt,
  clockDeadline,
  createMatch,
  expire,
  matchView,
  reduceMatch,
} from "./index";
import type { Envelope, Match } from "./index";
import { positionFixture, seededRandomInt } from "../../engine/src/fixtures";
import type { Color } from "@hidden-chess/engine";

const square = (name: string) => parseSquare(name)!;
const move = (from: string, to: string): Envelope["command"] => ({
  type: "move",
  move: { from: square(from), to: square(to) },
});
const config = {
  gameId: "game-1",
  initialMs: 180000,
  mode: "local" as const,
  players: { w: "one", b: "two" },
};
const setup = () => createMatch(config, createGame(seededRandomInt(1)), 0);

function legacyClock(match: Match): Match {
  const { remaining, active, anchorMs } = match.clock;
  return { ...match, clock: { remaining, active, anchorMs } };
}
let counter = 0;
function send(
  match: Match,
  actor: Color,
  command: Envelope["command"],
  now = 0,
  id = String(++counter),
) {
  return reduceMatch(
    match,
    actor,
    { gameId: match.gameId, revision: match.revision, id, command },
    now,
    () => ({
      gameId: "game-2",
      position: createGame(seededRandomInt(2)),
    }),
  );
}
const kings = {
  e1: { color: "w", role: "K", actual: "K", revealed: true },
  e8: { color: "b", role: "K", actual: "K", revealed: true },
} as const;
const promotionPosition = positionFixture({
  ...kings,
  a1: { color: "w", role: "R", actual: "P", revealed: false },
  a8: { color: "b", role: "R", actual: "B", revealed: false },
});

test("M01 · Hết giờ đúng hạn, kể cả trong lúc chọn phong cấp", () => {
  expect(
    send(legacyClock(setup()), "w", move("e2", "e4"), 179999).match.clock
      .remaining.w,
  ).toBe(1);
  expect(
    send(legacyClock(setup()), "w", move("e2", "e4"), 180000).match.result,
  ).toEqual({
    winner: "b",
    reason: "timeout",
  });
  const pending = send(
    createMatch(config, promotionPosition, 0),
    "w",
    move("a1", "a8"),
    1000,
  ).match;
  expect(pending.clock.active).toBe("w");
  expect(pending.game.pendingPromotion).not.toBeNull();
  expect(expire(pending, 180999)).toBe(pending);
  expect(expire(pending, 181000).result?.reason).toBe("timeout");
});

test("Kết quả ghi thời lượng thực và chốt theo hạn nếu máy chủ xử lý trễ", () => {
  const match = createMatch(
    { ...config, incrementMs: 2000 },
    createGame(seededRandomInt(1)),
    2000,
  );
  const gifted = send(match, "b", { type: "gift" }, 2500).match;
  const played = send(gifted, "w", move("e2", "e4"), 3200).match;
  const resigned = send(played, "b", { type: "resign" }, 7100).match;
  expect(matchView(resigned).durationMs).toBe(5100);
  expect(matchView(expire(played, 20000)).durationMs).toBe(11200);
  const legacy = send(
    { ...played, startedAtMs: undefined },
    "b",
    { type: "resign" },
    7100,
  ).match;
  expect(matchView(legacy).durationMs).toBeUndefined();
});

test("M02 · Tặng giờ đúng bên và ID trùng chỉ được xử lý một lần", () => {
  const first = send(setup(), "w", { type: "gift" }, 0, "gift-1").match;
  expect(send(first, "w", { type: "gift" }, 100, "gift-1").duplicate).toBe(
    true,
  );
  expect(send(first, "w", { type: "gift" }, 100, "gift-2").error).toBe(
    "cooldown",
  );
  const later = send(first, "w", { type: "gift" }, 1000, "gift-3").match;
  expect(later.clock.remaining).toEqual({ w: 180000, b: 210000 });
});

test("M03 · Cầu hòa không dừng giờ và ID cũ mất hiệu lực", () => {
  const offered = send(
    setup(),
    "w",
    { type: "offer", kind: "draw" },
    100,
    "draw",
  ).match;
  const declined = send(
    offered,
    "b",
    { type: "reply", offerId: "draw", accept: false },
    200,
  ).match;
  expect(declined.clock.remaining.w).toBe(180000);
  expect(send(declined, "w", { type: "offer", kind: "draw" }, 200).error).toBe(
    "cooldown",
  );
  expect(
    send(declined, "b", { type: "reply", offerId: "draw", accept: true }, 300)
      .error,
  ).toBe("wrong-offer");
  const offeredAgain = send(
    declined,
    "b",
    { type: "offer", kind: "draw" },
    400,
    "draw-2",
  ).match;
  const resolved = send(
    offeredAgain,
    "w",
    { type: "reply", offerId: "draw-2", accept: true },
    500,
  ).match;
  expect(resolved.result?.reason).toBe("agreement");
  expect(resolved.clock.active).toBeNull();
  expect(expire(resolved, 999999)).toBe(resolved);
});

test("M04 · Hoàn khôi phục bắt quân và phong cấp, giữ thời gian đã dùng", () => {
  const initial = createMatch(
    { ...config, initialMs: 300000 },
    promotionPosition,
    0,
  );
  const pending = send(initial, "w", move("a1", "a8"), 1200).match;
  expect(send(pending, "w", { type: "offer", kind: "undo" }, 1300).error).toBe(
    "promotion-required",
  );
  const played = send(
    pending,
    "w",
    { type: "promote", choice: "Q" },
    2400,
  ).match;
  const offered = send(
    played,
    "w",
    { type: "offer", kind: "undo" },
    2500,
    "undo",
  ).match;
  const undone = send(
    offered,
    "b",
    { type: "reply", offerId: "undo", accept: true },
    5400,
  ).match;
  expect(undone.game).toEqual(initial.game);
  expect(undone.clock).toEqual({
    remaining: { w: 298800, b: 300000 },
    opening: { b: true },
    active: "w",
    anchorMs: 5400,
  });
  expect(undone.revision).toBeGreaterThan(played.revision);
  expect(undone.journal).toEqual([{ kind: "undo", ply: 1 }]);
});

test("M07 · Cộng giây sau nước hoàn tất, không cộng khi chờ phong cấp", () => {
  const rapid = createMatch(
    { ...config, incrementMs: 2000 },
    createGame(seededRandomInt(1)),
    0,
  );
  const first = send(rapid, "w", move("e2", "e4"), 1000).match;
  expect(first.clock.remaining).toEqual({ w: 182000, b: 180000 });
  expect(first.clock.active).toBe("b");
  const second = send(first, "b", move("e7", "e5"), 4000).match;
  expect(second.clock.remaining).toEqual({ w: 182000, b: 182000 });
  const third = send(second, "w", move("g1", "f3"), 9000).match;
  expect(third.clock.remaining).toEqual({ w: 179000, b: 182000 });
  const pending = send(
    createMatch({ ...config, incrementMs: 2000 }, promotionPosition, 0),
    "w",
    move("a1", "a8"),
    1000,
  ).match;
  expect(pending.clock.remaining).toEqual({ w: 180000, b: 180000 });
  const promoted = send(
    pending,
    "w",
    { type: "promote", choice: "Q" },
    2000,
  ).match;
  expect(promoted.clock.remaining).toEqual({ w: 181000, b: 180000 });
  expect(promoted.clock.active).toBe("b");
});

test("M05 · Chỉ người vừa đi được xin hoàn trong giao hữu", () => {
  const one = send(setup(), "w", move("e2", "e4")).match;
  const two = send(one, "b", move("e7", "e5")).match;
  expect(send(two, "w", { type: "offer", kind: "undo" }).error).toBe(
    "unavailable",
  );
  expect(
    send({ ...one, mode: "ranked" }, "w", { type: "offer", kind: "undo" })
      .error,
  ).toBe("unavailable");
  const offered = send(
    one,
    "w",
    { type: "offer", kind: "undo" },
    0,
    "undo",
  ).match;
  expect(
    send(offered, "b", { type: "reply", offerId: "old", accept: true }).error,
  ).toBe("wrong-offer");
  const finished = send(one, "w", { type: "resign" }).match;
  expect(send(finished, "w", { type: "offer", kind: "undo" }).error).toBe(
    "finished",
  );
});

test("M06 · Tái đấu một lần, đổi màu và từ chối lệnh ván cũ", () => {
  const initial = setup();
  const finished = send(initial, "w", { type: "resign" }).match;
  const ready = send(finished, "w", { type: "rematch" }, 0, "ready").match;
  expect(send(ready, "w", { type: "rematch" }, 0, "ready").duplicate).toBe(
    true,
  );
  const reply = send(ready, "b", { type: "rematch" }, 1000);
  expect(reply.archived).toBe(ready);
  expect(reply.match.gameId).toBe("game-2");
  expect(reply.match.players).toEqual({ w: "two", b: "one" });
  expect(reply.match.clock.remaining).toEqual({ w: 180000, b: 180000 });
  expect(reply.match.game.board).not.toEqual(initial.game.board);
  expect(
    reduceMatch(
      reply.match,
      "w",
      {
        id: "old",
        gameId: initial.gameId,
        revision: 0,
        command: move("e2", "e4"),
      },
      1000,
    ).error,
  ).toBe("wrong-game");
});

test("N07–N08 · retry giữ lần xử lý đầu và alarm cũ không kết thúc sớm", () => {
  const initial = setup();
  const wrongTurn = send(initial, "b", move("e7", "e5"));
  expect(wrongTurn.error).toBe("wrong-turn");
  expect(wrongTurn.match).toBe(initial);
  const first = send(initial, "w", move("e2", "e4"), 1, "move").match;
  const repeated = reduceMatch(
    first,
    "w",
    {
      gameId: first.gameId,
      id: "move",
      revision: 0,
      command: move("e2", "e4"),
    },
    2,
  );
  expect(repeated).toEqual({ match: first, duplicate: true });
  expect(send(first, "w", move("d2", "d4"), 2, "move").error).toBe(
    "id-conflict",
  );
  expect(
    reduceMatch(
      first,
      "b",
      {
        gameId: first.gameId,
        id: "stale",
        revision: 0,
        command: move("e7", "e5"),
      },
      2,
    ).error,
  ).toBe("stale");
  const gift = send(first, "w", { type: "gift" }, 1000).match;
  expect(expire(gift, 10000)).toBe(gift);
  const two = send(gift, "b", move("e7", "e5"), 10000).match;
  const three = send(two, "w", move("d2", "d4"), 11000).match;
  expect(expire(three, 205999)).toBe(three);
  const expired = expire(three, 206000);
  expect(expired.result).toEqual({ winner: "w", reason: "timeout" });
  expect(expire(expired, 206001)).toBe(expired);
});

test("N10 · phục hồi trạng thái phong cấp khi mất cả hai kết nối", () => {
  const first = send(
    createMatch(config, promotionPosition, 0),
    "w",
    move("a1", "a8"),
    2000,
  ).match;
  const restored: Match = JSON.parse(JSON.stringify(first));
  expect(
    send(restored, "w", { type: "promote", choice: "N" }, 181999).match.game
      .history[0].promotion,
  ).toBe("N");
  expect(
    send(restored, "w", { type: "promote", choice: "N" }, 182000).match.result
      ?.reason,
  ).toBe("timeout");
});

test("M07 · Mỗi bên có 10 giây riêng cho nước đầu, giữ nguyên giờ chính", () => {
  const initial = setup();
  const canceled = { winner: null, reason: "opening-timeout" };
  expect(expire(initial, 9999)).toBe(initial);
  expect(expire(initial, 10000).result).toEqual(canceled);
  expect(send(initial, "b", move("e7", "e5"), 1000).error).toBe("wrong-turn");
  expect(send(initial, "w", move("e2", "e4"), 10000).match.result).toEqual(
    canceled,
  );
  const white = send(initial, "w", move("e2", "e4"), 9999).match;
  const gift = send(white, "w", { type: "gift" }, 15000).match;
  expect(clockDeadline(gift.clock)).toBe(19999);
  expect(expire(gift, 19999).result).toEqual(canceled);
  const black = send(white, "b", move("e7", "e5"), 19998).match;
  expect(black.clock.remaining).toEqual({ w: 180000, b: 180000 });
  const next = send(black, "w", move("d2", "d4"), 20998).match;
  expect(clockAt(next.clock, 22998).remaining).toEqual({
    w: 179000,
    b: 178000,
  });
});
