import { tr } from "./language";
import { createGame } from "@hidden-chess/engine";
import { publicReplay } from "@hidden-chess/engine/game";
import type { GameCommand } from "@hidden-chess/engine/game";
import { cryptoRandomInt } from "@hidden-chess/engine/crypto-random";
import {
  clockDeadline,
  createMatch,
  expire,
  matchView,
  reduceMatch,
} from "@hidden-chess/match";
import type { Envelope, GameSession, Match, Mode } from "@hidden-chess/match";
import type { Color } from "@hidden-chess/engine";

export type View = ReturnType<typeof matchView>;
type LocalMatch = Match & { botRating?: number };
type Stored = { version: 1; match: LocalMatch };

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("hidden-chess", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("active");
      request.result.createObjectStore("completed");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadMatch(): Promise<LocalMatch | null> {
  const db = await database();
  try {
    const value = await new Promise<Stored | undefined>((resolve, reject) => {
      const request = db
        .transaction("active")
        .objectStore("active")
        .get("local");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (!value) return null;
    if (
      value.version !== 1 ||
      value.match?.game.board.length !== 64 ||
      !value.match.clock ||
      !value.match.gameId
    ) {
      throw new Error(
        tr("Phiên bản ván lưu không hợp lệ.", "Unsupported save version."),
      );
    }
    return { ...value.match, incrementMs: value.match.incrementMs ?? 0 };
  } finally {
    db.close();
  }
}

async function saveMatch(match: LocalMatch, archived?: Match): Promise<void> {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(["active", "completed"], "readwrite");
      const record: Stored = { version: 1, match };
      transaction.objectStore("active").put(record, "local");
      if (archived && archived.result?.reason !== "opening-timeout")
        transaction
          .objectStore("completed")
          .put({ version: 1, match: archived }, archived.gameId);
      if (match.result && match.result.reason !== "opening-timeout")
        transaction.objectStore("completed").put(record, match.gameId);
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

const randomGame = () => ({
  gameId: crypto.randomUUID(),
  position: createGame(cryptoRandomInt(crypto)),
});

export function newLocalMatch(
  initialMs: number,
  mode: Mode,
  human: Color,
  incrementMs = 0,
  botRating?: number,
): LocalMatch {
  const { gameId, position } = randomGame();
  const players =
    mode === "bot"
      ? { w: human === "w" ? "Bạn" : "Máy", b: human === "b" ? "Bạn" : "Máy" }
      : { w: "Người chơi 1", b: "Người chơi 2" };
  const match = createMatch(
    { gameId, mode, players, initialMs, incrementMs },
    position,
    Date.now(),
  );
  return botRating === undefined ? match : { ...match, botRating };
}

export class LocalSession implements GameSession {
  private listeners = new Set<(view: View) => void>();
  private saving: Promise<void> = Promise.resolve();
  private expiry?: number;

  constructor(
    private match: LocalMatch,
    private readonly error: (message: string) => void,
  ) {
    this.reconnect();
  }

  subscribe(listener: (view: View) => void) {
    this.listeners.add(listener);
    listener(matchView(this.match));
    return () => {
      this.listeners.delete(listener);
    };
  }

  get botRating() {
    return this.match.botRating;
  }

  get initialMs() {
    return this.match.initialMs;
  }

  analysisInitial(gameId: string) {
    if (this.match.result && this.match.gameId === gameId)
      return this.match.initial;
  }

  replay() {
    const initial = this.match.initial;
    if (!initial) return [];
    const commands = this.match.game.history.flatMap((move): GameCommand[] => [
      { type: "move", move: { from: move.from, to: move.to } },
      ...(move.promotion
        ? [{ type: "promote" as const, choice: move.promotion }]
        : []),
    ]);
    return publicReplay(initial, commands).filter(
      (frame) => !frame.pendingPromotion,
    );
  }

  replace(match: Match) {
    return this.commit(match);
  }

  send(envelope: Envelope, actor: Color = this.match.game.sideToMove) {
    const response = reduceMatch(
      this.match,
      actor,
      envelope,
      Date.now(),
      randomGame,
    );
    if (response.match !== this.match)
      this.commit(response.match, response.archived);
    if (response.error)
      this.error(
        errorText[response.error] ??
          tr("Thao tác không còn hợp lệ.", "Action no longer available."),
      );
  }

  reconnect() {
    window.clearTimeout(this.expiry);
    const now = Date.now();
    const next = expire(this.match, now);
    if (next !== this.match) {
      this.commit(next);
      return;
    }
    const due = clockDeadline(next.clock);
    if (due !== undefined) {
      this.expiry = window.setTimeout(
        () => this.reconnect(),
        Math.max(1, due - now),
      );
    }
  }

  dispose() {
    window.clearTimeout(this.expiry);
    this.listeners.clear();
    return this.saving;
  }

  private commit(match: LocalMatch, archived?: Match) {
    const botRating =
      match.botRating ??
      (match.mode === "bot" ? this.match.botRating : undefined);
    this.match = botRating === undefined ? match : { ...match, botRating };
    const saved = this.match;
    this.saving = this.saving
      .then(() => saveMatch(saved, archived))
      .catch(() => {
        this.error(
          tr(
            "Không lưu được ván. Giữ tab này mở để tiếp tục.",
            "Could not save. Keep this tab open to continue.",
          ),
        );
      });
    const view = matchView(match);
    for (const listener of this.listeners) listener(view);
    this.reconnect();
    return this.saving;
  }
}

const errorText: Record<string, string> = {
  "opening-timeout": tr(
    "Hủy ván vì quá 10 giây chưa đi nước đầu.",
    "Game cancelled. No opening move within 10 seconds.",
  ),
  timeout: tr("Đã hết giờ.", "Time expired."),
  "illegal-move": tr("Nước đi không hợp lệ.", "Illegal move."),
  cooldown: tr(
    "Hãy chờ trước khi thử lại.",
    "Please wait before trying again.",
  ),
  unavailable: tr("Thao tác này hiện chưa khả dụng.", "Action unavailable."),
};
