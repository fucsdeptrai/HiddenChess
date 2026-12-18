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
          <button
            onClick={(event) => {
              event.currentTarget.closest("details")?.removeAttribute("open");
              flip();
            }}
          >
            Xoay bàn
          </button>
          <button
            onClick={(event) => {
              event.currentTarget.closest("details")?.removeAttribute("open");
              sound.toggle();
            }}
          >
            {sound.muted ? "Bật âm" : "Tắt âm"}
          </button>
          {children}
        </div>
      </details>
    </nav>
  );
}
