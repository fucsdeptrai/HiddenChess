import { expect, test } from "vitest";
import { legalMoves, parseSquare, premoveMoves, projectBoard } from "./index";
import type { Color } from "./index";
import { positionFixture } from "./fixtures";
import {
  applyMove,
  gameView,
  positionKey,
  publicReplay,
  startGame,
} from "./game";
import type { Game } from "./game";

const square = (name: string) => parseSquare(name)!;
const move = (from: string, to: string) => ({
  from: square(from),
  to: square(to),
});
const king = (color: Color) =>
  ({ color, role: "K", actual: "K", revealed: true }) as const;
const rook = (color: Color, actual: "R" | "P" | "N" = "R") =>
  ({ color, role: "R", actual, revealed: false }) as const;
const pawn = (color: Color, revealed: boolean) =>
  ({ color, role: "P", actual: "P", revealed }) as const;
const fixture = (
  pieces: Parameters<typeof positionFixture>[0],
  side: Color = "w",
) => ({
  ...positionFixture({ e1: king("w"), e8: king("b"), ...pieces }, side),
  rulesVersion: "up-2" as const,
});
function play(game: Game, from: string, to: string) {
  const result = applyMove(game, move(from, to));
  if (!result.ok) throw new Error(result.error);
  return result.game;
}

test.each([
  ["w", "e1", "g1", "h1", "f1", "R"],
  ["w", "e1", "c1", "a1", "d1", "N"],
  ["b", "e8", "g8", "h8", "f8", "P"],
  ["b", "e8", "c8", "a8", "d8", "R"],
] as const)(
  "G14 · Nhập thành %s từ %s đến %s, lật đúng quân góc",
  (color, from, to, corner, dest, actual) => {
    const initial = fixture({ [corner]: rook(color, actual) }, color);
    const game = startGame(initial);
    expect(
      gameView(game).moves.find(
        (candidate) =>
          candidate.to === square(to) && candidate.from === square(from),
      ),
    ).toEqual({ ...move(from, to), rook: move(corner, dest) });
    const next = play(game, from, to);
    expect(next.board[square(corner)]).toBeNull();
    expect(next.board[square(dest)]).toMatchObject({ revealed: true, actual });
    expect(next.history).toHaveLength(1);
    expect(next.history[0]).toMatchObject({ rookRevealed: actual });
    expect(next.pendingPromotion).toBeNull();
    expect(
      publicReplay(initial, [{ type: "move", move: move(from, to) }]).at(-1),
    ).toEqual(gameView(next));
  },
);

test("G14 · Chặn nhập thành khi Vua bị chiếu, đường bị chặn, hoặc đã mất quyền", () => {
  const enemy = (file: string) => ({
    [file + "7"]: {
      color: "b",
      role: "R",
      actual: "R",
      revealed: true,
    } as const,
  });
  const open = fixture({ h1: rook("w") });
  const canCastle = (position: typeof open | Game) =>
    legalMoves(position, "w").some(
      ({ from, to }) => from === square("e1") && to === square("g1"),
    );
  for (const file of ["e", "f", "g"])
    expect(canCastle(fixture({ h1: rook("w"), ...enemy(file) }))).toBe(false);
  expect(canCastle(fixture({ h1: rook("w"), f1: pawn("w", true) }))).toBe(
    false,
  );
  expect(canCastle(fixture({}))).toBe(false);
  expect(canCastle(fixture({ h1: { ...rook("w"), revealed: true } }))).toBe(
    false,
  );
  const returned = play(
    play(play(play(startGame(open), "e1", "d1"), "e8", "d8"), "d1", "e1"),
    "d8",
    "e8",
  );
  expect(canCastle(returned)).toBe(false);
  expect(positionKey(returned)).not.toBe(positionKey(open));
  expect(canCastle(startGame({ ...open, rulesVersion: "up-1" }))).toBe(false);
});

