import { expect, test } from "vitest";
import { positionFixture, seededRandomInt } from "./fixtures";
import {
  applyMove,
  captureView,
  gameView,
  positionKey,
  promote,
  publicReplay,
  replay,
  startGame,
} from "./game";
import type { Game, GameCommand, GameResponse } from "./game";
import { createGame, legalMoves, parseSquare, projectBoard } from "./index";
import type { Color, HiddenKind, Kind } from "./index";

const shown = (color: Color, actual: Kind) => ({
  color,
  actual,
  role: actual,
  revealed: true as const,
});
const hidden = (color: Color, role: HiddenKind, actual: HiddenKind) => ({
  color,
  role,
  actual,
  revealed: false as const,
});
const kings = { e1: shown("w", "K"), e8: shown("b", "K") };
const square = (name: string) => parseSquare(name)!;
const move = (from: string, to: string) => ({
  from: square(from),
  to: square(to),
});
function success(response: GameResponse): Game {
  if (!response.ok) throw new Error(response.error);
  return response.game;
}

test("G07 · Chỉ lật sau nước hợp lệ và xét chiếu theo loại vừa lật", () => {
  const game = startGame(
    positionFixture({ e1: kings.e1, c8: kings.e8, b1: hidden("w", "N", "R") }),
  );
  expect(applyMove(game, move("b1", "b3"))).toEqual({
    ok: false,
    error: "illegal-move",
  });
  expect(game.board[square("b1")]?.revealed).toBe(false);
  const next = success(applyMove(game, move("b1", "c3")));
  expect(next.history[0]).toMatchObject({ revealed: "R", check: true });
  expect(next.board[square("c3")]).toMatchObject({
    actual: "R",
    revealed: true,
  });
});

test.each([
  ["N", false],
  ["R", true],
] as const)("G08 · Hậu úp lật %s thì chiếu = %s", (kind, check) => {
  const game = startGame(
    positionFixture({ e1: kings.e1, d8: kings.e8, d1: hidden("w", "Q", kind) }),
  );
  expect(success(applyMove(game, move("d1", "d3"))).check).toBe(check);
});

test("G09 · Bắt quân úp công khai đúng danh tính và ô bắt", () => {
  const game = startGame(
    positionFixture({
      ...kings,
      a2: shown("w", "R"),
      a7: hidden("b", "P", "B"),
      b7: hidden("b", "P", "Q"),
    }),
  );
  const view = gameView(success(applyMove(game, move("a2", "a7"))));
  expect(view.history[0]).toMatchObject({
    to: square("a7"),
    captured: { color: "b", kind: "B" },
  });
  for (const [viewer, kind] of [
    ["w", "B"],
    ["b", null],
    [null, null],
  ] as const) {
    expect(
      captureView(view.history, null, viewer).history[0].captured?.kind,
    ).toBe(kind);
  }
  expect(view.board[square("b7")]).toEqual({
    color: "b",
    id: "b7",
    home: square("b7"),
    hidden: true,
    role: "P",
  });
});

test("Giữ quyền xem khi bắt quân ở nước chờ phong cấp", () => {
  const initial = positionFixture({
    ...kings,
    a1: hidden("w", "R", "P"),
    a8: hidden("b", "R", "N"),
  });
  const pending = success(applyMove(startGame(initial), move("a1", "a8")));
  const board = projectBoard(initial.board);
  expect(
    captureView([], pending.pendingPromotion, "w", board).pendingPromotion
      ?.captured?.kind,
  ).toBe("N");
  expect(
    captureView([], pending.pendingPromotion, "b", board).pendingPromotion
      ?.captured?.kind,
  ).toBeNull();
  const promoted = success(promote(pending, "R"));
  expect(
    captureView(promoted.history, null, "b", board).history[0].captured?.kind,
  ).toBeNull();

  const open = positionFixture({
    ...kings,
    a2: shown("w", "R"),
    a7: shown("b", "N"),
  });
  const captured = success(applyMove(startGame(open), move("a2", "a7")));
  expect(
    captureView(captured.history, null, "b", projectBoard(open.board))
      .history[0].captured?.kind,
  ).toBe("N");
});

test("G10 · Chọn phong cấp sau khi lật Tốt và có thể phục hồi trạng thái dở", () => {
  const game = startGame(
    positionFixture({ ...kings, a1: hidden("w", "R", "P") }),
  );
  const next = success(applyMove(game, move("a1", "a8")));
  const restored: Game = JSON.parse(JSON.stringify(next));
  expect(restored).toEqual(next);
  expect(gameView(restored).moves).toEqual([]);
  expect(restored.sideToMove).toBe("w");
  expect(restored.history).toEqual([]);
  expect(applyMove(restored, move("e1", "e2"))).toMatchObject({
    error: "promotion-required",
  });
  // Kiểm tra lệnh JavaScript đi qua biên dữ liệu dù kiểu TypeScript đã chặn.
  expect(Reflect.apply(promote, undefined, [restored, "K"])).toMatchObject({
    error: "invalid-promotion",
  });
  for (const [kind, check] of [
    ["Q", true],
    ["R", true],
    ["N", false],
    ["B", false],
  ] as const) {
    const promoted = success(promote(restored, kind));
    expect(promoted.history[0]).toMatchObject({
      promotion: kind,
      revealed: "P",
      check,
    });
    expect(promoted.board[square("a8")]).toMatchObject({
      actual: "P",
      promotedTo: kind,
    });
    expect(promoted.sideToMove).toBe("b");
  }
});

