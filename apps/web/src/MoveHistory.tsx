import { tr } from "./language";
import { useEffect, useRef, useState } from "react";
import { formatSquare } from "@hidden-chess/engine";
import type { Color, Kind } from "@hidden-chess/engine";
import type { PlayedMove } from "@hidden-chess/engine/game";
import { colorName, names } from "./Board";

const symbols = { K: "♔", Q: "♛", R: "♜", B: "♝", N: "♞", P: "" };
const pieceSymbols = { ...symbols, P: "♟" };
const homeBackRank = ["R", "N", "B", "Q", "K", "B", "N", "R"] as const;

type Entry = { index: number; label: string; notation: string; icon: string };
type Round = Partial<Record<Color, Entry>>;
const fadeWidth = 18;

function homeKind(square: number): Kind | undefined {
  const rank = Math.floor(square / 8);
  if (rank === 0 || rank === 7) return homeBackRank[square % 8];
  if (rank === 1 || rank === 6) return "P";
  return undefined;
}

export function moveRounds(
  history: readonly PlayedMove<Kind | null>[],
): Round[] {
  const rounds: Round[] = [];
  const pieces = new Map<number, Kind>([
    [4, "K"],
    [60, "K"],
  ]);
  history.forEach((move, index) => {
    const movedKind =
      move.captureSquare !== undefined
        ? "P"
        : move.revealed !== undefined
          ? (homeKind(move.from) ?? move.revealed)
          : (pieces.get(move.from) ?? homeKind(move.from));
    const placedKind = move.promotion ?? move.revealed ?? movedKind;
    pieces.delete(move.from);
    pieces.delete(move.to);
    if (placedKind) pieces.set(move.to, placedKind);
    if (move.rook) {
      const rookKind =
        move.rookRevealed ??
        pieces.get(move.rook.from) ??
        homeKind(move.rook.from) ??
        "R";
      pieces.delete(move.rook.from);
      pieces.delete(move.rook.to);
      pieces.set(move.rook.to, rookKind);
    }
    if (move.captureSquare !== undefined) pieces.delete(move.captureSquare);
    const from = formatSquare(move.from);
    const to = formatSquare(move.to);
    const check = move.mate ? "#" : move.check ? "+" : "";
    const label = [
      colorName(move.color),
      `${from}${move.captured ? "×" : "–"}${to}${check}`,
      move.rookRevealed &&
        `${tr("nhập thành · lật", "castle · reveal")} ${names[move.rookRevealed]}`,
      move.captureSquare !== undefined && tr("bắt qua đường", "en passant"),
      move.revealed && `${tr("lật", "reveal")} ${names[move.revealed]}`,
      move.captured &&
        `${tr("bắt", "capture")} ${move.captured.kind ? names[move.captured.kind] : tr("quân úp", "hidden piece")}`,
      move.promotion && `phong ${names[move.promotion]}`,
    ]
      .filter(Boolean)
      .join(" · ");
    const truePromotion = Boolean(move.promotion) && movedKind === "P";
    const suffix = truePromotion
      ? `=${symbols[move.promotion!]}`
      : move.revealed !== undefined
        ? ` (${pieceSymbols[move.promotion ?? move.revealed]})`
        : "";
    const notation = move.rook
      ? `${move.to > move.from ? "O-O" : "O-O-O"}${check}`
      : `${move.captured ? `${movedKind === "P" ? from[0] : ""}x` : ""}${to}${suffix}${check}${move.captureSquare !== undefined ? " e.p." : ""}`;
    if (move.color === "w" || !rounds.length) rounds.push({});
    rounds[rounds.length - 1][move.color] = {
      index,
      notation,
      label,
      icon: movedKind && !move.rook ? symbols[movedKind] : "",
    };
  });
  return rounds;
}

function syncScrollFade(list: HTMLElement | null) {
  if (!list) return;
  const max = list.scrollWidth - list.clientWidth;
  const scrollable = max > 1;
  list.toggleAttribute("data-fade-start", scrollable && list.scrollLeft > 1);
  list.toggleAttribute(
    "data-fade-end",
    scrollable && list.scrollLeft < max - 1,
  );
}

