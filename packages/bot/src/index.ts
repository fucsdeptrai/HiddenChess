import { effectiveKind, legalMoves } from "@hidden-chess/engine";
import type {
  Board,
  Color,
  HiddenKind,
  Kind,
  Move,
  Piece,
  RandomInt,
} from "@hidden-chess/engine";
import {
  applyMove,
  opposite,
  promote,
  startGame,
} from "@hidden-chess/engine/game";
import type { Game, GameCommand, gameView } from "@hidden-chess/engine/game";

type View = Omit<ReturnType<typeof gameView>, "result"> & { result: unknown };
export type BotLimits = {
  samples: number;
  deadline: number;
  now: () => number;
  maxSteps?: number;
};
const values: Record<Kind, number> = { K: 0, Q: 9, R: 5, B: 3.25, N: 3, P: 1 };

function remaining(view: View): Record<Color, HiddenKind[]> {
  const bag: HiddenKind[] = [
    "Q",
    "R",
    "R",
    "B",
    "B",
    "N",
    "N",
    "P",
    "P",
    "P",
    "P",
    "P",
    "P",
    "P",
    "P",
  ];
  const result = { w: [...bag], b: [...bag] };
  const remove = (color: Color, kind: Kind) => {
    if (kind === "K") return;
    const index = result[color].indexOf(kind);
    if (index >= 0) result[color].splice(index, 1);
  };
  for (const [square, piece] of view.board.entries()) {
    if (piece && !piece.hidden)
      remove(
        piece.color,
        view.promotedPawns.includes(square) ? "P" : piece.kind,
      );
  }
  for (const { captured } of [
    ...view.history,
    ...(view.pendingPromotion ? [view.pendingPromotion] : []),
  ]) {
    if (captured)
      remove(captured.color, captured.promotedFromPawn ? "P" : captured.kind);
  }
  return result;
}

function sampleBoard(
  view: View,
  pools: ReturnType<typeof remaining>,
  random: RandomInt,
): Board {
  const remaining = { w: [...pools.w], b: [...pools.b] };
  return view.board.map((piece, square): Piece | null => {
    if (!piece) return null;
    const { id, color, home } = piece;
    if (!piece.hidden) {
      const promoted =
        view.promotedPawns.includes(square) &&
        piece.kind !== "K" &&
        piece.kind !== "P";
      return {
        id,
        color,
        home,
        role: piece.kind,
        actual: promoted ? "P" : piece.kind,
        revealed: true,
        ...(promoted ? { promotedTo: piece.kind } : {}),
      };
    }
    const pool = remaining[color];
    const [actual = "P"] = pool.length
      ? pool.splice(random(pool.length), 1)
      : [];
    return { id, color, home, role: piece.role, actual, revealed: false };
  });
}

function material(board: Board, color: Color) {
  return board.reduce(
    (score, piece) =>
      piece
        ? score +
          values[piece.actual] * (piece.color === color ? 1 : -1) +
          (piece.revealed && piece.promotedTo
            ? (values[piece.promotedTo] - values.P) *
              (piece.color === color ? 1 : -1)
            : 0)
        : score,
    0,
  );
}

function playForSearch(game: Game, move: Move): Game | null {
  const played = applyMove(game, move);
  if (!played.ok) return null;
  if (!played.game.pendingPromotion) return played.game;
  const promoted = promote(played.game, "Q");
  return promoted.ok ? promoted.game : null;
}

function scorePosition(game: Game, color: Color): number {
  if (game.result) {
    if (game.result.winner === null) return 0;
    return game.result.winner === color ? 10000 : -10000;
  }
  const check = game.check ? (game.sideToMove === color ? -0.2 : 0.2) : 0;
  return material(game.board, color) + check;
}

