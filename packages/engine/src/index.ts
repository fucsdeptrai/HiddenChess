export type Color = "w" | "b";
export type Kind = "K" | HiddenKind;
export type HiddenKind = "Q" | "R" | "B" | "N" | "P";
export type Promotion = Exclude<HiddenKind, "P">;
export type Square = number;

type PieceIdentity = {
  readonly id: string;
  readonly color: Color;
  readonly home: Square;
};

export type Piece = PieceIdentity &
  (
    | {
        readonly role: HiddenKind;
        readonly actual: HiddenKind;
        readonly revealed: false;
      }
    | {
        readonly role: Kind;
        readonly actual: Kind;
        readonly revealed: true;
        readonly promotedTo?: Promotion;
      }
  );

export type SeenPiece = PieceIdentity &
  (
    | { readonly hidden: true; readonly role: HiddenKind }
    | { readonly hidden: false; readonly kind: Kind }
  );

export type Board = readonly (Piece | null)[];
export type Position = {
  readonly rulesVersion: "up-1" | "up-2" | "up-3";
  readonly kingMoved?: Partial<Record<Color, true>>;
  readonly enPassant?: { readonly to: Square; readonly captureSquare: Square };
  readonly board: Board;
  readonly sideToMove: Color;
};

export type RandomInt = (exclusiveMax: number) => number;

