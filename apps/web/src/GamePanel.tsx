import type { ReactNode } from "react";
import type { Color } from "@hidden-chess/engine";
import { clockAt, openingDeadline } from "@hidden-chess/match";
import type { View } from "./local";
import { PieceImage, colorName } from "./Board";

const resultText = {
  mate: "Chiếu hết",
  stalemate: "Hết nước hợp lệ",
  kings: "Chỉ còn hai Vua",
  repetition: "Lặp thế ba lần",
  quiet: "100 nửa nước yên tĩnh",
  timeout: "Hết giờ",
  resign: "Đầu hàng",
  agreement: "Đồng ý hòa",
  "opening-timeout": "Hủy ván vì quá 10 giây chưa đi nước đầu.",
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
  now,
  initialMs,
  gift,
  giftLabel,
  name,
}: {
  view: View | null;
  color: Color;
  now: number;
  initialMs: number;
  gift?: () => void;
  giftLabel?: string;
  name?: string;
}) {
  const clock = view && clockAt(view.clock, now);
  const remaining = clock?.remaining[color] ?? initialMs;
  const openingDue = view && openingDeadline(view.clock);
  const active = clock?.active === color;
  const label =
    name ?? (view && view.mode !== "local" ? view.players[color] : undefined);
  return (
    <div className="player">
      <span
        style={{
          backgroundSize:
            Math.min(100, (100 * remaining) / initialMs) + "% 3px",
        }}
      >
        <PieceImage color={color} kind="K" size={30} />
        <strong>
          {colorName(color)}
          {label && label !== colorName(color) ? " · " + label : ""}
        </strong>
        {active && " · Đến lượt"}
      </span>
      <div className="actions">
        {gift && (
          <button
            onClick={gift}
            aria-label={giftLabel ?? `Tặng ${colorName(color)} 15 giây`}
            title="+15 giây"
          >
            +15 giây
          </button>
        )}
        {openingDue && active ? (
          <span>
            Nước đầu · {Math.max(0, Math.ceil((openingDue - now) / 1000))} giây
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
          : `${view.result.winner ? colorName(view.result.winner) + " thắng" : "Hòa"} · ${resultText[view.result.reason]}`
        : view.pendingPromotion
          ? `${colorName(view.sideToMove)} chọn phong cấp`
          : `Lượt ${colorName(view.sideToMove)}${view.check ? " · Đang bị chiếu" : ""}`}
    </p>
  );
}

export type GameAudio = {
  muted: boolean;
  toggle: () => void;
  enable: () => void;
  play: (previous: View | null, next: View) => void;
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
    <nav className="record-nav" aria-label="Điều hướng ván cờ">
      {(
        [
          ["Về đầu ván", "⏮", 0],
          ["Nước trước", "◀", current - 1],
          ["Nước sau", "▶", current + 1],
          ["Về cuối ván", "⏭", total],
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
        <summary aria-label="Tùy chọn ván cờ" title="Tùy chọn ván cờ">
          ☰
        </summary>
        <div className="actions">
          <div className="record-nav-tools">
            <button
              type="button"
              aria-label="Xoay bàn"
              title="Xoay bàn"
              onClick={(event) => {
                event.currentTarget.closest("details")?.removeAttribute("open");
                flip();
              }}
            >
              <RotateBoardIcon />
            </button>
            <button
              type="button"
              aria-label={sound.muted ? "Bật âm" : "Tắt âm"}
              title={sound.muted ? "Bật âm" : "Tắt âm"}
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