function scoreMove(
  game: Game,
  move: Move,
  expired: () => boolean,
  tactical: boolean,
): number | null {
  const color = game.sideToMove;
  const next = playForSearch(game, move);
  if (!next) return -100000;
  const score = scorePosition(next, color);
  if (next.result) return score;
  const replies = legalMoves(next, opposite(color));
  if (tactical) {
    let worst = Infinity;
    for (const reply of replies) {
      if (expired()) return null;
      const response = playForSearch(next, reply);
      if (!response) continue;
      const replyScore = scorePosition(response, color);
      // An opponent that can end the game has no stronger reply.
      if (replyScore === -10000) return replyScore;
      worst = Math.min(worst, replyScore);
    }
    return Number.isFinite(worst) ? worst : score;
  }
  const threat = replies.reduce((highest, reply) => {
    const target = next.board[reply.captureSquare ?? reply.to];
    const attacker = next.board[reply.from];
    const captured = target
      ? values[target.revealed ? effectiveKind(target) : target.actual]
      : 0;
    const rank = attacker?.color === "w" ? 7 : 0;
    const promotion =
      attacker?.actual === "P" &&
      !(attacker.revealed && attacker.promotedTo) &&
      Math.floor(reply.to / 8) === rank
        ? values.Q - values.P
        : 0;
    return Math.max(highest, captured + promotion);
  }, 0);
  return score - threat;
}

export function chooseMove(
  view: View,
  limits: BotLimits,
  random: RandomInt,
): GameCommand | null {
  if (view.result) return null;
  if (view.pendingPromotion) {
    const board = sampleBoard(view, remaining(view), random);
    const position = {
      board,
      sideToMove: view.sideToMove,
      rulesVersion: view.rulesVersion,
      kingMoved: view.kingMoved,
      enPassant: view.enPassant,
    };
    const game = {
      ...startGame(position),
      result: null,
      pendingPromotion: view.pendingPromotion,
    };
    for (const choice of ["Q", "R", "B", "N"] as const) {
      const reply = promote(game, choice);
      if (reply.ok && reply.game.result?.winner === game.sideToMove)
        return { type: "promote", choice };
    }
    return { type: "promote", choice: "Q" };
  }
  if (!view.moves.length) return null;
  const pools = remaining(view);
  const quick = view.moves.map(({ to, captureSquare }) => {
    const target = view.board[captureSquare ?? to];
    if (!target) return 0;
    if (!target.hidden) return values[target.kind];
    const available = pools[target.color];
    return available.length
      ? available.reduce((total, kind) => total + values[kind], 0) /
          available.length
      : 0;
  });
  let best = quick.indexOf(Math.max(...quick));
  const shallowTotals = view.moves.map(() => 0);
  const tacticalTotals = view.moves.map(() => 0);
  let steps = 0;
  const expired = () =>
    limits.now() >= limits.deadline || steps++ >= (limits.maxSteps ?? Infinity);
  let hasTacticalRound = false;
  function completeRound(game: Game, tactical: boolean, totals: number[]) {
    const scores: number[] = [];
    for (const move of view.moves) {
      if (expired()) return false;
      const score = scoreMove(game, move, expired, tactical);
      if (score === null) return false;
      scores.push(score);
    }
    scores.forEach((score, index) => (totals[index] += score));
    return true;
  }
  for (let round = 0; round < Math.min(12, limits.samples); round++) {
    if (expired()) break;
    const game = startGame({
      board: sampleBoard(view, pools, random),
      sideToMove: view.sideToMove,
      rulesVersion: view.rulesVersion,
      kingMoved: view.kingMoved,
      enPassant: view.enPassant,
    });
    if (!hasTacticalRound) {
      if (!completeRound(game, false, shallowTotals)) break;
      best = shallowTotals.indexOf(Math.max(...shallowTotals));
    }
    if (!completeRound(game, true, tacticalTotals)) break;
    hasTacticalRound = true;
    best = tacticalTotals.indexOf(Math.max(...tacticalTotals));
    if (!pools.w.length && !pools.b.length) break;
  }
  return { type: "move", move: view.moves[best] };
}
