import { expect, test } from "vitest";
import { cryptoRandomInt } from "./crypto-random";
import { positionFixture, seededRandomInt } from "./fixtures";
import {
  createGame,
  formatSquare,
  legalMoves,
  parseSquare,
  projectBoard,
} from "./index";

test("G01 · Ánh xạ một-một giữa 64 chỉ số và tọa độ", () => {
  const names = Array.from({ length: 64 }, (_, index) => formatSquare(index));
  expect(new Set(names).size).toBe(64);
  expect(names.map(parseSquare)).toEqual(
    Array.from({ length: 64 }, (_, index) => index),
  );
  expect([names[0], names[7], names[56], names[63]]).toEqual([
    "a1",
    "h1",
    "a8",
    "h8",
  ]);
  for (const invalid of ["a0", "i1", "a9", "A1", "a1\n"]) {
    expect(parseSquare(invalid)).toBeNull();
  }
  for (const invalid of [-1, 64, 0.5, NaN]) {
    expect(() => formatSquare(invalid)).toThrow(RangeError);
  }
});

test("G01 · 1.000 seed giữ đúng vai trò, hai Vua và túi mỗi bên", () => {
  for (let seed = 0; seed < 1000; seed++) {
    const state = createGame(seededRandomInt(seed));
    expect(state).toEqual(createGame(seededRandomInt(seed)));
    expect(state.sideToMove).toBe("w");
    expect(state.board).toHaveLength(64);
    expect(state.board.slice(16, 48)).toEqual(Array(32).fill(null));
    for (const [color, back, pawns] of [
      ["w", 0, 8],
      ["b", 56, 48],
    ] as const) {
      const backRow = state.board.slice(back, back + 8);
      const pawnRow = state.board.slice(pawns, pawns + 8);
      expect(backRow.map((piece) => piece?.role).join("")).toBe("RNBQKBNR");
      expect(pawnRow.every((piece) => piece?.role === "P")).toBe(true);
      expect(state.board[back + 4]).toMatchObject({
        actual: "K",
        revealed: true,
        color,
      });
      const hidden = [...backRow, ...pawnRow].filter(
        (piece) => piece?.revealed === false,
      );
      expect(hidden).toHaveLength(15);
      expect(hidden.every((piece) => piece.color === color)).toBe(true);
      expect(
        hidden
          .map((piece) => piece.actual)
          .sort()
          .join(""),
      ).toBe("BBNNPPPPPPPPQRR");
    }
    expect(
      new Set(state.board.flatMap((piece) => (piece ? [piece.id] : []))).size,
    ).toBe(32);
  }
});

test("G02 · Đổi danh tính kín giữ nguyên JSON và hình dạng dữ liệu công khai", () => {
  const first = positionFixture({
    e8: { color: "b", role: "K", actual: "K", revealed: true },
    a1: { color: "w", role: "R", actual: "Q", revealed: false },
    b1: { color: "w", role: "N", actual: "P", revealed: false },
    e1: { color: "w", role: "K", actual: "K", revealed: true },
  });
  const second = positionFixture({
    e8: { color: "b", role: "K", actual: "K", revealed: true },
    a1: { color: "w", role: "R", actual: "P", revealed: false },
    b1: { color: "w", role: "N", actual: "Q", revealed: false },
    e1: { color: "w", role: "K", actual: "K", revealed: true },
  });
  expect(first.board).not.toEqual(second.board);
  expect(legalMoves(first, "w")).toEqual(legalMoves(second, "w"));
  const view = projectBoard(first.board);
  expect(JSON.stringify(view)).toBe(JSON.stringify(projectBoard(second.board)));
  expect(view[0]).toEqual({
    id: "a1",
    color: "w",
    home: 0,
    hidden: true,
    role: "R",
  });
  expect(view[4]).toEqual({
    id: "e1",
    color: "w",
    home: 4,
    hidden: false,
    kind: "K",
  });
  expect(view[5]).toBeNull();
});

test("RNG mật mã bỏ phần dư gây lệch và nhận lại mẫu", () => {
  let calls = 0;
  const source = {
    getRandomValues<T extends ArrayBufferView>(array: T): T {
      new Uint32Array(array.buffer)[0] = calls++ === 0 ? 0xffffffff : 17;
      return array;
    },
  };
  expect(cryptoRandomInt(source)(15)).toBe(2);
  expect(calls).toBe(2);
  expect(() => createGame((max) => max)).toThrow(RangeError);
});
