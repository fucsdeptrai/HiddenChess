import { tr } from "./language";
import { createGame, projectBoard } from "@hidden-chess/engine";
import { captureView, opposite, publicReplay } from "@hidden-chess/engine/game";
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

function readStored(value: Stored): LocalMatch | null {
  if (
    value.version !== 1 ||
    value.match?.game.board.length !== 64 ||
    !value.match.clock ||
    !value.match.gameId
  )
    return null;
  return { ...value.match, incrementMs: value.match.incrementMs ?? 0 };
}

async function readMatches<T>(read: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = read(db.transaction("active").objectStore("active"));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function loadMatch(gameId?: string): Promise<LocalMatch | null> {
  const last = await readMatches<Stored | undefined>((store) =>
    store.get("local"),
  );
  const value =
    !gameId || last?.match.gameId === gameId
      ? last
      : await readMatches<Stored | undefined>((store) => store.get(gameId));
  if (!value) return null;
  const match = readStored(value);
  if (match) return match;
  throw new Error(
    tr("Phiên bản ván lưu không hợp lệ.", "Unsupported save version."),
  );
}

export async function unfinishedLocalMatches() {
  const saved = await readMatches<Stored[]>((store) => store.getAll());
  const current = new Map<string, LocalMatch>();
  for (const value of saved) {
    const match = readStored(value);
    if (match) current.set(match.gameId, match);
  }
  return [...current.values()]
    .filter((match) => !match.result)
    .sort((a, b) => (b.startedAtMs ?? 0) - (a.startedAtMs ?? 0));
}

export async function activeLocalMatches() {
  const matches = await unfinishedLocalMatches();
  const now = Date.now();
  return matches.filter((match) => expire(match, now) === match);
}

async function saveMatch(
  match: LocalMatch,
  selected: () => boolean,
  archived?: Match,
): Promise<void> {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(["active", "completed"], "readwrite");
      const record: Stored = { version: 1, match };
      const active = transaction.objectStore("active");
      // Preserve the existing last-game slot for old saves and direct /game links.
      const last = active.get("local");
      last.onsuccess = () => {
        const previous = last.result as Stored | undefined;
        if (
          !selected() &&
          previous?.match.gameId !== match.gameId &&
          (!archived || previous?.match.gameId !== archived.gameId)
        )
          return;
        if (
          previous?.match.gameId !== match.gameId &&
          previous &&
          previous.match.gameId !== archived?.gameId &&
          !previous.match.result
        ) {
          const saved = active.get(previous.match.gameId);
          saved.onsuccess = () => {
            if (!saved.result) active.put(previous, previous.match.gameId);
          };
        }
        active.put(record, "local");
      };
      if (match.result) active.delete(match.gameId);
      else active.put(record, match.gameId);
      if (archived) active.delete(archived.gameId);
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
    private readonly selected: (session: LocalSession) => boolean,
  ) {
    this.reconnect();
  }

  subscribe(listener: (view: View) => void) {
    this.listeners.add(listener);
    listener(this.view());
    return () => {
      this.listeners.delete(listener);
    };
  }

  get gameId() {
    return this.match.gameId;
  }

  get finished() {
    return !!this.match.result;
  }

  view() {
    return matchView(this.match, this.humanSide());
  }

  get botRating() {
    return this.match.botRating;
  }

  get initialMs() {
    return this.match.initialMs;
  }

  private humanSide(): Color | null {
    if (this.match.mode !== "bot") return null;
    return this.match.players.w === "Máy" ? "b" : "w";
  }

  botView() {
    const human = this.humanSide();
    return matchView(this.match, human && opposite(human));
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
    const initialBoard = projectBoard(initial.board);
    const viewer = this.humanSide();
    return publicReplay(initial, commands)
      .filter((frame) => !frame.pendingPromotion)
      .map((frame) => ({
        ...frame,
        ...captureView(frame.history, null, viewer, initialBoard),
      }));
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
      .then(() => saveMatch(saved, () => this.selected(this), archived))
      .then(() => {
        window.dispatchEvent(new Event("maskchess-local-saved"));
      })
      .catch(() => {
        this.error(
          tr(
            "Không lưu được ván. Giữ tab này mở để tiếp tục.",
            "Could not save. Keep this tab open to continue.",
          ),
        );
      });
    const view = this.view();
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