const files = "abcdefgh";
const backRank = ["R", "N", "B", "Q", "K", "B", "N", "R"] as const;
const bag: readonly HiddenKind[] = [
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

export function isSquare(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < 64;
}

export function formatSquare(square: Square): string {
  if (!isSquare(square)) throw new RangeError("Chỉ số ô nằm ngoài bàn.");
  return files[square % 8] + (Math.floor(square / 8) + 1);
}

export function parseSquare(name: string): Square | null {
  if (!/^[a-h][1-8]$/.test(name) || name.length !== 2) return null;
  return (Number(name[1]) - 1) * 8 + files.indexOf(name[0]);
}

function shuffleBag(randomInt: RandomInt): HiddenKind[] {
  const shuffled = [...bag];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = randomInt(index + 1);
    if (!Number.isInteger(other) || other < 0 || other > index) {
      throw new RangeError("Nguồn ngẫu nhiên trả về chỉ số ngoài phạm vi.");
    }
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

export function createGame(randomInt: RandomInt): Position {
  const board = Array<Piece | null>(64).fill(null);
  for (const color of ["w", "b"] as const) {
    const shuffled = shuffleBag(randomInt);
    const back = color === "w" ? 0 : 56;
    const pawns = color === "w" ? 8 : 48;
    let next = 0;
    for (const rankStart of [back, pawns]) {
      for (let file = 0; file < 8; file++) {
        const home = rankStart + file;
        const identity = { id: formatSquare(home), color, home };
        const role = rankStart === back ? backRank[file] : "P";
        board[home] =
          role === "K"
            ? { ...identity, role, actual: "K", revealed: true }
            : { ...identity, role, actual: shuffled[next++], revealed: false };
      }
    }
  }
  return { rulesVersion: "up-3", board, sideToMove: "w" };
}

export function effectiveKind(piece: Piece): Kind {
  return piece.revealed ? (piece.promotedTo ?? piece.actual) : piece.role;
}

export function projectBoard(board: Board): readonly (SeenPiece | null)[] {
  return board.map((piece) => {
    if (!piece) return null;
    const identity = { id: piece.id, color: piece.color, home: piece.home };
    return piece.revealed
      ? { ...identity, hidden: false, kind: effectiveKind(piece) }
      : { ...identity, hidden: true, role: piece.role };
  });
}

export type Move = {
  readonly from: Square;
  readonly to: Square;
  readonly captureSquare?: Square;
  readonly rook?: { readonly from: Square; readonly to: Square };
};

const straight = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const diagonal = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;
const adjacent = [...straight, ...diagonal];
const knight = [
  [1, 2],
  [2, 1],
  [-1, 2],
  [-2, 1],
  [1, -2],
  [2, -1],
  [-1, -2],
  [-2, -1],
] as const;

function offsetSquare(from: Square, dx: number, dy: number): Square | null {
  const file = (from % 8) + dx;
  const rank = Math.floor(from / 8) + dy;
  return file >= 0 && file < 8 && rank >= 0 && rank < 8
    ? rank * 8 + file
    : null;
}

function* controlledSquares(
  board: Board,
  from: Square,
  piece: Piece,
): Iterable<Square> {
  const kind = effectiveKind(piece);
  if (kind === "P") {
    const forward = piece.color === "w" ? 1 : -1;
    for (const dx of [-1, 1]) {
      const to = offsetSquare(from, dx, forward);
      if (to !== null) yield to;
    }
    return;
  }

  const directions =
    kind === "B"
      ? diagonal
      : kind === "R"
        ? straight
        : kind === "N"
          ? knight
          : adjacent;
  const reach = kind === "K" || kind === "N" ? 1 : 7;
  for (const [dx, dy] of directions) {
    for (let step = 1; step <= reach; step++) {
      const to = offsetSquare(from, dx * step, dy * step);
      if (to === null) break;
      yield to;
      if (board[to]) break;
    }
  }
}

export function attacks(board: Board, color: Color): ReadonlySet<Square> {
  const squares = new Set<Square>();
  for (const [from, piece] of board.entries()) {
    if (piece?.color !== color) continue;
    for (const to of controlledSquares(board, from, piece)) squares.add(to);
  }
  return squares;
}

export function isInCheck(board: Board, color: Color): boolean {
  const king = board.findIndex(
    (piece) => piece?.color === color && effectiveKind(piece) === "K",
  );
  if (king === -1) throw new Error("Thiếu Vua của bên cần kiểm tra chiếu.");
  return attacks(board, color === "w" ? "b" : "w").has(king);
}

function* candidateSquares(
  board: Board,
  from: Square,
  piece: Piece,
  rulesVersion: Position["rulesVersion"],
): Iterable<Square> {
  const pawn = effectiveKind(piece) === "P";
  for (const to of controlledSquares(board, from, piece)) {
    const target = board[to];
    if (
      target &&
      (target.color === piece.color || effectiveKind(target) === "K")
    )
      continue;
    if (!pawn || target) yield to;
  }
  if (!pawn) return;

  const forward = piece.color === "w" ? 1 : -1;
  const one = offsetSquare(from, 0, forward);
  if (one === null || board[one]) return;
  yield one;

  const startingRank = piece.color === "w" ? 1 : 6;
  const homeRank = piece.color === "w" ? 0 : 7;
  const rank = Math.floor(from / 8);
  if (
    rank === startingRank ||
    (rulesVersion === "up-3" && piece.revealed && rank === homeRank)
  ) {
    const two = one + 8 * forward;
    if (!board[two]) yield two;
  }
}

// Only public piece roles and movement history determine castling rights.
export function castleRights(position: Position, color: Color): Square[] {
  if (position.rulesVersion === "up-1" || position.kingMoved?.[color])
    return [];
  const base = color === "w" ? 0 : 56;
  const king = position.board[base + 4];
  if (king?.color !== color || !king.revealed || king.actual !== "K") return [];
  return [base, base + 7].filter((corner) => {
    const rook = position.board[corner];
    return (
      rook?.color === color &&
      rook.home === corner &&
      !rook.revealed &&
      rook.role === "R"
    );
  });
}

export function legalMoves(position: Position, color: Color): Move[] {
  const moves: Move[] = [];
  const board = position.board;
  const simulated = [...board];
  const enPassant =
    position.rulesVersion !== "up-1" && position.sideToMove === color
      ? position.enPassant
      : undefined;
  for (const [from, piece] of board.entries()) {
    if (piece?.color !== color) continue;
    for (const to of candidateSquares(
      board,
      from,
      piece,
      position.rulesVersion,
    )) {
      simulated[from] = null;
      simulated[to] = piece;
      if (!isInCheck(simulated, color)) moves.push({ from, to });
      simulated[from] = piece;
      simulated[to] = board[to];
    }
    if (enPassant && effectiveKind(piece) === "P") {
      const { to, captureSquare } = enPassant;
      const captured = board[captureSquare];
      if (
        !board[to] &&
        captured?.color !== color &&
        captured?.revealed &&
        effectiveKind(captured) === "P" &&
        [...controlledSquares(board, from, piece)].includes(to)
      ) {
        simulated[from] = null;
        simulated[to] = piece;
        simulated[captureSquare] = null;
        if (!isInCheck(simulated, color))
          moves.push({ from, to, captureSquare });
        simulated[from] = piece;
        simulated[to] = null;
        simulated[captureSquare] = captured;
      }
    }
  }

  const from = color === "w" ? 4 : 60;
  for (const corner of castleRights(position, color)) {
    const step = corner < from ? -1 : 1;
    const cross = from + step;
    const to = cross + step;
    if (
      board
        .slice(Math.min(from, corner) + 1, Math.max(from, corner))
        .some(Boolean) ||
      isInCheck(board, color)
    )
      continue;
    simulated[from] = null;
    simulated[cross] = board[from];
    const crossesCheck = isInCheck(simulated, color);
    simulated[cross] = board[corner];
    simulated[corner] = null;
    simulated[to] = board[from];
    if (!crossesCheck && !isInCheck(simulated, color)) {
      moves.push({ from, to, rook: { from: corner, to: cross } });
    }
    simulated[from] = board[from];
    simulated[cross] = null;
    simulated[corner] = board[corner];
    simulated[to] = null;
  }
  return moves;
}

/**
 * Nước đi hợp lệ của một bên dựng từ bàn đã chiếu cho cả hai người xem.
 * Cách đi chỉ phụ thuộc vai trò công khai của quân úp, nên danh tính ẩn
 * được thay bằng chính vai trò đó. Dùng để gợi ý nước đi trước.
 */
export function premoveMoves(
  board: readonly (SeenPiece | null)[],
  color: Color,
  rulesVersion: Position["rulesVersion"] = "up-1",
): Move[] {
  const pieces: (Piece | null)[] = board.map((seen) => {
    if (!seen) return null;
    const identity = { id: seen.id, color: seen.color, home: seen.home };
    return seen.hidden
      ? {
          ...identity,
          role: seen.role,
          actual: seen.role,
          revealed: false as const,
        }
      : {
          ...identity,
          role: seen.kind,
          actual: seen.kind,
          revealed: true as const,
        };
  });
  return legalMoves(
    {
      board: pieces,
      sideToMove: color,
      rulesVersion,
      kingMoved: { w: true, b: true },
    },
    color,
  );
}
