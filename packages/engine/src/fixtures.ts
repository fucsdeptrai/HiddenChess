import { formatSquare, parseSquare } from "./index";
import type { Piece, Position, RandomInt } from "./index";

export function seededRandomInt(seed: number): RandomInt {
  let state = seed >>> 0;
  return (exclusiveMax) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * exclusiveMax);
  };
}

export function positionFixture(
  entries: Readonly<
    Record<
      string,
      | Omit<Extract<Piece, { revealed: false }>, "id" | "home">
      | Omit<Extract<Piece, { revealed: true }>, "id" | "home">
    >
  >,
  sideToMove: Position["sideToMove"] = "w",
): Position {
  const board = Array<Piece | null>(64).fill(null);
  for (const [name, piece] of Object.entries(entries)) {
    const home = parseSquare(name);
    if (home === null) throw new RangeError("Tọa độ fixture không hợp lệ.");
    board[home] = { ...piece, home, id: formatSquare(home) };
  }
  return { board, sideToMove, rulesVersion: "up-1" };
}