test("G11 · Phân biệt chiếu hết và hòa hết nước, khóa kết quả", () => {
  const base = { a8: kings.e8, c6: kings.e1 };
  const mate = startGame(
    positionFixture({ ...base, b7: shown("w", "Q") }, "b"),
  );
  const stalemate = startGame(
    positionFixture({ ...base, c7: shown("w", "Q") }, "b"),
  );
  expect(mate.result).toEqual({ winner: "w", reason: "mate" });
  expect(stalemate.result).toEqual({ winner: null, reason: "stalemate" });
  expect(applyMove(mate, move("a8", "b8"))).toMatchObject({
    error: "finished",
  });
});

test("G12 · Chỉ còn Vua, lặp ba lần và 100 nửa nước yên tĩnh", () => {
  expect(startGame(positionFixture(kings)).result?.reason).toBe("kings");
  const position = positionFixture({
    ...kings,
    b1: shown("w", "N"),
    b8: shown("b", "N"),
  });
  expect(positionKey(position)).not.toBe(
    positionKey({ ...position, sideToMove: "b" }),
  );
  const initial = startGame(position);
  let game = initial;
  for (let cycle = 0; cycle < 2; cycle++) {
    for (const [from, to] of [
      ["b1", "c3"],
      ["b8", "c6"],
      ["c3", "b1"],
      ["c6", "b8"],
    ]) {
      game = success(applyMove(game, move(from, to)));
    }
  }
  expect(game.result?.reason).toBe("repetition");
  expect(
    success(applyMove({ ...initial, quietPly: 99 }, move("b1", "c3"))).result
      ?.reason,
  ).toBe("quiet");
  const concealed = startGame(
    positionFixture({ ...kings, b1: hidden("w", "N", "B") }),
  );
  expect(
    success(applyMove({ ...concealed, quietPly: 99 }, move("b1", "c3")))
      .quietPly,
  ).toBe(0);
  const capture = startGame(
    positionFixture({ ...kings, a1: shown("w", "R"), a8: shown("b", "N") }),
  );
  expect(
    success(applyMove({ ...capture, quietPly: 99 }, move("a1", "a8"))).quietPly,
  ).toBe(0);
});

test("G13 · 100 ván ngẫu nhiên đến 200 nửa nước, phát lại đúng và giấu tương lai", () => {
  for (let seed = 0; seed < 100; seed++) {
    const random = seededRandomInt(seed);
    const initial = createGame(random);
    const commands: GameCommand[] = [];
    let game = startGame(initial);
    for (let ply = 0; ply < 200 && !game.result; ply++) {
      const moves = legalMoves(game, game.sideToMove);
      const move = moves[random(moves.length)];
      commands.push({ type: "move", move });
      game = success(applyMove(game, move));
      if (game.pendingPromotion) {
        commands.push({ type: "promote", choice: "Q" });
        game = success(promote(game, "Q"));
      }
      const ids = game.board.flatMap((piece) => (piece ? [piece.id] : []));
      const captured = game.history.filter((played) => played.captured).length;
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length + captured).toBe(32);
      expect(game.board.filter((piece) => piece?.actual === "K")).toHaveLength(
        2,
      );
    }
    expect(replay(initial, commands).at(-1)).toEqual(game);
    if (seed === 0) {
      const publicFrames = publicReplay(initial, commands);
      expect(publicFrames[0]).toEqual(gameView(startGame(initial)));
      expect(
        publicFrames[0].board.filter((piece) => piece?.hidden),
      ).toHaveLength(30);
      expect(JSON.stringify(publicFrames)).not.toContain('"actual"');
    }
  }
}, 30000);

test("G10 · Tốt đang ngửa vẫn là Tốt ở hàng cuối tới khi chọn quân", () => {
  const game = startGame(
    positionFixture({
      ...kings,
      a7: { color: "w", role: "P", actual: "P", revealed: true },
    }),
  );
  const pending = success(applyMove(game, move("a7", "a8")));
  expect(gameView(pending).board[square("a8")]).toMatchObject({
    hidden: false,
    kind: "P",
  });
  expect(pending.pendingPromotion).toMatchObject(move("a7", "a8"));
  expect(
    gameView(success(promote(pending, "N"))).board[square("a8")],
  ).toMatchObject({ hidden: false, kind: "N" });
});