test.each([
  ["b", "d7", "d5", "e5", "d6"],
  ["w", "d2", "d4", "e4", "d3"],
] as const)(
  "G15 · Bắt qua đường sau nước hai ô của %s",
  (color, from, to, capturer, target) => {
    const other = color === "w" ? "b" : "w";
    const initial = fixture(
      { [from]: pawn(color, false), [capturer]: pawn(other, true) },
      color,
    );
    const ready = play(startGame(initial), from, to);
    const capture = move(capturer, target);
    expect(gameView(ready).moves).toContainEqual({
      ...capture,
      captureSquare: square(to),
    });
    const next = play(JSON.parse(JSON.stringify(ready)), capturer, target);
    expect(next.history.at(-1)).toMatchObject({
      captureSquare: square(to),
      captured: { kind: "P" },
    });
    expect(next.board[square(to)]).toBeNull();
    const waited = play(
      play(ready, other === "w" ? "e1" : "e8", other === "w" ? "f1" : "f8"),
      color === "w" ? "e1" : "e8",
      color === "w" ? "f1" : "f8",
    );
    expect(waited.enPassant).toBeUndefined();
    expect(gameView(waited).moves).not.toContainEqual(
      expect.objectContaining(capture),
    );
    const different = play(
      startGame(
        fixture(
          {
            [from]: { ...pawn(color, false), actual: "N" },
            [capturer]: pawn(other, true),
          },
          color,
        ),
      ),
      from,
      to,
    );
    expect(different.enPassant).toBeUndefined();
  },
);

test("G15 · Không được bắt qua đường nếu mở đường chiếu vào Vua", () => {
  const initial = fixture(
    {
      d7: pawn("b", false),
      e5: pawn("w", true),
      e7: { ...rook("b"), revealed: true },
    },
    "b",
  );
  const ready = play(startGame(initial), "d7", "d5");
  expect(applyMove(ready, move("e5", "d6"))).toEqual({
    ok: false,
    error: "illegal-move",
  });
  expect(positionKey(ready)).toBe(
    positionKey({ ...ready, enPassant: undefined }),
  );
});

test.each([
  ["w", "d1", "d2", "d3", "e3", "d2"],
  ["b", "d8", "d7", "d6", "e6", "d7"],
] as const)(
  "Tốt %s đã lật ở hàng nhà đi hai ô khi đường trống và cho phép bắt qua đường",
  (color, from, intermediate, to, capturer, target) => {
    const other = color === "w" ? "b" : "w";
    const initial = {
      ...fixture(
        { [from]: pawn(color, true), [capturer]: pawn(other, true) },
        color,
      ),
      rulesVersion: "up-3" as const,
    };
    const double = move(from, to);
    expect(legalMoves(initial, color)).toContainEqual(double);
    expect(
      premoveMoves(projectBoard(initial.board), color, initial.rulesVersion),
    ).toContainEqual(double);
    expect(
      legalMoves({ ...initial, rulesVersion: "up-2" }, color),
    ).not.toContainEqual(double);

    for (const blocker of [intermediate, to])
      expect(
        legalMoves(
          {
            ...fixture(
              { [from]: pawn(color, true), [blocker]: rook(other) },
              color,
            ),
            rulesVersion: initial.rulesVersion,
          },
          color,
        ),
      ).not.toContainEqual(double);
    expect(
      legalMoves(
        {
          ...fixture({ [from]: pawn(color, false) }, color),
          rulesVersion: initial.rulesVersion,
        },
        color,
      ),
    ).not.toContainEqual(double);

    const ready = play(startGame(initial), from, to);
    const next = play(ready, capturer, target);
    expect(next.history.at(-1)?.captureSquare).toBe(square(to));
    expect(next.board[square(to)]).toBeNull();
  },
);

test("Tốt vừa lật sau khi nhập thành đi được hai ô ở lượt kế tiếp", () => {
  const initial = {
    ...fixture({ h1: rook("w", "P") }),
    rulesVersion: "up-3" as const,
  };
  const castled = play(startGame(initial), "e1", "g1");
  const ready = play(castled, "e8", "d8");
  expect(gameView(ready).moves).toContainEqual(move("f1", "f3"));
});
