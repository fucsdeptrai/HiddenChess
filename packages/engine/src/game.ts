import {
  castleRights,
  effectiveKind,
  isInCheck,
  legalMoves,
  projectBoard,
} from "./index";
import type {
  Board,
  Color,
  HiddenKind,
  Kind,
  Move,
  Position,
  Promotion,
} from "./index";

export const promotionChoices = ["Q", "R", "B", "N"] as const;
export const opposite = (color: Color): Color => (color === "w" ? "b" : "w");

export type Capture = { color: Color; kind: Kind; promotedFromPawn: boolean };
type MoveDetails = Move & {
  color: Color;
  revealed?: Kind;
  rookRevealed?: HiddenKind;
  captured?: Capture;
};
export type PlayedMove = MoveDetails & {
  promotion?: Promotion;
  check: boolean;
  mate: boolean;
};
export type GameResult = {
  winner: Color | null;
  reason: "mate" | "stalemate" | "kings" | "repetition" | "quiet";
};
export type Game = Position & {
  history: readonly PlayedMove[];
  pendingPromotion: MoveDetails | null;
  result: GameResult | null;
  check: boolean;
  quietPly: number;
  repetitionCounts: Readonly<Record<string, number>>;
};
export type GameCommand =
  { type: "move"; move: Move } | { type: "promote"; choice: Promotion };
export type GameResponse =
  | { ok: true; game: Game }
  | {
      ok: false;
      error:
        | "finished"
        | "promotion-required"
        | "invalid-promotion"
        | "illegal-move";
    };

export function positionKey(position: Position): string {
  const base =
    position.sideToMove +
    ":" +
    position.board
      .map((piece) =>
        piece
          ? piece.color + effectiveKind(piece) + (piece.revealed ? "" : "?")
          : ".",
      )
      .join(",");
  if (position.rulesVersion === "up-1") return base;
  const rights = [
    ...castleRights(position, "w"),
    ...castleRights(position, "b"),
  ];
  const passant =
    position.enPassant &&
    legalMoves(position, position.sideToMove).some(
      (move) => move.captureSquare !== undefined,
    )
      ? position.enPassant.to
      : "";
  return `${base}:${rights.join(",")}:${passant}`;
}

function evaluate(position: Position, repeated: number, quietPly: number) {
  const check = isInCheck(position.board, position.sideToMove);
  let result: GameResult | null = null;
  if (!legalMoves(position, position.sideToMove).length) {
    result = check
      ? { winner: opposite(position.sideToMove), reason: "mate" }
      : { winner: null, reason: "stalemate" };
  } else if (position.board.filter(Boolean).length === 2) {
    result = { winner: null, reason: "kings" };
  } else if (repeated >= 3) {
    result = { winner: null, reason: "repetition" };
  } else if (quietPly >= 100) {
    result = { winner: null, reason: "quiet" };
  }
  return { check, result };
}

export function startGame(position: Position): Game {
  return {
    ...position,
    history: [],
    pendingPromotion: null,
    quietPly: 0,
    repetitionCounts: { [positionKey(position)]: 1 },
    ...evaluate(position, 1, 0),
  };
}

function complete(
  game: Game,
  board: Board,
  details: MoveDetails,
  promotion?: Promotion,
): GameResponse {
  const next = { ...game, board, sideToMove: opposite(game.sideToMove) };
  const key = positionKey(next);
  const repeated = (game.repetitionCounts[key] ?? 0) + 1;
  const moved = board[details.to];
  const resetQuiet =
    details.captured ||
    details.revealed ||
    details.rookRevealed ||
    promotion ||
    (moved && effectiveKind(moved) === "P");
  const quietPly = resetQuiet ? 0 : game.quietPly + 1;
  const { check, result } = evaluate(next, repeated, quietPly);
  return {
    ok: true,
    game: {
      ...next,
      quietPly,
      repetitionCounts: { ...game.repetitionCounts, [key]: repeated },
      pendingPromotion: null,
      check,
      result,
      history: [
        ...game.history,
        {
          ...details,
          ...(promotion ? { promotion } : {}),
          check,
          mate: result?.reason === "mate",
        },
      ],
    },
  };
}

