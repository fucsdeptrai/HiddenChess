import { tr } from "./language";
import { formatSquare } from "@hidden-chess/engine";
import type { Color } from "@hidden-chess/engine";
import type { Envelope, GameSession } from "@hidden-chess/match";
import type { View } from "./local";

export const activeRoomKey = "maskchess-active-room";
export type ActiveRoomPreview = {
  board: View["board"];
  mode?: View["mode"];
  opponent?: string;
  startedAt?: number;
  side: Color;
  last?: { from: number; to: number };
};

const serverMessages: Record<string, string> = {
  "Chỉ có thể chơi tối đa 20 ván cùng lúc.":
    "You can play up to 20 games at once.",
  "Cấu hình bàn không hợp lệ.": "Invalid room settings.",
  "Xếp hạng chưa khả dụng.": "Ranked games are unavailable.",
  "Chưa tạo được mã mời.": "Cannot create an invite code.",
  "Mã đã hết hạn.": "The invite code has expired.",
  "Đăng nhập để đổi hồ sơ.": "Sign in to edit your profile.",
  "Cài đặt hồ sơ không hợp lệ.": "Invalid profile settings.",
  "Bộ quân chưa mở khóa.": "This set is locked.",
  "Thử tải ảnh lại sau một phút.": "Try uploading again in a minute.",
  "Không tìm thấy hồ sơ.": "Profile not found.",
  "Không lưu được hồ sơ. Hãy thử lại.":
    "Could not save your profile. Try again.",
  "Hồ sơ vừa thay đổi. Hãy tải lại trang.":
    "Your profile has changed. Reload the page.",
  "Không tìm thấy ảnh.": "Image not found.",
  "Nguồn yêu cầu không hợp lệ.": "Invalid request origin.",
  "Yêu cầu quá dài.": "Request too large.",
  "Bàn mời đang tạm đóng.": "Private rooms are temporarily unavailable.",
  "Thử lại sau một phút.": "Try again in a minute.",
  "Cần phiên hợp lệ.": "Please sign in again.",
  "Bàn không hợp lệ.": "Invalid room.",
  "Thời gian không hợp lệ.": "Invalid time control.",
  "Đăng nhập để ghép trận xếp hạng.": "Sign in to play ranked matches.",
  "Tạo quá nhiều bàn.": "Too many rooms created.",
  "Mã phải có sáu ký tự hợp lệ.": "Enter a valid six-character code.",
  "Không tìm thấy mã mời.": "Invite code not found.",
  "Không tìm thấy ván.": "Game not found.",
  "Không tìm thấy trang.": "Page not found.",
  "Phòng đã tồn tại.": "Room already exists.",
  "Không tìm thấy phòng.": "Room not found.",
  "Bạn chưa có quyền hủy.": "You cannot cancel this search.",
  "Ván đã bắt đầu.": "The game has started.",
  "Bàn đã đóng hoặc mã đã hết hạn.": "Room closed or invite expired.",
  "Không còn đối thủ chờ.": "No opponent waiting.",
  "Bàn đã đủ hai người.": "Room full.",
  "Bạn chưa có ghế ở bàn này.": "You do not have a seat here.",
  "Lệnh quá dài hoặc sai định dạng.": "Invalid command format or length.",
  "Lệnh không hợp lệ.": "Invalid command.",
  "Bàn đã đóng.": "Room closed.",
  "Đang xác nhận xếp hạng.": "Confirming ranked game.",
  "Không đổi thiết lập khi ghép trận nhanh.":
    "Quick match settings cannot be changed.",
  "Bàn đã thay đổi. Hãy thử lại.": "Room changed. Try again.",
  "Chỉ chủ bàn được đổi thiết lập.": "Only the host can change settings.",
  "Không thể đấu xếp hạng với cùng một tài khoản.":
    "You cannot play a ranked game against the same account.",
  "Xếp hạng cần hai tài khoản.": "Ranked games require two accounts.",
  "Chưa thể vào ván xếp hạng.": "Could not start the ranked game.",
  "Ván chưa bắt đầu.": "The game has not started.",
  "Chat đang tắt.": "Chat is disabled.",
  "Tin nhắn tối đa 200 ký tự.": "Messages are limited to 200 characters.",
  "Bạn gửi tin quá nhanh.": "You are sending messages too fast.",
  "Đang chờ chốt xếp hạng.": "Waiting for rating updates.",
  "Chưa thể tái đấu xếp hạng.": "Cannot start a ranked rematch.",
  "Người chơi": "Player",
  Khách: "Guest",
  "Tài khoản thử không tồn tại.": "Test account not found.",
  "Chưa cấu hình đăng nhập.": "Sign-in has not been configured.",
};
function localizeError(message: string) {
  return tr(message, serverMessages[message] ?? message);
}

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
    noCloseOpponent?: boolean;
    gameLimit?: boolean;
    bot: boolean;
    botAvatar?: string;
    rankedAvailable: boolean;
  };
  game: View | null;
  playerProfiles?: Record<Color, { avatarId?: string; rating?: number }>;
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
    throw new Error(
      data?.error
        ? localizeError(data.error)
        : tr(
            "Không kết nối được dịch vụ online.",
            "Cannot connect to the online service.",
          ),
    );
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
    this.trySend(command);
  }
  trySend(command: Envelope) {
    if (this.pending || this.socket?.readyState !== WebSocket.OPEN)
      return false;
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
    return true;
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
    this.status(tr("Đang kết nối…", "Connecting…"));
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
        this.status(
          tr(
            "Tab khác đang điều khiển bàn này.",
            "Another tab controls this game.",
          ),
        );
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
      if (message.error) this.reject(localizeError(message.error));
    };
    socket.onclose = (event) => {
      if (this.socket !== socket || this.disposed || this.replaced) return;
      if (event.code === 4003) {
        this.status(
          tr(
            "Phiên đã hết hoặc bạn đã rời ghế.",
            "Session expired or seat left.",
          ),
        );
        return;
      }
      this.status(
        tr("Mất kết nối. Đang thử lại…", "Disconnected. Reconnecting…"),
      );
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
