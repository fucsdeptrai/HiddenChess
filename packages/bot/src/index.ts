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

export type SearchStats = {
  completedDepth: number;
  decisionNodes: number;
  chanceNodes: number;
  alphaBetaCutoffs: number;
  alphaBetaNodes: number;
  ttProbes: number;
  ttHits: number;
};

type View = Omit<ReturnType<typeof gameView>, "result"> & { result: unknown };
export type BotLimits = {
  level?: 1 | 2;
  hiddenRoleWeight?: number;
  technique?: "tt" | "quiescence" | "pvs";
  variant?: "keeper" | "explorer" | "sentinel" | "wide";
  depth?: 1 | 2 | 3 | 4;
  search?: "ordered" | "iterative" | "expectiminimax" | "adaptive" | "hybrid";
  onSearch?: (stats: SearchStats) => void;
  samples: number;
  deadline: number;
  now: () => number;
  maxSteps?: number;
};
export const trialBotDepth = { bullet: 2, blitz: 3, rapid: 4 } as const;
export const botMoveDelayMs = 1000;
// Local playtest tiers. Rating labels are targets, not measured ratings.
export const botPlaytestTiers = [
  { rating: 200, depth: 1, maxSteps: 0, samples: 1 },
  { rating: 400, depth: 1, maxSteps: 24, samples: 1 },
  { rating: 600, depth: 1, maxSteps: 80, samples: 1 },
  { rating: 800, depth: 2, maxSteps: 140, samples: 1 },
  { rating: 1000, depth: 2, maxSteps: 260, samples: 1 },
  { rating: 1200, depth: 2, maxSteps: 480, samples: 2 },
  { rating: 1400, depth: 3, maxSteps: 800, samples: 3 },
  { rating: 1600, depth: 3, maxSteps: 1400, samples: 4 },
  { rating: 1800, depth: 4, maxSteps: 2400, samples: 6 },
  { rating: 2000, depth: 4, maxSteps: undefined, samples: 12 },
] as const;

export function nearestBotTier(rating: number) {
  return botPlaytestTiers.reduce<(typeof botPlaytestTiers)[number]>(
    (closest, tier) =>
      Math.abs(rating - tier.rating) <= Math.abs(rating - closest.rating)
        ? tier
        : closest,
    botPlaytestTiers[0],
  );
}

const values: Record<Kind, number> = { K: 0, Q: 9, R: 5, B: 3.25, N: 3, P: 1 };
const evenTradeCost = 0.3;
const placementWeight: Record<Kind, number> = {
  K: 0,
  Q: 0.02,
  R: 0.025,
  B: 0.045,
  N: 0.055,
  P: 0.035,
};

function placement(
  kind: Kind,
  square: number,
  color: Color,
  revealed: boolean,
  revealBonus = 0.12,
) {
  const file = square % 8;
  const rank = Math.floor(square / 8);
  const center = 7 - Math.abs(file - 3.5) - Math.abs(rank - 3.5);
  const advance = color === "w" ? rank : 7 - rank;
  if (kind === "K") return 0;
  return (
    center * placementWeight[kind] +
    (revealed ? revealBonus : 0) +
    (revealed && kind === "P" ? advance * 0.07 : 0)
  );
}

function expectedValue(pool: readonly HiddenKind[]) {
  return pool.length
    ? pool.reduce((total, kind) => total + values[kind], 0) / pool.length
    : 0;
}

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

