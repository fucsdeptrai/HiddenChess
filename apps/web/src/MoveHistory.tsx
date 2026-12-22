import { tr } from "./language";
import { useEffect, useRef } from "react";
import { formatSquare } from "@hidden-chess/engine";
import type { Color, Kind } from "@hidden-chess/engine";
import type { PlayedMove } from "@hidden-chess/engine/game";
import { colorName, names } from "./Board";

const symbols = { K: "♔", Q: "♛", R: "♜", B: "♝", N: "♞", P: "" };

type Entry = { index: number; label: string; notation: string; icon: string };
type Round = Partial<Record<Color, Entry>>;

export function MoveHistory({
  history,
  replay,
  draw,
  finished,
  current,
  resign,
  undo,
}: {
  history: readonly PlayedMove<Kind | null>[];
  replay?: (index: number) => void;
  draw?: () => void;
  finished?: boolean;
  current?: number;
  resign?: () => void;
  undo?: () => void;
}) {
  const record = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (current !== undefined) {
      record.current?.querySelector('[aria-current="step"]')?.scrollIntoView({
        block: "nearest",
        container: "nearest",
      } as ScrollIntoViewOptions);
    } else if (record.current && !replay)
      record.current.scrollTop = record.current.scrollHeight;
  }, [history.length, current, !!replay]);
  const rounds: Round[] = [];
  const pieces = new Map<number, Kind>([
    [4, "K"],
    [60, "K"],
  ]);
  history.forEach((move, index) => {
    const kind =
      move.captureSquare !== undefined
        ? "P"
        : (move.revealed ?? pieces.get(move.from));
    pieces.delete(move.from);
    pieces.delete(move.to);
    if (kind) pieces.set(move.to, move.promotion ?? kind);
    if (move.rook && move.rookRevealed) {
      pieces.delete(move.rook.from);
      pieces.set(move.rook.to, move.rookRevealed);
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
    const notation = move.rook
      ? `${move.to > move.from ? "O-O" : "O-O-O"}${check}`
      : `${move.captured ? `${kind === "P" ? from[0] : ""}x` : ""}${to}${move.promotion ? `=${symbols[move.promotion]}` : ""}${check}${move.captureSquare !== undefined ? " e.p." : ""}`;
    if (move.color === "w" || !rounds.length) rounds.push({});
    rounds[rounds.length - 1][move.color] = {
      index,
      notation,
      label,
      icon: kind && !move.rook ? symbols[kind] : "",
    };
  });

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
      {!finished && (
        <div className="move-actions">
          <button
            type="button"
            aria-label={tr("Hoàn 1 nước", "Take back")}
            title={tr("Hoàn 1 nước", "Take back")}
            onClick={undo}
            disabled={!undo}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="m10 4-8 7 8 7v-5c5.8 0 9.2 2.4 11 6-.5-7.1-4.2-10-11-10V4Z"
              />
            </svg>
          </button>
          {finished !== undefined && (
            <button
              type="button"
              aria-label={tr("Cầu hòa", "Offer draw")}
              title={tr("Cầu hòa", "Offer draw")}
              disabled={!draw}
              onClick={draw}
            >
              ½
            </button>
          )}
          <button
            type="button"
            aria-label={tr("Đầu hàng", "Resign")}
            title={tr("Đầu hàng", "Resign")}
            onClick={resign}
            disabled={!resign}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M4 3a1 1 0 0 0-1 1v17a1 1 0 1 0 2 0v-6c2-1 4-.8 6.3.3 3 1.4 6.4 1.8 9.2-.1.3-.2.5-.5.5-.8V5a1 1 0 0 0-1.5-.9c-2.1 1.2-4.4.9-7.3-.5C9.5 2.3 6.7 2.2 4 3Z"
              />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