export function MoveHistory({
  history,
  replay,
  current,
}: {
  history: readonly PlayedMove<Kind | null>[];
  replay?: (index: number) => void;
  current?: number;
}) {
  const rounds = moveRounds(history);
  const record = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = record.current;
    if (!list) return;
    const showCurrent = () => {
      if (current === 0) {
        list.scrollLeft = 0;
        list.scrollTop = 0;
      } else if (selected) {
        const tray = list.getBoundingClientRect();
        const move = selected.getBoundingClientRect();
        const max = list.scrollWidth - list.clientWidth;
        const inset =
          max > 1
            ? Math.min(
                fadeWidth,
                Math.max(0, (list.clientWidth - move.width) / 2),
              )
            : 0;
        const left = list.scrollLeft + move.left - tray.left;
        const start = Math.max(0, left - inset);
        const end = Math.min(max, left + move.width + inset - list.clientWidth);
        list.scrollLeft = Math.max(end, Math.min(start, list.scrollLeft));
        list.scrollTop +=
          Math.min(0, move.top - tray.top) +
          Math.max(0, move.bottom - tray.top - list.clientHeight);
      } else if (!replay) {
        list.scrollLeft = list.scrollWidth;
        list.scrollTop = list.scrollHeight;
      }
      syncScrollFade(list);
    };
    const selected = list.querySelector('[aria-current="step"]');
    showCurrent();
    const frame = requestAnimationFrame(showCurrent);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(showCurrent);
    observer?.observe(list);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [history.length, current, !!replay]);
  function cell(entry?: Entry) {
    if (!entry) return <span />;
    const content = (
      <>
        {entry.icon && (
          <span className="move-symbol" aria-hidden="true">
            {entry.icon}
          </span>
        )}
        {entry.notation}
      </>
    );
    return replay ? (
      <button
        type="button"
        className="move-entry"
        aria-label={entry.label}
        title={entry.label}
        aria-current={current === entry.index + 1 ? "step" : undefined}
        onClick={() => replay(entry.index)}
      >
        {content}
      </button>
    ) : (
      <span className="move-entry" aria-label={entry.label} title={entry.label}>
        {content}
      </span>
    );
  }

  return (
    <div className="move-record">
      {rounds.length > 0 ? (
        <ol
          ref={record}
          role="list"
          className="history"
          aria-label={tr("Lịch sử nước đi", "Move history")}
          onScroll={(event) => syncScrollFade(event.currentTarget)}
        >
          {rounds.map((round, index) => (
            <li className="move-row" key={index}>
              <span className="move-number" aria-hidden="true">
                {index + 1}.
              </span>
              {cell(round.w)}
              {cell(round.b)}
            </li>
          ))}
        </ol>
      ) : (
        <p className="move-empty">{tr("Chưa có nước đi", "No moves yet")}</p>
      )}
    </div>
  );
}

export function MoveActions({
  undo,
  draw,
  resign,
}: {
  undo?: () => void;
  draw?: () => void;
  resign?: () => void;
}) {
  const [confirm, setConfirm] = useState<"draw" | "resign" | null>(null);
  const action = confirm === "draw" ? draw : resign;
  if (confirm && !action) setConfirm(null);
  if (confirm && action) {
    return (
      <div className="move-actions move-confirm">
        <p role="status">
          {confirm === "draw"
            ? tr("Gửi đề nghị hòa?", "Offer a draw?")
            : tr("Đầu hàng ván này?", "Resign this game?")}
        </p>
        <button type="button" autoFocus onClick={() => setConfirm(null)}>
          {tr("Hủy", "Cancel")}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirm(null);
            action();
          }}
        >
          {tr("Xác nhận", "Confirm")}
        </button>
      </div>
    );
  }
  return (
    <div className="move-actions">
      <button type="button" onClick={undo} disabled={!undo}>
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            fill="currentColor"
            d="m10 4-8 7 8 7v-5c5.8 0 9.2 2.4 11 6-.5-7.1-4.2-10-11-10V4Z"
          />
        </svg>
        {tr("Xin đi lại", "Request takeback")}
      </button>
      <button type="button" onClick={() => setConfirm("draw")} disabled={!draw}>
        <span className="draw-icon" aria-hidden="true">
          ½
        </span>
        {tr("Cầu hòa", "Offer draw")}
      </button>
      <button
        type="button"
        onClick={() => setConfirm("resign")}
        disabled={!resign}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            fill="currentColor"
            d="M4 3a1 1 0 0 0-1 1v17a1 1 0 1 0 2 0v-6c2-1 4-.8 6.3.3 3 1.4 6.4.9 9.2-.1.3-.2.5-.5.5-.8V5a1 1 0 0 0-1.5-.9c-2.1 1.2-4.4.9-7.3-.5C9.5 2.3 6.7 2.2 4 3Z"
          />
        </svg>
        {tr("Đầu hàng", "Resign")}
      </button>
    </div>
  );
}