function scorePosition(
  game: Game,
  color: Color,
  levelTwo: boolean,
  revealBonus = 0.12,
  kingGuard = 0,
  hiddenRoleWeight = 0,
): number {
  if (game.result) {
    if (game.result.winner === null) return 0;
    return game.result.winner === color ? 10000 : -10000;
  }
  const check = game.check ? (game.sideToMove === color ? -0.2 : 0.2) : 0;
  let score = material(game.board, color) + check;
  if (levelTwo) {
    for (let square = 0; square < game.board.length; square++) {
      const piece = game.board[square];
      if (piece)
        score +=
          (placement(
            effectiveKind(piece),
            square,
            piece.color,
            piece.revealed,
            revealBonus,
          ) +
            (piece.revealed ? 0 : values[piece.role] * hiddenRoleWeight)) *
          (piece.color === color ? 1 : -1);
    }
  }
  if (levelTwo && kingGuard) {
    for (const [square, piece] of game.board.entries()) {
      if (!piece || effectiveKind(piece) !== "K") continue;
      let guards = 0;
      for (const [otherSquare, ally] of game.board.entries()) {
        if (!ally || ally.color !== piece.color || otherSquare === square)
          continue;
        const file = Math.abs((square % 8) - (otherSquare % 8));
        const rank = Math.abs(
          Math.floor(square / 8) - Math.floor(otherSquare / 8),
        );
        if (file <= 1 && rank <= 1) guards++;
      }
      score +=
        Math.min(guards, 4) * kingGuard * (piece.color === color ? 1 : -1);
    }
  }
  return score;
}

function orderedMoves(game: Game, hiddenRoleWeight = 0) {
  const hidden = { w: [] as HiddenKind[], b: [] as HiddenKind[] };
  for (const piece of game.board) {
    if (piece && !piece.revealed) hidden[piece.color].push(piece.actual);
  }
  const average = { w: expectedValue(hidden.w), b: expectedValue(hidden.b) };
  return legalMoves(game, game.sideToMove)
    .map((move) => {
      const target = game.board[move.captureSquare ?? move.to];
      const capture = target
        ? target.revealed
          ? values[effectiveKind(target)]
          : average[target.color] + values[target.role] * hiddenRoleWeight
        : 0;
      return {
        move,
        priority:
          capture + (game.board[move.from]?.revealed === false ? 0.12 : 0),
      };
    })
    .sort((a, b) => b.priority - a.priority)
    .map(({ move }) => move);
}

function chanceScore(
  game: Game,
  move: Move,
  depth: number,
  expired: () => boolean,
  color: Color,
  stats: SearchStats,
  hybrid = false,
): number | null {
  const exposed = [move.from, move.captureSquare ?? move.to];
  if (move.rook) exposed.push(move.rook.from);
  const unknown = exposed.filter(
    (square) => game.board[square]?.revealed === false,
  );

  // The assignment stores the remaining pool. Swaps enumerate outcomes without
  // replacement while leaving every still-hidden kind out of decision ordering.
  function outcome(board: Board, index: number): number | null {
    if (expired()) return null;
    const square = unknown[index];
    if (square === undefined) {
      stats.decisionNodes++;
      const next = playForSearch({ ...game, board }, move);
      if (!next) return -100000;
      if (depth === 1 || next.result) return scorePosition(next, color, true);
      const maximize = next.sideToMove === color;
      let best = maximize ? -Infinity : Infinity;
      for (const reply of orderedMoves(next)) {
        if (hybrid && expired()) return null;
        const deterministic = hybrid ? playForSearch(next, reply) : null;
        if (hybrid) stats.decisionNodes++;
        const score = hybrid
          ? deterministic && scorePosition(deterministic, color, true)
          : chanceScore(next, reply, depth - 1, expired, color, stats);
        if (score === null) return null;
        best = maximize ? Math.max(best, score) : Math.min(best, score);
      }
      return best;
    }

    stats.chanceNodes++;
    const piece = board[square];
    if (!piece || piece.revealed) throw new Error("Expected a hidden piece");
    const possibilities = new Map<
      HiddenKind,
      { square: number; count: number }
    >();
    for (const [otherSquare, other] of board.entries()) {
      if (
        !other ||
        other.revealed ||
        other.color !== piece.color ||
        unknown.slice(0, index).includes(otherSquare)
      )
        continue;
      const found = possibilities.get(other.actual);
      if (found) found.count++;
      else possibilities.set(other.actual, { square: otherSquare, count: 1 });
    }

    let sum = 0;
    let count = 0;
    for (const kind of ["Q", "R", "B", "N", "P"] as const) {
      const entry = possibilities.get(kind);
      if (!entry) continue;
      const other = board[entry.square]!;
      const assigned = [...board];
      assigned[entry.square] = { ...other, actual: piece.actual };
      assigned[square] = { ...piece, actual: kind };
      const score = outcome(assigned, index + 1);
      if (score === null) return null;
      sum += entry.count * score;
      count += entry.count;
    }
    return sum / count;
  }

  return outcome(game.board, 0);
}

