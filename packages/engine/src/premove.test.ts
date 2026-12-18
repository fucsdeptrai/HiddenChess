import { expect, test } from "vitest";
import { positionFixture, seededRandomInt } from "./fixtures";
import {
  createGame,
  formatSquare,
  legalMoves,
  premoveMoves,
  projectBoard,
} from "./index";
import { applyMove, startGame } from "./game";
import type { Game } from "./game";
import type { Color, HiddenKind, Kind } from "./index";

const shown = (color: Color, kind: Kind) => ({
  color,
  role: kind,
  actual: kind,
  revealed: true as const,
});
const hidden = (color: Color, role: HiddenKind, actual: HiddenKind) => ({
  color,
  role,
  actual,
  revealed: false as const,
});

function sorted(moves: readonly { from: number; to: number }[]) {
  return moves
    .map(({ from, to }) => `${formatSquare(from)}-${formatSquare(to)}`)
    .sort();
}

function replay(game: Game, plies: number): Game {
  for (let ply = 0; ply < plies; ply++) {
    const [move] = legalMoves(game, game.sideToMove);
    const next = applyMove(game, move);
    if (!next.ok) throw new Error(next.error);
    game = next.game;
  }
  return game;
}

test("P01 · Nước đi trước khớp nước hợp lệ từ bàn đã chiếu", () => {
  for (let seed = 0; seed < 25; seed++) {
    const game = replay(startGame(createGame(seededRandomInt(seed))), seed % 7);
    const view = projectBoard(game.board);
    for (const color of ["w", "b"] as const)
      expect(sorted(premoveMoves(view, color))).toEqual(
        sorted(legalMoves(game, color)),
      );
  }
});

test("P02 · Quân úp gợi ý theo vai trò công khai, không theo danh tính ẩn", () => {
  const position = positionFixture({
    e1: shown("w", "K"),
    e8: shown("b", "K"),
    a1: hidden("w", "N", "P"),
  });
  const moves = sorted(premoveMoves(projectBoard(position.board), "w"));
  expect(moves).toEqual(expect.arrayContaining(["a1-b3", "a1-c2"]));
  expect(moves).not.toContain("a1-a2");
});
