import { tr } from "./language";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Color } from "@hidden-chess/engine";
import { clockAt, openingDeadline } from "@hidden-chess/match";
import type { View } from "./local";
import { PieceImage, colorName } from "./Board";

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

function clockLabel(milliseconds: number) {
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
  const active = clock?.active === color;
  const label =
    name ??
    (view?.mode === "bot"
      ? view.players[color] === "Máy"
        ? tr("Máy", "Bot")
        : tr("Bạn", "You")
      : view && view.mode !== "local"
        ? view.players[color]
        : undefined);
  return (
    <div className="player" data-color={color}>
      <span
        className="player-identity"
        style={{
          backgroundSize:
            Math.min(100, (100 * remaining) / initialMs) + "% 3px",
        }}
      >
        {avatar ?? <PieceImage color={color} kind="K" size={30} />}
        <strong>{label ?? colorName(color)}</strong>
        {active && (
          <small className="player-turn">{tr("Đến lượt", "To move")}</small>
        )}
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
            {tr("+15 giây", "+15 seconds")}
          </button>
        )}
        {openingDue && active ? (
          <span>
            {tr("Nước đầu ·", "First move ·")}{" "}
            {Math.max(0, Math.ceil((openingDue - now) / 1000))}{" "}
            {tr("giây", "seconds")}
          </span>
        ) : null}
        <time className={active ? "clock active" : "clock"}>
          {clockLabel(remaining)}
        </time>
      </div>
    </div>
  );
}

export function GameStatus({ view }: { view: View }) {
  return (
    <p className="status" role="status">
      {view.result && view.result.reason !== "opening-timeout" && (
        <strong>
          {view.result.winner === "w"
            ? "1–0"
            : view.result.winner === "b"
              ? "0–1"
              : "½–½"}
        </strong>
      )}
      {view.result
        ? view.result.reason === "opening-timeout"
          ? resultText[view.result.reason]
          : `${view.result.winner ? colorName(view.result.winner) + " " + tr("thắng", "wins") : tr("Hòa", "Draw")} · ${resultText[view.result.reason]}`
        : view.pendingPromotion
          ? `${colorName(view.sideToMove)} ${tr("chọn phong cấp", "to promote")}`
          : `${tr("Lượt " + colorName(view.sideToMove), colorName(view.sideToMove) + " to move")}${view.check ? " " + tr("· Đang bị chiếu", "· In check") : ""}`}
    </p>
  );
}

export type GameAudio = {
  muted: boolean;
  toggle: () => void;
  enable: () => void;
  play: (previous: View | null, next: View) => void;
  queenImpact: () => void;
};

function RotateBoardIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 12a9 9 0 0 1 15.5-6.3L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.5 6.3L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  );
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9h3l4-4v14l-4-4H4z" />
      {muted ? (
        <>
          <path d="M15 9l5 6" />
          <path d="M20 9l-5 6" />
        </>
      ) : (
        <>
          <path d="M15.5 9.2a4 4 0 0 1 0 5.6" />
          <path d="M18.5 6.5a8 8 0 0 1 0 11" />
        </>
      )}
    </svg>
  );
}

export function RecordNav({
  current,
  total,
  disabled,
  goTo,
  flip,
  sound,
  children,
}: {
  current: number;
  total: number;
  disabled: boolean;
  goTo: (ply: number) => void;
  flip: () => void;
  sound: GameAudio;
  children?: ReactNode;
}) {
  return (
    <nav
      className="record-nav"
      aria-label={tr("Điều hướng ván cờ", "Game navigation")}
    >
      {(
        [
          [tr("Về đầu ván", "Start of game"), "⏮", 0],
          [tr("Nước trước", "Previous move"), "◀", current - 1],
          [tr("Nước sau", "Next move"), "▶", current + 1],
          [tr("Về cuối ván", "End of game"), "⏭", total],
        ] as const
      ).map(([label, icon, ply]) => (
        <button
          key={label}
          aria-label={label}
          title={label}
          disabled={disabled || ply === current || ply < 0 || ply > total}
          onClick={() => goTo(ply)}
        >
          {icon}
        </button>
      ))}
      <details>
        <summary
          aria-label={tr("Tùy chọn ván cờ", "Game options")}
          title={tr("Tùy chọn ván cờ", "Game options")}
        >
          ☰
        </summary>
        <div className="actions">
          <div className="record-nav-tools">
            <button
              type="button"
              aria-label={tr("Xoay bàn", "Flip board")}
              title={tr("Xoay bàn", "Flip board")}
              onClick={(event) => {
                event.currentTarget.closest("details")?.removeAttribute("open");
                flip();
              }}
            >
              <RotateBoardIcon />
            </button>
            <button
              type="button"
              aria-label={
                sound.muted
                  ? tr("Bật âm", "Enable sound")
                  : tr("Tắt âm", "Mute sound")
              }
              title={
                sound.muted
                  ? tr("Bật âm", "Enable sound")
                  : tr("Tắt âm", "Mute sound")
              }
              onClick={(event) => {
                event.currentTarget.closest("details")?.removeAttribute("open");
                sound.toggle();
              }}
            >
              <SoundIcon muted={sound.muted} />
            </button>
          </div>
          {children}
        </div>
      </details>
    </nav>
  );
}