function scoreMove(
  game: Game,
  move: Move,
  expired: () => boolean,
  depth: 1 | 2 | 3 | 4,
  expected: Record<Color, number> | undefined,
  tradeCost = 0,
  revealBonus = 0.12,
  kingGuard = 0,
  ordered = false,
  stats: SearchStats,
  technique?: BotLimits["technique"],
  table?: Map<string, number>,
  hiddenRoleWeight = 0,
): number | null {
  const color = game.sideToMove;
  stats.decisionNodes++;
  const next = playForSearch(game, move);
  if (!next) return -100000;
  const captured = game.board[move.captureSquare ?? move.to];
  // The value of an unknown root capture is known in expectation.
  const adjustment =
    expected && captured && !captured.revealed
      ? expected[captured.color] - values[captured.actual]
      : 0;
  const recaptureCost = (reply: Move) =>
    captured && (reply.captureSquare ?? reply.to) === move.to ? tradeCost : 0;
  const evaluate = (position: Game, exchangeCost = 0) =>
    scorePosition(
      position,
      color,
      !!expected,
      revealBonus,
      kingGuard,
      hiddenRoleWeight,
    ) + (position.result ? 0 : adjustment - exchangeCost);
  const score = evaluate(next);
  if (next.result) return score;
  function search(
    position: Game,
    remainingDepth: number,
    alpha: number,
    beta: number,
    exchangeCost = 0,
    quietDepth = 2,
  ): number | null {
    const quiet = remainingDepth === 0;
    if (
      position.result ||
      (quiet && (technique !== "quiescence" || !quietDepth))
    )
      return evaluate(position, exchangeCost);
    const originalAlpha = alpha;
    const originalBeta = beta;
    // Include the sampled identities and draw state in the cache key.
    const key =
      table &&
      JSON.stringify([
        color,
        adjustment,
        exchangeCost,
        position === next ? move.to : null,
        position === next && captured ? tradeCost : 0,
        remainingDepth,
        position.board,
        position.sideToMove,
        position.rulesVersion,
        position.kingMoved,
        position.enPassant,
        position.quietPly,
        Object.entries(position.repetitionCounts).sort(),
      ]);
    if (key && table) {
      stats.ttProbes++;
      const cached = table.get(key);
      if (cached !== undefined) {
        stats.ttHits++;
        return cached;
      }
    }
    stats.alphaBetaNodes++;
    const maximizing = position.sideToMove === color;
    let best = maximizing ? -Infinity : Infinity;
    if (quiet && !position.check) {
      best = evaluate(position, exchangeCost);
      if (maximizing) alpha = Math.max(alpha, best);
      else beta = Math.min(beta, best);
      if (maximizing ? best >= beta : best <= alpha) {
        stats.alphaBetaCutoffs++;
        return best;
      }
    }
    const moves = ordered
      ? orderedMoves(position, hiddenRoleWeight)
      : legalMoves(position, position.sideToMove);
    for (const reply of moves) {
      if (
        quiet &&
        !position.check &&
        !position.board[reply.captureSquare ?? reply.to]
      )
        continue;
      if (expired()) return null;
      const after = playForSearch(position, reply);
      if (!after) continue;
      stats.decisionNodes++;
      const childCost = position === next ? recaptureCost(reply) : exchangeCost;
      const childDepth = Math.max(0, remainingDepth - 1);
      const childQuiet = quiet ? quietDepth - 1 : quietDepth;
      const bound = maximizing ? alpha : beta;
      let score: number | null;
      if (
        technique === "pvs" &&
        Number.isFinite(best) &&
        Number.isFinite(bound)
      ) {
        score = search(after, childDepth, bound, bound, childCost, childQuiet);
        if (score !== null && score > alpha && score < beta) {
          if (expired()) return null;
          score = search(after, childDepth, alpha, beta, childCost, childQuiet);
        }
      } else {
        score = search(after, childDepth, alpha, beta, childCost, childQuiet);
      }
      if (score === null) return null;
      if (maximizing) {
        best = Math.max(best, score);
        alpha = Math.max(alpha, best);
      } else {
        best = Math.min(best, score);
        beta = Math.min(beta, best);
      }
      if (maximizing ? best >= beta : best <= alpha) {
        stats.alphaBetaCutoffs++;
        break;
      }
      if (best === (maximizing ? 10000 : -10000)) break;
    }
    const result = Number.isFinite(best)
      ? best
      : evaluate(position, exchangeCost);
    if (
      key &&
      table &&
      table.size < 4096 &&
      result > originalAlpha &&
      result < originalBeta
    )
      table.set(key, result);
    return result;
  }
  if (depth > 1) return search(next, depth - 1, -Infinity, Infinity);
  const replies = legalMoves(next, opposite(color));
  const threat = replies.reduce((highest, reply) => {
    const target = next.board[reply.captureSquare ?? reply.to];
    const attacker = next.board[reply.from];
    const captured = target
      ? !target.revealed && expected
        ? expected[target.color] + values[target.role] * hiddenRoleWeight
        : values[target.revealed ? effectiveKind(target) : target.actual]
      : 0;
    const rank = attacker?.color === "w" ? 7 : 0;
    const promotion =
      attacker?.actual === "P" &&
      !(attacker.revealed && attacker.promotedTo) &&
      Math.floor(reply.to / 8) === rank
        ? values.Q - values.P
        : 0;
    return Math.max(highest, captured + promotion + recaptureCost(reply));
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
  const levelTwo = limits.level === 2;
  const hiddenRoleWeight = levelTwo ? (limits.hiddenRoleWeight ?? 0) : 0;
  const revealBonus = limits.variant === "explorer" ? 0.25 : 0.12;
  const kingGuard = limits.variant === "sentinel" ? 0.08 : 0;
  const pools = remaining(view);
  const expected = { w: expectedValue(pools.w), b: expectedValue(pools.b) };
  const quick = view.moves.map(({ from, to, captureSquare }) => {
    const target = view.board[captureSquare ?? to];
    const material = target
      ? target.hidden
        ? expected[target.color] + values[target.role] * hiddenRoleWeight
        : values[target.kind]
      : 0;
    const mover = view.board[from];
    if (!levelTwo || !mover) return material;
    const kind = mover.hidden ? mover.role : mover.kind;
    return (
      material +
      placement(kind, to, mover.color, !mover.hidden, revealBonus) -
      placement(kind, from, mover.color, !mover.hidden, revealBonus) +
      (mover.hidden ? revealBonus - values[mover.role] * hiddenRoleWeight : 0)
    );
  });
  let best = quick.indexOf(Math.max(...quick));
  if (limits.depth === 1 && limits.maxSteps === 0) {
    const candidates = view.moves
      .map((_, index) => index)
      .sort((a, b) => quick[b] - quick[a])
      .slice(0, 5);
    best = candidates[random(candidates.length)];
  }
  const shallowTotals = view.moves.map(() => 0);
  const tacticalTotals = view.moves.map(() => 0);
  let steps = 0;
  const expired = () =>
    limits.now() >= limits.deadline || steps++ >= (limits.maxSteps ?? Infinity);
  const stats: SearchStats = {
    completedDepth: 0,
    decisionNodes: 0,
    chanceNodes: 0,
    alphaBetaCutoffs: 0,
    alphaBetaNodes: 0,
    ttProbes: 0,
    ttHits: 0,
  };
  const finish = (): GameCommand => {
    limits.onSearch?.(stats);
    return { type: "move", move: view.moves[best] };
  };
  const adaptive = limits.search === "adaptive";
  const hiddenCount = adaptive
    ? view.board.filter((piece) => piece?.hidden).length
    : 0;
  const pieceCount = adaptive ? view.board.filter(Boolean).length : 0;
  const kingInCheck = adaptive && view.check;
  const opening = adaptive && hiddenCount >= 16 && !kingInCheck;
  const hybrid =
    limits.search === "hybrid" ||
    (adaptive &&
      !opening &&
      !kingInCheck &&
      hiddenCount >= 4 &&
      view.moves.length <= 24);
  if (limits.search === "expectiminimax" || opening || hybrid) {
    const game = startGame({
      board: sampleBoard(view, pools, hybrid ? random : () => 0),
      sideToMove: view.sideToMove,
      rulesVersion: view.rulesVersion,
      kingMoved: view.kingMoved,
      enPassant: view.enPassant,
    });
    const candidates = view.moves
      .map((_, index) => index)
      .sort((a, b) => quick[b] - quick[a])
      .slice(0, 5);
    const chanceDepth = opening ? 1 : hybrid ? 2 : (limits.depth ?? 2);
    for (let depth = 1; depth <= chanceDepth; depth++) {
      let roundBest = candidates[0];
      let roundScore = -Infinity;
      for (const index of candidates) {
        const score = chanceScore(
          game,
          view.moves[index],
          depth,
          expired,
          view.sideToMove,
          stats,
          hybrid,
        );
        if (score === null) return finish();
        if (score > roundScore) {
          roundBest = index;
          roundScore = score;
        }
      }
      best = roundBest;
      stats.completedDepth = depth;
      candidates.sort((a, b) => Number(b === best) - Number(a === best));
    }
    return finish();
  }

  const table =
    limits.technique === "tt" ? new Map<string, number>() : undefined;
  let hasTacticalRound = false;
  const allMoves = view.moves.map((_, index) => index);
  let tacticalMoves = allMoves;
  function completeRound(
    game: Game,
    depth: 1 | 2 | 3 | 4,
    totals: number[],
    candidates: readonly number[],
  ) {
    const scores: number[] = [];
    // An equal exchange is worth less than keeping the pieces when ahead by less than a pawn.
    const tradeCost =
      levelTwo && material(game.board, game.sideToMove) < values.P
        ? limits.variant === "keeper"
          ? 0.6
          : evenTradeCost
        : 0;
    for (const index of candidates) {
      if (expired()) return false;
      const score = scoreMove(
        game,
        view.moves[index],
        expired,
        depth,
        levelTwo ? expected : undefined,
        tradeCost,
        revealBonus,
        kingGuard,
        limits.search === "ordered" ||
          limits.search === "iterative" ||
          adaptive,
        stats,
        limits.technique,
        table,
        hiddenRoleWeight,
      );
      if (score === null) return false;
      scores.push(score);
    }
    scores.forEach((score, index) => (totals[candidates[index]] += score));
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
      if (!completeRound(game, 1, shallowTotals, allMoves)) break;
      stats.completedDepth = Math.max(stats.completedDepth, 1);
      best = shallowTotals.indexOf(Math.max(...shallowTotals));
      if (levelTwo)
        tacticalMoves = [...allMoves]
          .sort((a, b) => shallowTotals[b] - shallowTotals[a])
          .slice(0, limits.variant === "wide" ? 8 : 5);
    }
    if (limits.depth === 1) break;
    if (!completeRound(game, 2, tacticalTotals, tacticalMoves)) break;
    hasTacticalRound = true;
    stats.completedDepth = 2;
    best = tacticalMoves.reduce((winner, index) =>
      tacticalTotals[index] > tacticalTotals[winner] ? index : winner,
    );
    const adaptiveDepth =
      pieceCount <= 12 && hiddenCount <= 3 && view.moves.length <= 24 ? 4 : 3;
    const maxDepth = adaptive
      ? Math.min(adaptiveDepth, limits.depth ?? 4)
      : (limits.depth ?? (limits.search === "iterative" ? 4 : 2));
    if (maxDepth > 2) {
      let ranked = [...tacticalMoves].sort(
        (a, b) => tacticalTotals[b] - tacticalTotals[a],
      );
      for (const depth of [3, 4] as const) {
        if (depth > maxDepth) break;
        const finalists = ranked.slice(0, depth === 3 ? 3 : 2);
        const scores = view.moves.map(() => 0);
        // Keep the last completed result if a deeper round runs out of time.
        if (!completeRound(game, depth, scores, finalists)) break;
        ranked = finalists.sort((a, b) => scores[b] - scores[a]);
        best = ranked[0];
        stats.completedDepth = depth;
      }
      break;
    }
    if (!pools.w.length && !pools.b.length) break;
  }
  return finish();
}
