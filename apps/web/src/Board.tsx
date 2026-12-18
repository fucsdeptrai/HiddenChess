import { useEffect, useRef, useState } from "react";
import type {
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  SyntheticEvent,
} from "react";
import { formatSquare } from "@hidden-chess/engine";
import type {
  Color,
  Kind,
  Move,
  Promotion,
  SeenPiece,
} from "@hidden-chess/engine";
import "./style.css";

export const names: Record<Kind, string> = {
  K: "Vua",
  Q: "Hậu",
  R: "Xe",
  B: "Tượng",
  N: "Mã",
  P: "Tốt",
};
export const colorName = (color: Color) => (color === "w" ? "Trắng" : "Đen");

function asset(kind: Kind | string, covered: boolean) {
  return kind === "B" && !covered ? "Bishop" : kind;
}

const pieceOrigin = import.meta.env.VITE_PIECE_ORIGIN ?? "";
const unavailable = new Set<string>();

function pieceUrl(color: Color, kind: string) {
  const path = `/pieces/${color}-${kind}.svg`;
  return unavailable.has(path) ? path : pieceOrigin + path;
}

function fallback(image: HTMLImageElement) {
  if (!pieceOrigin || !image.src.startsWith(pieceOrigin + "/pieces/")) return;
  const path = new URL(image.src).pathname;
  unavailable.add(path);
  image.src = path;
}

function onPieceError(event: SyntheticEvent<HTMLImageElement>) {
  fallback(event.currentTarget);
}

export function PieceImage({
  color,
  kind,
  size,
  covered = false,
}: {
  color: Color;
  kind: Kind | string;
  size?: number;
  covered?: boolean;
}) {
  return (
    <img
      src={pieceUrl(color, asset(kind, covered))}
      onError={onPieceError}
      alt=""
      width={size}
      height={size}
      draggable={false}
    />
  );
}

type Props = {
  board: readonly (SeenPiece | null)[];
  moves: readonly Move[];
  premoves?: readonly Move[];
  premove?: Move | null;
  orientation: Color;
  last?: Move;
  checked?: Color;
  skin?: string;
  play: (move: Move) => void;
  promotion?: {
    to: number;
    color: Color;
    choose: (kind: Promotion) => void;
    disabled?: boolean;
  };
  queuePremove?: (move: Move) => void;
};