export function ResultCard({
  view,
  side,
  rating,
  live,
  newOpponent,
  newOpponentDisabled,
  again,
}: {
  view: View;
  side: Color | null;
  rating?: { before: number; after: number };
  live: boolean;
  newOpponent?: () => void;
  newOpponentDisabled?: boolean;
  again: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [previous, setPrevious] = useState(view);
  if (previous !== view) {
    setPrevious(view);
    if (!view.result || view.gameId !== previous.gameId) setOpen(false);
    else if (!previous.result && live) setOpen(true);
  }
  useEffect(() => {
    if (!live) setOpen(false);
  }, [live]);
  const result = view.result;
  if (!open || !live || !result) return null;
  const cancelled = result.reason === "opening-timeout";
  const won = result.winner && (!side || side === result.winner);
  const title = cancelled
    ? tr("Ván đã hủy", "Game cancelled")
    : result.winner
      ? tr(
          `${colorName(result.winner)} thắng`,
          `${colorName(result.winner)} wins`,
        )
      : tr("Hòa cờ", "Draw");
  const delta = rating ? rating.after - rating.before : 0;
  const score = cancelled
    ? ""
    : result.winner === "w"
      ? "1–0"
      : result.winner === "b"
        ? "0–1"
        : "½–½";
  return (
    <section
      className="hc-result"
      aria-label={tr("Kết quả ván đấu", "Game result")}
      style={{
        borderColor: won ? "#f7cc65" : result.winner ? "#f48787" : "#9ecbff",
      }}
    >
      <button
        className="result-close"
        type="button"
        aria-label={tr("Đóng kết quả", "Close result")}
        onClick={() => setOpen(false)}
      >
        ×
      </button>
      {won &&
        Array.from({ length: 22 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 100) + "%",
              background: ["#ffd873", "#bd97ff", "#82debb"][i % 3],
              animationDelay: (i % 5) * 55 + "ms",
            }}
          />
        ))}
      <div aria-hidden="true">
        {cancelled ? "◷" : won ? "🏆" : result.winner ? "♚" : "🤝"}
      </div>
      <h2>{title}</h2>
      <p>
        {score && score + " · "}
        {resultText[result.reason]}
      </p>
      {rating && (
        <p className="result-rating">
          <span className="sr-only">Elo </span>
          {rating.after}{" "}
          <span data-change={delta < 0 ? "loss" : delta > 0 ? "gain" : "none"}>
            {delta < 0 ? "−" : delta > 0 ? "+" : ""}
            {Math.abs(delta)}
          </span>
        </p>
      )}
      <footer>
        <button
          disabled={!!side && view.rematch.includes(side)}
          onClick={() => {
            again();
            setOpen(false);
          }}
          aria-label={tr("Yêu cầu chơi lại", "Request rematch")}
        >
          {!side && view.rematch.length === 0
            ? tr("Đề nghị tái đấu", "Offer rematch")
            : tr("Tái đấu", "Rematch")}
        </button>
        {newOpponent && (
          <button
            type="button"
            disabled={newOpponentDisabled}
            onClick={newOpponent}
          >
            {tr("Đối thủ mới", "New opponent")}
          </button>
        )}
      </footer>
    </section>
  );
}
