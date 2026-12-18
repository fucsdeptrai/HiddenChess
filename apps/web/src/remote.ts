import { formatSquare } from "@hidden-chess/engine";
import type { Color } from "@hidden-chess/engine";
import type { Envelope, GameSession } from "@hidden-chess/match";
import type { View } from "./local";

export type Snapshot = {
  v: 1;
  type: "snapshot";
  serverNow: number;
  side: Color | null;
  lobby: {
    code: string;
    id: string;
    owner: string;
    guest: string | null;
    ownerReady: boolean;
    guestReady: boolean;
    isOwner: boolean;
    minutes: number;
    increment: number;
    mode: "friendly" | "ranked";
    revision: number;
    closed: boolean;
    quick: boolean;
    bot: boolean;
    rankedAvailable: boolean;
  };
  game: View | null;
  chat: { id: string; side: Color; text: string; at: number }[];
  ratingPending: boolean;
  ratingBlocked: boolean;
  rating?: Record<Color, { before: number; after: number }>;
  chatEnabled: boolean;
};

export async function api<T>(
  url: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
): Promise<T> {
  const result = await fetch(url, {
    method,
    ...(body === undefined
      ? {}
      : {
          body: JSON.stringify(body),
          headers: { "content-type": "application/json" },
        }),
  });
  if (result.status === 204) return undefined as T;
  const data = await result.json().catch(() => null);
  if (!result.ok || !data)
    throw new Error(data?.error ?? "Không kết nối được dịch vụ online.");
  return data as T;
}

export class RemoteSession implements GameSession {
  private socket?: WebSocket;
  private pending?: {
    id: string;
    gameId: string;
    expectedRev: number;
    value: string;
  };
  private timer?: number;
  private attempts = 0;
  private disposed = false;
  private replaced = false;
  private listeners = new Set<(view: View) => void>();
  constructor(
    private readonly roomId: string,
    private readonly snapshot: (snapshot: Snapshot) => void,
    private readonly status: (value: string) => void,
    private readonly reject: (value: string) => void,
  ) {
    this.reconnect();
  }

  subscribe(listener: (view: View) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  send(command: Envelope) {
    if (this.pending || this.socket?.readyState !== WebSocket.OPEN) return;
    const { id, gameId, revision, command: body } = command;
    const { type, ...rest } = body;
    const wireType =
      type === "reply"
        ? "respond"
        : type === "withdraw"
          ? "cancelOffer"
          : type === "gift"
            ? "giveTime"
            : type;
    const wireBody =
      body.type === "move"
        ? { from: formatSquare(body.move.from), to: formatSquare(body.move.to) }
        : body.type === "offer"
          ? { kind: body.kind.toUpperCase() }
          : rest;
    const value = JSON.stringify({
      v: 1,
      type: wireType,
      id,
      gameId,
      expectedRev: revision,
      body: wireBody,
    });
    this.pending = { id, gameId, expectedRev: revision, value };
    this.socket.send(value);
  }

  lobby(value: Record<string, unknown>) {
    if (this.socket?.readyState === WebSocket.OPEN)
      this.socket.send(JSON.stringify({ v: 1, ...value }));
  }

  reconnect() {
    if (
      this.disposed ||
      this.replaced ||
      (this.socket && this.socket.readyState <= WebSocket.OPEN)
    )
      return;
    window.clearTimeout(this.timer);
    const url = new URL(`/ws/rooms/${this.roomId}`, location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(url);
    this.socket = socket;
    let synced = false;
    this.status("Đang kết nối…");
    socket.onmessage = (event) => {
      if (this.socket !== socket || this.disposed) return;
      const message = JSON.parse(event.data) as {
        type: string;
        id?: string;
        error?: string;
        snapshot?: Snapshot;
      };
      if (message.type === "superseded") {
        this.replaced = true;
        this.pending = undefined;
        this.status("Tab khác đang điều khiển bàn này.");
        return;
      }
      if (message.type === "ack" && message.id === this.pending?.id)
        this.pending = undefined;
      if (message.type === "rejected") this.pending = undefined;
      const snapshot =
        message.type === "snapshot"
          ? (message as unknown as Snapshot)
          : message.snapshot;
      if (snapshot) {
        this.snapshot(snapshot);
        if (snapshot.game) {
          for (const listener of this.listeners) listener(snapshot.game);
        }
        if (!synced) {
          const pending = this.pending;
          if (pending && snapshot.game?.gameId === pending.gameId) {
            // Replay ID on the server even if the snapshot revision advanced.
            // A processed command is acknowledged before the revision check.
            socket.send(pending.value);
          } else this.pending = undefined;
        }
        synced = true;
        this.attempts = 0;
      }
      this.status("");
      if (message.error) this.reject(message.error);
    };
    socket.onclose = (event) => {
      if (this.socket !== socket || this.disposed || this.replaced) return;
      if (event.code === 4003) {
        this.status("Phiên đã hết hoặc bạn đã rời ghế.");
        return;
      }
      this.status("Mất kết nối. Đang thử lại…");
      const delay =
        Math.min(15000, 1000 * 2 ** this.attempts++) + Math.random() * 250;
      this.timer = window.setTimeout(() => this.reconnect(), delay);
    };
  }

  dispose() {
    this.disposed = true;
    window.clearTimeout(this.timer);
    this.socket?.close();
    this.listeners.clear();
  }
}
