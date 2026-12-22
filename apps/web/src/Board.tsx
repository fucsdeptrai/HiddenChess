import { tr } from "./language";
import { QueenStrikeEffect } from "./QueenStrikeEffect";
import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  K: tr("Vua", "King"),
  Q: tr("Hậu", "Queen"),
  R: tr("Xe", "Rook"),
  B: tr("Tượng", "Bishop"),
  N: tr("Mã", "Knight"),
  P: tr("Tốt", "Pawn"),
};
export const colorName = (color: Color) =>
  color === "w" ? tr("Trắng", "White") : tr("Đen", "Black");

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
  prepareSound?: () => void;
  queenImpact?: () => void;
  gameId: string;
  live: boolean;
  ply: number;
  preview?: Move;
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
  cancelPremove?: () => void;
};

export function Board({
  prepareSound,
  queenImpact,
  board: confirmed,
  preview,
  gameId,
  live,
  ply,
  moves,
  premoves,
  premove,
  orientation,
  last,
  checked,
  skin = "A",
  play,
  queuePremove,
  cancelPremove,
  promotion,
}: Props) {
  let board = confirmed;
  if (preview) {
    const copy = [...confirmed];
    for (const m of [preview, preview.rook]) {
      if (!m) continue;
      copy[m.to] = copy[m.from]!;
      copy[m.from] = null;
    }
    if (preview.captureSquare !== undefined) copy[preview.captureSquare] = null;
    board = copy;
  }
  const dragged = useRef<Move | null>(null);
  const previous = useRef<{
    board: Props["board"];
    gameId: string;
    live: boolean;
    ply: number;
    orientation: Color;
    preview?: Move;
  } | null>(null);
  const stop = useRef<() => void>(() => {});
  const [strike, setStrike] = useState<{
    square: number;
    id: string;
    anticipation: Animation;
    skipTravel: boolean;
  } | null>(null);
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
        void image.decode().catch(() => {});
      }
    }
  }, []);
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = { board, gameId, live, ply, orientation, preview };
    const root = boardRef.current;
    if (!old || !root) return;
    if (
      !live ||
      !old.live ||
      old.orientation !== orientation ||
      (old.gameId !== gameId && old.gameId !== "preview") ||
      ply < old.ply ||
      ply > old.ply + 1
    ) {
      stop.current();
      setStrike(null);
      dragged.current = null;
      setSelected(null);
      return;
    }
    const move = preview ?? last;
    const ack = !!old.preview && !preview;
    if (!move || (preview && preview === old.preview)) return;
    if (
      ack &&
      (old.preview?.from !== move.from ||
        old.preview.to !== move.to ||
        !confirmed[move.to])
    ) {
      stop.current();
      return;
    }
    const priorTarget = old.board[move.to];
    const newTarget = board[move.to];
    const promoted =
      !preview &&
      ply === old.ply + 1 &&
      !old.board[move.from] &&
      !board[move.from] &&
      priorTarget?.hidden === false &&
      priorTarget.kind === "P" &&
      newTarget?.hidden === false &&
      newTarget.kind === "Q" &&
      priorTarget.id === newTarget.id;
    if (
      !ack &&
      !promoted &&
      (!old.board[move.from] || board[move.from] || !board[move.to])
    )
      return;
    const drop =
      dragged.current?.from === move.from && dragged.current.to === move.to;
    dragged.current = null;
    const window = root.ownerDocument.defaultView;
    const reduced = window?.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const animations: Animation[] = [];
    const square = (n: number) =>
      root.querySelector<HTMLButtonElement>(`[data-square="${n}"]`)!;
    function animate(
      el: Element,
      frames: Keyframe[],
      duration: number,
      delay = 0,
    ) {
      return el.animate(frames, {
        duration,
        delay,
        fill: "backwards",
        easing: "ease-out",
      });
    }
    function ghost(
      n: number,
      piece: SeenPiece,
      frames: Keyframe[],
      duration: number,
    ) {
      const cell = square(n);
      const img = cell.ownerDocument.createElement("span");
      const url = pieceUrl(
        piece.color,
        asset(piece.hidden ? skin : piece.kind, piece.hidden),
      );
      img.style.cssText =
        "position:absolute;inset:6%;pointer-events:none;z-index:4";
      img.style.background = `center/contain no-repeat url("${url}")`;
      cell.append(img);
      const a = animate(img, frames, duration);
      a.onfinish = a.oncancel = () => img.remove();
      return a;
    }
    for (const m of [move, move.rook]) {
      if (!m) continue;
      const before = old.board[ack || promoted ? m.to : m.from],
        after = board[m.to];
      const target = square(m.to),
        img = target.querySelector("img");
      if (!before || !after || !img) continue;
      const source = square(m.from);
      // The confirmed sprite replaces the preview in the same element.
      // Read its current position before canceling the preview animation.
      const timing = ack
        ? img.getAnimations()[0]?.effect?.getComputedTiming()
        : undefined;
      const remaining =
        typeof timing?.localTime === "number" &&
        typeof timing.endTime === "number"
          ? Math.max(0, timing.endTime - timing.localTime)
          : 0;
      const travel = ack
        ? remaining
        : drop && m === move
          ? 30
          : before.hidden
            ? 70
            : 55;
      const start = ack
        ? (travel && window?.getComputedStyle(img).transform) || "none"
        : drop && m === move
          ? "scale(1.08)"
          : `translate(${source.offsetLeft - target.offsetLeft}px,${source.offsetTop - target.offsetTop}px)`;
      const flip = before.hidden && !after.hidden;
      if (
        !preview &&
        !after.hidden &&
        after.kind === "Q" &&
        (flip || promoted || (!before.hidden && before.kind === "P"))
      ) {
        if (reduced) {
          queenImpact?.();
          continue;
        }
        const skipTravel = ack && !travel;
        const anticipation = ghost(
          m.to,
          before,
          [
            { transform: promoted ? "none" : start },
            ...(!skipTravel ? [{ transform: "none", offset: 0.5 }] : []),
            flip
              ? { transform: "perspective(300px) rotateY(90deg)" }
              : { transform: "scale(.96)", opacity: 0 },
          ],
          skipTravel ? 35 : 70,
        );
        setStrike({
          square: m.to,
          id: after.id,
          anticipation,
          skipTravel,
        });
      } else if (reduced) {
        continue;
      } else if (flip) {
        const halfFlip = 25;
        const turnAt = Math.max(travel / 2, travel - 20);
        const midpoint = turnAt + halfFlip;
        animations.push(
          ghost(
            m.to,
            before,
            [
              ...(turnAt
                ? [
                    { transform: start },
                    { transform: "none", offset: turnAt / midpoint },
                  ]
                : [{ transform: "none" }]),
              { transform: "perspective(300px) rotateY(90deg)" },
            ],
            midpoint,
          ),
        );
        animations.push(
          animate(
            img,
            [
              { transform: "perspective(300px) rotateY(-90deg)" },
              { transform: "none" },
            ],
            halfFlip,
            midpoint,
          ),
        );
      } else if (travel)
        animations.push(
          animate(img, [{ transform: start }, { transform: "none" }], travel),
        );
    }
    const captured = move.captureSquare ?? move.to;
    const victim = old.board[captured];
    if (!reduced && !ack && !promoted && victim)
      animations.push(
        ghost(
          captured,
          victim,
          [{ opacity: 1 }, { opacity: 0, transform: "scale(.5)" }],
          60,
        ),
      );
    const king = root.querySelector(".in-check");
    if (!reduced && king && checked)
      animations.push(
        animate(king, [{ filter: "brightness(1.6)" }, { filter: "none" }], 180),
      );
    stop.current();
    stop.current = () => animations.forEach((a) => a.cancel());
  }, [
    confirmed,
    preview,
    last,
    orientation,
    gameId,
    live,
    ply,
    checked,
    skin,
    queenImpact,
  ]);
  useLayoutEffect(() => () => stop.current(), []);
  const suppressClick = useRef(false);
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
  const strikingPiece = strike && board[strike.square];
  const activeStrike =
    strike && strikingPiece?.id === strike.id && grab?.from !== strike.square
      ? strike
      : null;
  useLayoutEffect(() => () => strike?.anticipation.cancel(), [strike]);
  useLayoutEffect(() => {
    if (strike && !activeStrike) setStrike(null);
  }, [strike, activeStrike]);
  const strikeIndex = activeStrike ? order.indexOf(activeStrike.square) : -1;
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
  function cancelQueuedPremove() {
    if (!premove || !cancelPremove) return false;
    setSelected(null);
    cancelPremove();
    return true;
  }
  function select(to: number) {
    if (selected === to) setSelected(null);
    else if (selected !== null && targets.includes(to)) {
      commit(candidates.find((m) => m.from === selected && m.to === to)!);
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
    if (move) {
      // A click fired after pointerup must not cancel the premove just dragged.
      if (premoving) suppressClick.current = true;
      else dragged.current = move;
      commit(move);
    } else setSelected(null);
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
  const [noteTarget, setNoteTarget] = useState<Element | null>(null);
  useLayoutEffect(() => {
    setNoteTarget(
      boardRef.current?.ownerDocument.querySelector(
        "#game-player .player-detail",
      ) ?? null,
    );
  }, []);
  const note = selectedPiece?.hidden
    ? `${tr("Đang đi như", "Moves as")} ${names[selectedPiece.role]}`
    : premove
      ? `${tr("Nước đi trước:", "Premove:")} ${formatSquare(premove.from)} → ${formatSquare(premove.to)}`
      : premoving && !noteTarget
        ? tr(
            "Chưa tới lượt: chạm hoặc kéo quân để xếp nước đi trước",
            "Tap or drag a piece to queue a premove while you wait",
          )
        : "";
  return (
    <>
      <div
        ref={boardRef}
        className={
          activeStrike?.skipTravel ? "board queen-strike-arrived" : "board"
        }
        aria-label={tr("Bàn cờ", "Chessboard")}
        onContextMenu={(event) => {
          if (cancelQueuedPremove()) event.preventDefault();
        }}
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
          const lastFrom = last?.from === square || last?.rook?.from === square;
          const lastTo =
            last?.to === square ||
            last?.rook?.to === square ||
            last?.captureSquare === square;
          const marked = lastFrom || lastTo;
          const queuedFrom = premove?.from === square;
          const queuedTo = premove?.to === square;
          const dark = ((square % 8) + Math.floor(square / 8)) % 2 === 0;
          const inCheck =
            piece &&
            !piece.hidden &&
            piece.kind === "K" &&
            piece.color === checked;
          const label = piece
            ? `${coordinate}, ${piece.hidden ? tr("quân úp, đi như", "hidden piece, moves as") + " " + names[piece.role] : names[piece.kind]} ${colorName(piece.color)}`
            : `${coordinate}, ${tr("ô trống", "empty")}`;
          const targetLabel = premoving
            ? tr(", đích nước đi trước", ", premove target")
            : tr(", đích hợp lệ", ", legal move");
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
                lastFrom ? "last-from" : "",
                lastTo ? "last-to" : "",
                queuedFrom ? "premove-from" : "",
                queuedTo ? "premove-to" : "",
                grab?.from === square ? "dragging" : "",
                inCheck ? "in-check" : "",
                index === strikeIndex ? "queen-strike-target" : "",
              ].join(" ")}
              aria-label={target ? label + targetLabel : label}
              aria-pressed={active}
              tabIndex={index === focusIndex ? 0 : -1}
              ref={(button) => {
                buttons.current[index] = button;
              }}
              onFocus={() => setFocusIndex(index)}
              onKeyDown={(event) => keyboard(event, index)}
              onClick={(event) => {
                if (
                  event.detail > 0 &&
                  (suppressClick.current || cancelQueuedPremove())
                )
                  return;
                select(square);
              }}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                suppressClick.current = false;
                if (!candidates.some((move) => move.from === square)) return;
                prepareSound?.();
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
        {activeStrike && (
          <QueenStrikeEffect
            key={activeStrike.id}
            index={strikeIndex}
            impact={queenImpact}
            finish={() => setStrike(null)}
          />
        )}
        {promotion && promotionIndex >= 0 && (
          <div
            ref={promotionMenu}
            className="promotion-menu"
            role="group"
            aria-label={tr("Chọn phong cấp", "Choose promotion")}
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
      {noteTarget ? (
        createPortal(
          <span className="player-note" aria-live="polite">
            {note}
          </span>,
          noteTarget,
        )
      ) : (
        <p className="square-note" aria-live="polite">
          {note}
        </p>
      )}
    </>
  );
}