export function applyMove(game: Game, move: Move): GameResponse {
  if (game.result) return { ok: false, error: "finished" };
  if (game.pendingPromotion) return { ok: false, error: "promotion-required" };
  const { from, to } = move;
  const moving = game.board[from];
  const legal = legalMoves(game, game.sideToMove).find(
    (candidate) => candidate.from === from && candidate.to === to,
  );
  if (!moving || !legal) return { ok: false, error: "illegal-move" };

  const board = [...game.board];
  const taken = board[legal.captureSquare ?? to];
  const rook = legal.rook && board[legal.rook.from];
  const details: MoveDetails = {
    ...legal,
    color: moving.color,
    ...(!moving.revealed ? { revealed: moving.actual } : {}),
    ...(rook && !rook.revealed ? { rookRevealed: rook.actual } : {}),
    ...(taken
      ? {
          captured: {
            color: taken.color,
            kind: taken.revealed ? effectiveKind(taken) : taken.actual,
            promotedFromPawn: taken.revealed && Boolean(taken.promotedTo),
          },
        }
      : {}),
  };
  board[from] = null;
  if (legal.captureSquare !== undefined) board[legal.captureSquare] = null;
  board[to] = { ...moving, revealed: true };
  if (legal.rook && rook) {
    board[legal.rook.from] = null;
    board[legal.rook.to] = { ...rook, revealed: true };
  }
  if (game.rulesVersion === "up-2") {
    game = {
      ...game,
      kingMoved:
        effectiveKind(moving) === "K"
          ? { ...game.kingMoved, [moving.color]: true }
          : game.kingMoved,
      enPassant:
        Math.abs(to - from) === 16 &&
        effectiveKind(moving) === "P" &&
        effectiveKind(board[to]) === "P"
          ? { to: (from + to) / 2, captureSquare: to }
          : undefined,
    };
  }
  const promotionRank = moving.color === "w" ? 7 : 0;
  if (
    moving.actual === "P" &&
    !(moving.revealed && moving.promotedTo) &&
    Math.floor(to / 8) === promotionRank
  ) {
    return {
      ok: true,
      game: { ...game, board, pendingPromotion: details, check: false },
    };
  }
  return complete(game, board, details);
}

export function promote(game: Game, choice: Promotion): GameResponse {
  if (game.result) return { ok: false, error: "finished" };
  const pending = game.pendingPromotion;
  const piece = pending && game.board[pending.to];
  if (!pending || !piece?.revealed || !promotionChoices.includes(choice)) {
    return { ok: false, error: "invalid-promotion" };
  }
  const board = [...game.board];
  board[pending.to] = { ...piece, promotedTo: choice };
  return complete(game, board, pending, choice);
}

export function replay(
  initial: Position,
  commands: readonly GameCommand[],
): Game[] {
  const frames = [startGame(initial)];
  for (const command of commands) {
    const current = frames[frames.length - 1];
    const next =
      command.type === "move"
        ? applyMove(current, command.move)
        : promote(current, command.choice);
    if (!next.ok) throw new Error(`Lệnh phát lại không hợp lệ: ${next.error}`);
    frames.push(next.game);
  }
  return frames;
}

export function gameView(game: Game) {
  return {
    rulesVersion: game.rulesVersion,
    kingMoved: game.kingMoved,
    enPassant: game.enPassant,
    board: projectBoard(game.board),
    promotedPawns: game.board.flatMap((piece, square) =>
      piece?.revealed && piece.promotedTo ? [square] : [],
    ),
    sideToMove: game.sideToMove,
    history: game.history,
    pendingPromotion: game.pendingPromotion,
    result: game.result,
    check: game.check,
    moves:
      game.result || game.pendingPromotion
        ? []
        : legalMoves(game, game.sideToMove),
  };
}

export function publicReplay(
  initial: Position,
  commands: readonly GameCommand[],
) {
  return replay(initial, commands).map(gameView);
}
