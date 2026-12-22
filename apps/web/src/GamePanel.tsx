import { tr } from "./language";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Color, Kind } from "@hidden-chess/engine";
import { clockAt, openingDeadline } from "@hidden-chess/match";
import type { View } from "./local";
import { PieceImage, colorName, names } from "./Board";

const resultText = {
  mate: tr("Chiếu hết", "Checkmate"),
  stalemate: tr("Hết nước hợp lệ", "Stalemate"),
  kings: tr("Chỉ còn hai Vua", "Only kings left"),
  repetition: tr("Lặp thế ba lần", "Threefold repetition"),
  quiet: tr("100 nửa nước yên tĩnh", "Fifty-move rule"),
  timeout: tr("Hết giờ", "Time expired"),
  resign: tr("Đầu hàng", "Resign"),
  agreement: tr("Đồng ý hòa", "Draw by agreement"),
  "opening-timeout": tr(
    "Hủy ván vì quá 10 giây chưa đi nước đầu.",
    "Game cancelled. No opening move within 10 seconds.",
  ),
};

export function clockLabel(milliseconds: number) {
  const seconds = Math.ceil(milliseconds / 1000);
  if (milliseconds < 10000)
    return `0:${(Math.ceil(milliseconds / 100) / 10).toFixed(1).padStart(4, "0")}`;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function Player({
  view,
  color,
  offset,
  initialMs,
  gift,
  giftLabel,
  name,
  avatar,
  rating,
  capturedThrough,
  skin = "A",
}: {
  view: View | null;
  color: Color;
  offset?: number;
  initialMs: number;
  gift?: () => void;
  giftLabel?: string;
  name?: string;
  avatar?: ReactNode;
  rating?: number;
  capturedThrough?: number;
  skin?: string;
}) {
  const [, tick] = useState(0);
  const activeClock = view?.clock.active;
  useEffect(() => {
    if (!activeClock) return;
    const timer = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(timer);
  }, [activeClock]);
  const now = offset === undefined ? Date.now() : performance.now() + offset;
  const clock = view && clockAt(view.clock, now);
  const remaining = clock?.remaining[color] ?? initialMs;
  const openingDue = view && openingDeadline(view.clock);
  const active = view ? clock?.active === color : color === "w";
  const openingSeconds =
    openingDue && active
      ? Math.max(0, Math.ceil((openingDue - now) / 1000))
      : null;
  const label =
    name ??
    (view?.mode === "bot"
      ? view.players[color] === "Máy"
        ? tr("Máy", "Bot")
        : tr("Bạn", "You")
      : view && view.mode !== "local"
        ? view.players[color]
        : undefined);
  const status =
    view && !view.result && view.sideToMove === color
      ? view.pendingPromotion
        ? tr(
            `${colorName(color)} chọn phong cấp`,
            `${colorName(color)} to promote`,
          )
        : view.check
          ? tr("Đang bị chiếu", "In check")
          : null
      : null;
  const captures = new Map<Kind | null, { color: Color; count: number }>();
  if (view && capturedThrough !== undefined) {
    const pending =
      capturedThrough === view.history.length ? view.pendingPromotion : null;
    const moves = [
      ...view.history.slice(0, capturedThrough),
      ...(pending ? [pending] : []),
    ];
    for (const move of moves) {
      if (move.color !== color || !move.captured) continue;
      const { kind, color: capturedColor } = move.captured;
      const group = captures.get(kind);
      if (group) group.count++;
      else captures.set(kind, { color: capturedColor, count: 1 });
    }
  }
  return (
    <div className="player" data-color={color}>
      <span className="player-identity">
        {avatar ?? <PieceImage color={color} kind="K" size={30} />}
        <span className="player-name">
          <strong>{label ?? colorName(color)}</strong>
        </span>
        {rating != null && (
          <small className="player-rating" aria-label={`Elo ${rating}`}>
            {rating}
          </small>
        )}
      </span>
      <div className="actions">
        {gift && (
          <button
            onClick={gift}
            aria-label={
              giftLabel ??
              tr(
                `Tặng ${colorName(color)} 15 giây`,
                `Give ${colorName(color)} 15 seconds`,
              )
            }
            title={tr("+15 giây", "+15 seconds")}
          >
            +15s
          </button>
        )}
        <div className="player-timer">
          <time
            className={active ? "clock active" : "clock"}
            aria-label={
              active ? tr("Đồng hồ đang chạy", "Running clock") : undefined
            }
          >
            {clockLabel(remaining)}
          </time>
        </div>
      </div>
      <span className="player-detail">
        {captures.size > 0 && (
          <span
            className="captured-pieces"
            role="group"
            aria-label={tr("Quân đã ăn", "Captured pieces")}
          >
            {Array.from(captures, ([kind, { color, count }]) => {
              const name = kind ? names[kind] : tr("Quân úp", "Hidden piece");
              const label = count > 1 ? `${name} ×${count}` : name;
              return (
                <span
                  key={kind ?? "A"}
                  role="img"
                  aria-label={label}
                  title={label}
                >
                  <PieceImage
                    color={color}
                    kind={kind ?? skin}
                    covered={kind === null}
                    size={26}
                  />
                  {count > 1 && <small aria-hidden="true">×{count}</small>}
                </span>
              );
            })}
          </span>
        )}
        {status && (
          <span className="player-status" role="status">
            {status}
          </span>
        )}
        {openingSeconds !== null && (
          <span className="opening-clock">
            {tr(
              `Nước đầu: ${openingSeconds}s`,
              `First move: ${openingSeconds}s`,
            )}
          </span>
        )}
      </span>
    </div>
  );
}

export type GameAudio = {
  enable: () => void;
  play: (previous: View | null, next: View) => void;
  queenImpact: () => void;
};

export function RecordNav({
  current,
  total,
  disabled,
  goTo,
}: {
  current: number;
  total: number;
  disabled: boolean;
  goTo: (ply: number) => void;
}) {
  return (
    <nav
      className="record-nav"
      aria-label={tr("Điều hướng ván cờ", "Game navigation")}
    >
      {(
        [
          [
            tr("Về đầu ván", "Start of game"),
            "M3 6h2v12H3zM12 6v12l-6-6zM19 6v12l-6-6z",
            0,
          ],
          [tr("Nước trước", "Previous move"), "M17 4v16L5 12z", current - 1],
          [tr("Nước sau", "Next move"), "M7 4v16l12-8z", current + 1],
          [
            tr("Về cuối ván", "End of game"),
            "M21 6h-2v12h2zM12 6v12l6-6zM5 6v12l6-6z",
            total,
          ],
        ] as const
      ).map(([label, icon, ply]) => (
        <button
          key={label}
          aria-label={label}
          title={label}
          disabled={disabled || ply === current || ply < 0 || ply > total}
          onClick={() => goTo(ply)}
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d={icon} />
          </svg>
        </button>
      ))}
    </nav>
  );
}

function resultSummary(view: View, side: Color | null) {
  const result = view.result;
  if (!result) return null;
  const cancelled = result.reason === "opening-timeout";
  const outcome = cancelled
    ? "cancelled"
    : !result.winner
      ? "draw"
      : !side
        ? "neutral"
        : side === result.winner
          ? "victory"
          : "defeat";
  const score =
    result.winner === "w" ? "1–0" : result.winner === "b" ? "0–1" : "½–½";
  const title = cancelled
    ? tr("Ván đã hủy", "Game cancelled")
    : !result.winner
      ? tr("Hòa", "Draw")
      : !side
        ? tr(
            `${colorName(result.winner)} thắng`,
            `${colorName(result.winner)} wins`,
          )
        : outcome === "victory"
          ? tr("Bạn thắng!", "You won!")
          : tr("Bạn thua", "You lost");
  return { result, cancelled, outcome, score, title };
}

export function ReviewResult({
  view,
  side,
  newOpponent,
  newOpponentDisabled,
  again,
  againDisabled,
}: {
  view: View;
  side: Color | null;
  newOpponent: () => void;
  newOpponentDisabled?: boolean;
  again: () => void;
  againDisabled?: boolean;
}) {
  const summary = resultSummary(view, side);
  if (!summary) return null;
  const { result, cancelled, score, title } = summary;
  return (
    <section
      className="review-result"
      aria-label={tr("Kết quả ván đấu", "Game result")}
    >
      <p>
        <strong>{title}</strong>
        {!cancelled && ` · ${score}`} · {resultText[result.reason]}
      </p>
      <div className="review-result-actions">
        <button
          className="result-primary"
          type="button"
          disabled={newOpponentDisabled}
          onClick={newOpponent}
        >
          {tr("Đối thủ mới", "New opponent")}
        </button>
        <button
          type="button"
          disabled={againDisabled || (!!side && view.rematch.includes(side))}
          onClick={again}
        >
          {tr("Tái đấu", "Rematch")}
        </button>
      </div>
    </section>
  );
}

export function ResultCard({
  view,
  side,
  popup,
  dismiss,
  rating,
  newOpponent,
  newOpponentDisabled,
  newGameLabel = tr("Đối thủ mới", "New opponent"),
  analyze,
  again,
  againDisabled,
}: {
  view: View;
  side: Color | null;
  popup: boolean;
  dismiss: () => void;
  rating?: { before: number; after: number };
  newOpponent?: () => void;
  newOpponentDisabled?: boolean;
  newGameLabel?: string;
  analyze?: () => void;
  again: () => void;
  againDisabled?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!popup || !node || node.open) return;
    node.showModal();
    node.focus();
  }, [popup]);
  const summary = resultSummary(view, side);
  if (!summary) return null;
  const { result, cancelled, outcome, score, title } = summary;
  const delta =
    view.mode === "ranked" && rating ? rating.after - rating.before : undefined;
  const label = tr("Kết quả ván đấu", "Game result");
  const finish = (action: () => void) => {
    if (popup) dismiss();
    action();
  };
  const card = (
    <section className="hc-result" aria-label={label} data-outcome={outcome}>
      {popup && (
        <button
          className="result-close"
          type="button"
          aria-label={tr("Đóng kết quả", "Close result")}
          onClick={dismiss}
        >
          ×
        </button>
      )}
      <div className="result-status" role="status">
        {result.winner ? (
          <img
            className="result-emblem"
            src={
              outcome === "defeat"
                ? "/result/defeat.webp"
                : "/result/victory.webp"
            }
            alt=""
          />
        ) : (
          <span className="result-emblem result-neutral" aria-hidden="true">
            {cancelled ? "◷" : "½"}
          </span>
        )}
        <div>
          <h2>{title}</h2>
          <p className="result-score">
            {!cancelled && `${score} · `}
            {resultText[result.reason]}
            {!cancelled && delta !== undefined && (
              <span
                className="result-elo-line"
                data-change={
                  delta > 0 ? "gain" : delta < 0 ? "loss" : undefined
                }
              >
                {" · "}Elo {delta < 0 ? "−" : delta > 0 ? "+" : ""}
                {Math.abs(delta)}
              </span>
            )}
          </p>
        </div>
      </div>
      <footer>
        {newOpponent && (
          <button
            className="result-primary"
            type="button"
            disabled={newOpponentDisabled}
            onClick={() => finish(newOpponent)}
          >
            {newGameLabel}
          </button>
        )}
        <div className="result-secondary">
          <button
            type="button"
            disabled={againDisabled || (!!side && view.rematch.includes(side))}
            onClick={() => finish(again)}
          >
            {tr("Tái đấu", "Rematch")}
          </button>
          {analyze && !cancelled && (
            <button type="button" onClick={() => finish(analyze)}>
              {tr("Xem lại", "Review")}
            </button>
          )}
        </div>
      </footer>
    </section>
  );
  return popup ? (
    <dialog
      ref={dialog}
      className="result-dialog"
      aria-label={label}
      tabIndex={-1}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      {card}
    </dialog>
  ) : (
    card
  );
}
