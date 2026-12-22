import { createGame } from "@hidden-chess/engine";
import type {
  HiddenKind,
  Kind,
  Position,
  RandomInt,
} from "@hidden-chess/engine";
import { replay } from "@hidden-chess/engine/game";
import type { GameCommand, PlayedMove } from "@hidden-chess/engine/game";

export function analysisFrames(
  history: readonly PlayedMove<Kind | null>[],
  rulesVersion: Position["rulesVersion"],
  randomInt: RandomInt,
  initial?: Position,
) {
  if (!initial) {
    const sample = createGame(randomInt);
    const remaining = { w: [] as HiddenKind[], b: [] as HiddenKind[] };
    const covered = new Set<number>();
    for (const piece of sample.board) {
      if (!piece || piece.revealed) continue;
      covered.add(piece.home);
      remaining[piece.color].push(piece.actual);
    }

    // A piece that has never moved is still on its home square.
    const known = new Map<number, HiddenKind>();
    for (const move of history) {
      const target = move.captureSquare ?? move.to;
      if (
        move.captured?.kind &&
        covered.has(target) &&
        move.captured.kind !== "K"
      )
        known.set(target, move.captured.kind);
      if (move.revealed && move.revealed !== "K")
        known.set(move.from, move.revealed);
      if (move.rook && move.rookRevealed)
        known.set(move.rook.from, move.rookRevealed);
      covered.delete(target);
      covered.delete(move.from);
      if (move.rook) covered.delete(move.rook.from);
    }

    for (const [home, kind] of known) {
      const pool = remaining[sample.board[home]!.color];
      pool.splice(pool.indexOf(kind), 1);
    }
    initial = {
      ...sample,
      rulesVersion,
      board: sample.board.map((piece) =>
        piece && !piece.revealed
          ? {
              ...piece,
              actual: known.get(piece.home) ?? remaining[piece.color].pop()!,
            }
          : piece,
      ),
    };
  }

  const commands = history.flatMap((move): GameCommand[] => [
    { type: "move", move },
    ...(move.promotion
      ? [{ type: "promote" as const, choice: move.promotion }]
      : []),
  ]);
  return replay(initial, commands).filter((frame) => !frame.pendingPromotion);
}
