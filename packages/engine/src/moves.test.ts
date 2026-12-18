import { expect, test } from "vitest";
import { positionFixture, seededRandomInt } from "./fixtures";
import {
  attacks,
  createGame,
  formatSquare,
  isInCheck,
  legalMoves,
} from "./index";
import type { Color, Kind, Position } from "./index";

const shown = (color: Color, kind: Kind) => ({
  color,
  role: kind,
  actual: kind,
  revealed: true as const,
});

function destinations(
  position: Position,
  from: string,
  color = position.sideToMove,
): string[] {
  return legalMoves(position, color)
    .filter((move) => formatSquare(move.from) === from)
    .map((move) => formatSquare(move.to))
    .sort();
}

test("G03 · 1.000 seed luôn cho đúng 16 nước Tốt và 4 nước Mã", () => {
  const expected = ["b1-a3", "b1-c3", "g1-f3", "g1-h3"];
  for (const file of "abcdefgh")
    expected.push(`${file}2-${file}3`, `${file}2-${file}4`);
  expected.sort();
  for (let seed = 0; seed < 1000; seed++) {
    const state = createGame(seededRandomInt(seed));
    expect(
      legalMoves(state, "w")
        .map(({ from, to }) => `${formatSquare(from)}-${formatSquare(to)}`)
        .sort(),
    ).toEqual(expected);
  }
});

test("G04 · Xe bị ghim chỉ có thể đi dọc đường ghim", () => {
  const position = positionFixture({
    e1: shown("w", "K"),
    e2: shown("w", "R"),
    a8: shown("b", "K"),
    e8: shown("b", "R"),
  });
  expect(isInCheck(position.board, "w")).toBe(false);
  expect(destinations(position, "e2")).toEqual([
    "e3",
    "e4",
    "e5",
    "e6",
    "e7",
    "e8",
  ]);

  const blocked = positionFixture({
    a1: shown("w", "K"),
    d4: shown("w", "R"),
    d5: shown("w", "P"),
    f4: shown("b", "B"),
    d1: shown("b", "K"),
  });
  expect(destinations(blocked, "d4")).toEqual([
    "a4",
    "b4",
    "c4",
    "d2",
    "d3",
    "e4",
    "f4",
  ]);
});

test("G05 · Vua giữ khoảng cách và ô có quân mình vẫn được bảo vệ", () => {
  const position = positionFixture({
    e1: shown("w", "K"),
    e3: shown("b", "K"),
  });
  expect(destinations(position, "e1")).toEqual(["d1", "f1"]);

  const pinned = positionFixture({
    e1: shown("w", "K"),
    e2: shown("w", "N"),
    g3: shown("w", "P"),
    a8: shown("b", "K"),
    e8: shown("b", "R"),
  });
  expect(destinations(pinned, "e2")).toEqual([]);
  const controlled = Array.from(attacks(pinned.board, "w"), formatSquare);
  expect(controlled).toEqual(expect.arrayContaining(["c3", "g3", "f4", "h4"]));
  expect(controlled).not.toContain("g4");
});

test("G06 · Tốt bị chặn vẫn ăn chéo ở cả hai chiều", () => {
  const position = positionFixture({
    e1: shown("w", "K"),
    e8: shown("b", "K"),
    b2: shown("w", "P"),
    b3: shown("w", "N"),
    a3: shown("b", "N"),
    b7: shown("b", "P"),
    b6: shown("b", "N"),
    a6: shown("w", "N"),
    h1: shown("w", "P"),
    h8: shown("b", "P"),
  });
  expect(destinations(position, "b2")).toEqual(["a3"]);
  expect(destinations(position, "b7", "b")).toEqual(["a6"]);
  expect(destinations(position, "h1")).toEqual(["h2"]);
  expect(destinations(position, "h8", "b")).toEqual(["h7"]);
});

test("Vua đang chiếu phải thoát chiếu và nước đặc biệt bị tắt", () => {
  const checked = positionFixture({
    e1: shown("w", "K"),
    a1: shown("w", "R"),
    e8: shown("b", "Q"),
    a8: shown("b", "K"),
  });
  expect(isInCheck(checked.board, "w")).toBe(true);
  expect(destinations(checked, "a1")).toEqual([]);

  const open = positionFixture({
    e1: shown("w", "K"),
    h1: shown("w", "R"),
    a8: shown("b", "K"),
    d5: shown("w", "P"),
    e5: shown("b", "P"),
  });
  expect(destinations(open, "e1")).not.toContain("g1");
  expect(destinations(open, "d5")).toEqual(["d6"]);
});

test("Quân trượt phân biệt đường chéo và đường thẳng, Mã không vòng qua mép", () => {
  const position = positionFixture({
    e1: shown("w", "K"),
    h8: shown("b", "K"),
    b2: shown("w", "B"),
    f2: shown("w", "Q"),
    a4: shown("w", "N"),
    c3: shown("b", "P"),
  });
  expect(destinations(position, "b2")).toEqual(["a1", "a3", "c1", "c3"]);
  expect(destinations(position, "f2")).toEqual(
    expect.arrayContaining(["f8", "h4", "h2"]),
  );
  expect(destinations(position, "a4")).toEqual(["b6", "c3", "c5"]);
});