export function Board({
  board,
  moves,
  premoves,
  premove,
  orientation,
  last,
  checked,
  skin = "A",
  play,
  queuePremove,
  promotion,
}: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const [grab, setGrab] = useState<{
    from: number;
    x: number;
    y: number;
    size: number;
  } | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const doc = boardRef.current?.ownerDocument;
    if (!doc) return;
    // Warm the board iframe's image cache without revealing any hidden piece.
    for (const color of ["w", "b"] as const) {
      for (const kind of ["P", "R", "N", "Bishop", "Q"]) {
        const image = doc.createElement("img");
        image.onerror = () => fallback(image);
        image.src = pieceUrl(color, kind);
      }
    }
  }, []);
  const pointer = useRef<{
    from: number;
    id: number;
    x: number;
    y: number;
    size: number;
    moved: boolean;
  } | null>(null);
  // Chưa tới lượt thì `premoves` bật chế độ xếp nước đi trước.
  const premoving = premoves !== undefined;
  const candidates = premoves ?? moves;
  const order = Array.from({ length: 64 }, (_, index) =>
    orientation === "w"
      ? (7 - Math.floor(index / 8)) * 8 + (index % 8)
      : Math.floor(index / 8) * 8 + 7 - (index % 8),
  );
  const promotionIndex = promotion ? order.indexOf(promotion.to) : -1;
  const promotionMenu = useRef<HTMLDivElement>(null);
  const promotionDisabled = promotion?.disabled;
  useEffect(() => {
    if (promotionIndex >= 0 && !promotionDisabled)
      promotionMenu.current
        ?.querySelector("button")
        ?.focus({ preventScroll: true });
  }, [promotionIndex, promotionDisabled]);
  const targets = candidates
    .filter((move) => move.from === selected)
    .map((move) => move.to);
  const selectedPiece = selected === null ? null : board[selected];
  function commit(move: Move) {
    setSelected(null);
    if (premoving) queuePremove?.(move);
    else play(move);
  }
  function select(to: number) {
    if (selected === to) setSelected(null);
    else if (selected !== null && targets.includes(to)) {
      commit({ from: selected, to });
    } else {
      setSelected(candidates.some((move) => move.from === to) ? to : null);
    }
  }
  function keyboard(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offset = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[
      event.key
    ];
    if (event.key === "Escape") {
      setSelected(null);
      return;
    }
    if (offset === undefined) return;
    event.preventDefault();
    const target = index + offset;
    if (
      target < 0 ||
      target >= 64 ||
      (Math.abs(offset) === 1 &&
        Math.floor(index / 8) !== Math.floor(target / 8))
    )
      return;
    buttons.current[target]?.focus();
  }
  function finish(event: ReactPointerEvent<HTMLDivElement>) {
    const start = pointer.current;
    pointer.current = null;
    setGrab(null);
    if (!start || start.id !== event.pointerId || !start.moved) return;
    const square = event.currentTarget.ownerDocument
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLButtonElement>("[data-square]");
    const value = square?.dataset.square;
    if (value === undefined) {
      setSelected(null);
      return;
    }
    const move = candidates.find(
      ({ from, to }) => from === start.from && to === Number(value),
    );
    if (move) commit(move);
    else setSelected(null);
  }
  useEffect(() => {
    const doc = boardRef.current?.ownerDocument;
    if (!doc) return;
    const move = (event: PointerEvent) => {
      const start = pointer.current;
      if (!start || start.id !== event.pointerId) return;
      if (
        !start.moved &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) < 4
      )
        return;
      if (!start.moved) {
        start.moved = true;
        setSelected(start.from);
      }
      setGrab({
        from: start.from,
        x: event.clientX,
        y: event.clientY,
        size: start.size,
      });
    };
    const reset = () => {
      pointer.current = null;
      setGrab(null);
    };
    doc.addEventListener("pointermove", move);
    doc.addEventListener("pointerup", reset);
    doc.addEventListener("pointercancel", reset);
    return () => {
      doc.removeEventListener("pointermove", move);
      doc.removeEventListener("pointerup", reset);
      doc.removeEventListener("pointercancel", reset);
    };
  }, []);
  const note = selectedPiece?.hidden
    ? `Đang đi như ${names[selectedPiece.role]}`
    : premove
      ? `Nước đi trước: ${formatSquare(premove.from)} → ${formatSquare(premove.to)}`
      : premoving
        ? "Chưa tới lượt: chạm hoặc kéo quân để xếp nước đi trước"
        : "";
  return (
    <>
      <div
        ref={boardRef}
        className="board"
        aria-label="Bàn cờ"
        onPointerUp={finish}
        onPointerCancel={() => {
          pointer.current = null;
          setGrab(null);
        }}
      >
        {order.map((square, index) => {
          const piece = board[square];
          const coordinate = formatSquare(square);
          const target = targets.includes(square);
          const active = selected === square;
          const marked =
            last?.from === square ||
            last?.to === square ||
            last?.rook?.from === square ||
            last?.rook?.to === square ||
            last?.captureSquare === square;
          const queuedFrom = premove?.from === square;
          const queuedTo = premove?.to === square;
          const dark = ((square % 8) + Math.floor(square / 8)) % 2 === 0;
          const inCheck =
            piece &&
            !piece.hidden &&
            piece.kind === "K" &&
            piece.color === checked;
          const label = piece
            ? `${coordinate}, ${piece.hidden ? "quân úp, đi như " + names[piece.role] : names[piece.kind]} ${colorName(piece.color)}`
            : `${coordinate}, ô trống`;
          const targetLabel = premoving
            ? ", đích nước đi trước"
            : ", đích hợp lệ";
          return (
            <button
              key={square}
              type="button"
              data-square={square}
              className={[
                "square",
                dark ? "dark" : "light",
                active ? "selected" : "",
                marked ? "last" : "",
                queuedFrom ? "premove-from" : "",
                queuedTo ? "premove-to" : "",
                grab?.from === square ? "dragging" : "",
                inCheck ? "in-check" : "",
              ].join(" ")}
              aria-label={target ? label + targetLabel : label}
              aria-pressed={active}
              tabIndex={index === focusIndex ? 0 : -1}
              ref={(button) => {
                buttons.current[index] = button;
              }}
              onFocus={() => setFocusIndex(index)}
              onKeyDown={(event) => keyboard(event, index)}
              onClick={() => select(square)}
              onPointerDown={(event) => {
                if (!candidates.some((move) => move.from === square)) return;
                pointer.current = {
                  from: square,
                  id: event.pointerId,
                  x: event.clientX,
                  y: event.clientY,
                  size: event.currentTarget.getBoundingClientRect().width,
                  moved: false,
                };
              }}
            >
              {index % 8 === 0 && (
                <span className="rank" aria-hidden="true">
                  {coordinate[1]}
                </span>
              )}
              {index >= 56 && (
                <span className="file" aria-hidden="true">
                  {coordinate[0]}
                </span>
              )}
              {piece && grab?.from !== square && (
                <PieceImage
                  color={piece.color}
                  kind={piece.hidden ? skin : piece.kind}
                  covered={piece.hidden}
                />
              )}
              {target && (
                <span
                  aria-hidden="true"
                  className={
                    piece ||
                    moves.some(
                      (move) =>
                        move.from === selected &&
                        move.to === square &&
                        move.captureSquare !== undefined,
                    )
                      ? "capture"
                      : "target"
                  }
                />
              )}
            </button>
          );
        })}
        {promotion && promotionIndex >= 0 && (
          <div
            ref={promotionMenu}
            className="promotion-menu"
            role="group"
            aria-label="Chọn phong cấp"
            style={{
              left: `${(promotionIndex % 8) * 12.5}%`,
              ...(promotionIndex < 8 ? { top: 0 } : { bottom: 0 }),
            }}
          >
            {(promotionIndex < 8
              ? (["Q", "N", "R", "B"] as const)
              : (["B", "R", "N", "Q"] as const)
            ).map((kind) => (
              <button
                type="button"
                key={kind}
                aria-label={names[kind]}
                title={names[kind]}
                disabled={promotion.disabled}
                onClick={() => promotion.choose(kind)}
              >
                <PieceImage color={promotion.color} kind={kind} />
              </button>
            ))}
          </div>
        )}
        {grab &&
          (() => {
            const piece = board[grab.from];
            if (!piece) return null;
            const kind = piece.hidden ? skin : piece.kind;
            return (
              <img
                className="drag-piece"
                src={pieceUrl(piece.color, asset(kind, piece.hidden))}
                onError={onPieceError}
                alt=""
                draggable={false}
                style={{
                  left: grab.x,
                  top: grab.y,
                  width: grab.size * 0.88,
                  height: grab.size * 0.88,
                }}
              />
            );
          })()}
      </div>
      <p className="square-note" aria-live="polite">
        {note}
      </p>
    </>
  );
}
