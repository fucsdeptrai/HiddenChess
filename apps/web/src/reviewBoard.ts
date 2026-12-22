import { createGame, projectBoard } from "@hidden-chess/engine";
import type { Kind } from "@hidden-chess/engine";
import type { PlayedMove } from "@hidden-chess/engine/game";

// Start with covered roles only. A later reveal must not appear in earlier positions.
const initial = projectBoard(createGame((max) => max - 1).board);
export function reviewBoard(
  history: readonly PlayedMove<Kind | null>[],
  ply: number,
) {
  const board = [...initial];
  for (const move of history.slice(0, ply)) {
    const piece = board[move.from]!;
    const kind = move.promotion ?? move.revealed;
    board[move.from] = null;
    board[move.to] = kind ? { ...piece, hidden: false, kind } : piece;
    if (move.captureSquare !== undefined) board[move.captureSquare] = null;
    if (move.rook) {
      const rook = board[move.rook.from]!;
      board[move.rook.from] = null;
      board[move.rook.to] = move.rookRevealed
        ? { ...rook, hidden: false, kind: move.rookRevealed }
        : rook;
    }
  }
  return board;
}
