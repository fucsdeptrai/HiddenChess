import { Avatar } from "./Avatar";
import { tr } from "./language";
import { StitchGame } from "./stitch/Stitch";
import type { Destination, RoomIntent } from "./stitch/Stitch";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { premoveMoves } from "@hidden-chess/engine";
import type { Color, Move } from "@hidden-chess/engine";
import { opposite } from "@hidden-chess/engine/game";
import {
  Player,
  RecordNav,
  ResultCard,
  ReviewResult,
  clockLabel,
} from "./GamePanel";
import { AnalysisBoard, AnalysisPanel, useGameAnalysis } from "./GameAnalysis";
import type { GameAudio } from "./GamePanel";
import { LoadingScreen } from "./LoadingScreen";
import { reviewBoard } from "./reviewBoard";
import {
  clockAt,
  timePresets,
  type Envelope,
  type TimeControl,
} from "@hidden-chess/match";
import { Board, colorName, PieceImage } from "./Board";
import { activeRoomKey, api, RemoteSession } from "./remote";
import type { Snapshot } from "./remote";
import { MoveActions, MoveHistory } from "./MoveHistory";
import { settlePremove } from "./premove";

const emojis = [
  "🙂",
  "😄",
  "😂",
  "😅",
  "😎",
  "🤔",
  "😮",
  "😢",
  "😡",
  "🥳",
  "😴",
  "🤯",
  "👏",
  "👍",
  "👎",
  "🤝",
  "🙏",
  "👋",
  "💪",
  "✌️",
  "🤞",
  "🫡",
  "❤️",
  "🔥",
  "⭐",
  "✨",
  "💯",
  "🏆",
  "🥇",
  "👑",
  "♟️",
  "♛",
  "♞",
  "♝",
  "♜",
  "♚",
  "⚔️",
  "🎯",
  "⚡",
  "🎉",
];

function ChatClocks({
  view,
  offset,
  side,
  initialMs,
}: {
  view: NonNullable<Snapshot["game"]>;
  offset: number;
  side: Color;
  initialMs: number;
}) {
  const [, tick] = useState(0);
  const active = view.clock.active;
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => tick((count) => count + 1), 100);
    return () => clearInterval(timer);
  }, [active]);
  const clock = clockAt(view.clock, performance.now() + offset);
  const colors: Color[] = [opposite(side), side];
  return (
    <div
      className="chat-clocks"
      role="group"
      aria-label={tr("Đồng hồ hai bên", "Player clocks")}
    >
      {colors.map((color) => {
        const label = clockLabel(clock.remaining[color] ?? initialMs);
        const isActive = clock.active === color;
        return (
          <span
            key={color}
            className={isActive ? "chat-clock active" : "chat-clock"}
            data-color={color}
            aria-label={`${colorName(color)} ${label}`}
          >
            <span className="chat-clock-dot" aria-hidden="true" />
            <time>{label}</time>
          </span>
        );
      })}
    </div>
  );
}

export function Online({
  sound,
  skin,
  intent,
  onMatched,
  inlineInvite,
  canStart,
  navigate,
}: {
  sound: GameAudio;
  skin?: string;
  intent?: RoomIntent;
  inlineInvite?: boolean;
  onMatched?: () => void;
  canStart: () => Promise<boolean>;
  navigate: (page: Destination) => void;
}) {
  const [code, setCode] = useState(() =>
    typeof location === "undefined"
      ? ""
      : (new URLSearchParams(location.search).get("code") ?? ""),
  );
  const [review, setReview] = useState<number | null>(null);
  const [dismissedResult, setDismissedResult] = useState<string>();
  const previousGame = useRef<Snapshot["game"]>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [joining, setJoining] = useState(
    () => intent?.kind === "join" || (location.pathname === "/join" && !!code),
  );
  const [restoringRoom, setRestoringRoom] = useState(
    () => !intent && !!sessionStorage.getItem("hidden-chess-room"),
  );
  const [finding, setFinding] = useState(intent?.kind === "quick");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [connection, setConnection] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [time, setTime] = useState<TimeControl>({ minutes: 5, increment: 0 });
  const [text, setText] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [premove, setPremove] = useState<Move | null>(null);
  const [seenChat, setSeenChat] = useState<string[]>([]);
  const chatToggle = useRef<HTMLButtonElement>(null);
  const chatClose = useRef<HTMLButtonElement>(null);
  const chatHistory = useRef<HTMLUListElement>(null);
  const chatPanel = useRef<HTMLElement>(null);
  const [preview, setPreview] = useState<{
    move: Move;
    revision: number;
    gameId: string;
  }>();
  const offset = useRef(0);
  const remote = useRef<RemoteSession | null>(null);
  const entering = useRef(false);
  const mounted = useRef(false);

  function receive(next: Snapshot) {
    setRestoringRoom(false);
    if (next.lobby.closed) setStatus("");
    if (next.game && !next.game.result && !next.lobby.closed && next.side)
      localStorage.setItem(activeRoomKey, next.lobby.id);
    else if (localStorage.getItem(activeRoomKey) === next.lobby.id)
      localStorage.removeItem(activeRoomKey);
    const previous = previousGame.current;
    previousGame.current = next.game;
    if (next.lobby.quick) {
      setFinding(!next.game);
      if (next.lobby.closed && !next.game)
        setError(
          next.lobby.gameLimit
            ? tr(
                "Chỉ có thể chơi tối đa 20 ván cùng lúc.",
                "You can play up to 20 games at once.",
              )
            : next.lobby.noCloseOpponent
              ? tr(
                  "Chưa có đối thủ trong phạm vi 100 Elo.",
                  "No opponent within 100 Elo.",
                )
              : tr(
                  "Không thể bắt đầu ván. Kiểm tra ván xếp hạng đang chơi rồi thử lại.",
                  "Cannot start. Check for an active ranked game and try again.",
                ),
        );
      if (next.game && !previous) {
        setError("");
        onMatched?.();
      }
    }
    if (next.game) sound.play(previous, next.game);
    if (next.game?.gameId !== previous?.gameId) {
      setChatOpen(false);
      setSeenChat([]);
      setText("");
    }
    if (
      next.game?.gameId !== previous?.gameId ||
      next.game?.history.length !== previous?.history.length ||
      next.game?.pendingPromotion ||
      (next.game?.result && !previous?.result)
    )
      setReview(null);
    offset.current = next.serverNow - performance.now();
    if (
      next.game?.revision !== previous?.revision ||
      next.game?.gameId !== previous?.gameId ||
      next.game?.result
    )
      setPreview(undefined);
    setSnapshot(next);
  }

  function rejected(message: string) {
    setPreview(undefined);
    setError(message);
  }
  function connectionChanged(message: string) {
    if (message) setPreview(undefined);
    if (message && message !== tr("Đang kết nối…", "Connecting…"))
      setRestoringRoom(false);
    setConnection(message);
  }
  function connect(room: Snapshot) {
    remote.current?.dispose();
    receive(room);
    sessionStorage.setItem("hidden-chess-room", room.lobby.id);
    remote.current = new RemoteSession(
      room.lobby.id,
      receive,
      connectionChanged,
      rejected,
    );
  }

  useEffect(() => {
    mounted.current = true;
    const roomId = sessionStorage.getItem("hidden-chess-room");
    if (intent) void enter(intent.kind, intent);
    else if (location.pathname === "/join" && code) void enter("join");
    else if (roomId)
      remote.current = new RemoteSession(
        roomId,
        receive,
        connectionChanged,
        rejected,
      );
    const wake = () => remote.current?.reconnect();
    document.addEventListener("visibilitychange", wake);
    return () => {
      mounted.current = false;

      document.removeEventListener("visibilitychange", wake);
      remote.current?.dispose();
    };
  }, []);

  useEffect(() => {
    setPremove(null);
  }, [snapshot?.game?.gameId]);
  useEffect(() => {
    if (!restoringRoom) return;
    const timer = window.setTimeout(() => setRestoringRoom(false), 10000);
    return () => window.clearTimeout(timer);
  }, [restoringRoom]);
  useEffect(() => {
    const game = snapshot?.game;
    const side = snapshot?.side;
    if (!premove || !game || !side || connection) return;
    if (game.result) {
      setPremove(null);
      return;
    }
    const outcome = settlePremove(
      premove,
      game.moves,
      game.sideToMove === side,
    );
    if (!outcome.move && !outcome.stale) return;
    setPremove(null);
    if (outcome.move) send({ type: "move", move: outcome.move });
    else
      setError(
        tr(
          "Nước đi trước không còn hợp lệ nên đã bỏ.",
          "Invalid premove cancelled.",
        ),
      );
  }, [premove, snapshot, connection]);

  async function enter(kind: RoomIntent["kind"], selection?: RoomIntent) {
    if (entering.current) return;
    entering.current = true;
    setError("");
    setFinding(kind === "quick");
    setJoining(kind === "join");
    setStatus("");
    try {
      await api("/api/guest", {});
      if (!(await canStart()))
        throw new Error(
          tr(
            "Chỉ có thể chơi tối đa 20 ván cùng lúc.",
            "You can play up to 20 games at once.",
          ),
        );
      const room =
        kind === "create"
          ? await api<Snapshot>("/api/rooms", {
              minutes: selection?.minutes ?? time.minutes,
              increment: selection?.increment ?? time.increment,
              mode: selection?.mode ?? "friendly",
              requestId: crypto.randomUUID(),
            })
          : kind === "quick"
            ? await api<Snapshot>("/api/quick-match", {
                mode: selection?.mode ?? "friendly",
                minutes: selection?.minutes ?? time.minutes,
                increment: selection?.increment ?? time.increment,
              })
            : await api<Snapshot>("/api/rooms/join", {
                code: selection?.code ?? code,
              });
      if (mounted.current) {
        connect(room);
        if (kind === "join" && location.pathname === "/join")
          history.replaceState(null, "", "/");
      }
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error
            ? cause.message
            : tr("Không mở được bàn.", "Cannot open room."),
        );
    } finally {
      entering.current = false;
      if (mounted.current) {
        setStatus("");
        setJoining(false);
      }
    }
  }

  async function leave(returnHome = true) {
    if (snapshot?.lobby.quick && !snapshot.game && !snapshot.lobby.closed) {
      setCancelling(true);
      try {
        await api("/api/quick-match/cancel", { roomId: snapshot.lobby.id });
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : tr("Không hủy được ghép trận.", "Cannot cancel matchmaking."),
        );
        return;
      } finally {
        setCancelling(false);
      }
      if (!mounted.current) return;
    } else remote.current?.lobby({ type: "leave" });
    remote.current?.dispose();
    remote.current = null;
    sessionStorage.removeItem("hidden-chess-room");
    setSnapshot(null);
    setPremove(null);
    setConnection("");
    setFinding(false);
    if (returnHome && (inlineInvite || onMatched || snapshot?.lobby.quick))
      navigate("home");
  }

  const lobby = snapshot?.lobby;
  const game = snapshot?.game ?? null;
  const analysis = useGameAnalysis(game);
  const gameAnalysis = analysis.active
    ? { ...analysis, active: analysis.active }
    : null;
  const side = snapshot?.side;
  const visibleChat =
    snapshot?.chat.filter(
      (message) => message.side !== side && !seenChat.includes(message.id),
    ).length ?? 0;
  const messages = snapshot?.chat;
  const chatAvailable = !!snapshot?.chatEnabled && !!side;
  useEffect(() => {
    if (!chatOpen || !chatAvailable || !messages) return;
    setSeenChat(
      messages
        .filter((message) => message.side !== side)
        .map((message) => message.id),
    );
  }, [chatOpen, chatAvailable, messages, side]);

  useEffect(() => {
    if (!chatOpen || !chatAvailable) return;
    const history = chatHistory.current;
    if (!history) return;
    const frame = requestAnimationFrame(() => {
      history.scrollTop = history.scrollHeight;
    });
    return () => cancelAnimationFrame(frame);
  }, [chatOpen, chatAvailable, messages]);

  useEffect(() => {
    if (game?.result) setChatOpen(false);
  }, [game?.result, game?.gameId]);

  useEffect(() => {
    const panel = chatPanel.current;
    if (!chatOpen || !chatAvailable || !panel) return;
    const root = panel.ownerDocument.documentElement;
    if (
      !panel.ownerDocument.defaultView?.matchMedia("(min-width:1024px)").matches
    )
      chatClose.current?.focus({ preventScroll: true });
    const viewport = window.visualViewport;
    const update = () => {
      if (viewport)
        root.style.setProperty(
          "--chat-keyboard",
          `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`,
        );
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    return () => {
      root.style.removeProperty("--chat-keyboard");
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
    };
  }, [chatOpen, chatAvailable]);

  function closeChat() {
    setChatOpen(false);
    const toggle = chatToggle.current;
    const movesTab = toggle?.ownerDocument.getElementById("game-moves-tab");
    (movesTab ?? toggle)?.focus({ preventScroll: true });
  }
  const canSend = !connection && !lobby?.closed;
  async function send(command: Envelope["command"]) {
    if (command.type === "rematch" && !(await canStart().catch(() => false))) {
      setError(
        tr(
          "Chỉ có thể chơi tối đa 20 ván cùng lúc.",
          "You can play up to 20 games at once.",
        ),
      );
      return;
    }
    if (command.type === "move" || command.type === "promote") sound.enable();
    if (canSend && game) setError("");
    if (canSend && game) {
      const sent = remote.current?.trySend({
        id: crypto.randomUUID(),
        gameId: game.gameId,
        revision: game.revision,
        command,
      });
      if (sent && command.type === "move")
        setPreview({
          move: command.move,
          revision: game.revision,
          gameId: game.gameId,
        });
    }
  }
  function chat(content: string) {
    const message = content.trim();
    if (
      !message ||
      Array.from(message).length > 200 ||
      !canSend ||
      !chatAvailable
    )
      return;
    remote.current?.lobby({
      type: "chat",
      id: crypto.randomUUID(),
      text: message,
    });
    setText("");
  }

  useEffect(() => {
    if (!finding || error) return;
    const timer = window.setTimeout(
      () =>
        setError(
          tr(
            "Chưa nhận được ván. Hãy kiểm tra kết nối và thử lại.",
            "No match received. Check your connection and try again.",
          ),
        ),
      15000,
    );
    return () => window.clearTimeout(timer);
  }, [finding, error]);

  useEffect(() => {
    if (inlineInvite && game) navigate("online");
  }, [inlineInvite, game, navigate]);

  const inviteStatus = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (lobby?.code || error)
      inviteStatus.current?.scrollIntoView({ block: "nearest" });
  }, [lobby?.code, error]);

  if (inlineInvite) {
    const inviteCode = lobby?.code;
    async function copyCode() {
      if (!inviteCode) return;
      try {
        await navigator.clipboard.writeText(inviteCode);
        setStatus(tr("Đã sao chép", "Copied"));
      } catch {
        setStatus(
          tr(
            "Chọn mã để sao chép thủ công.",
            "Select the code to copy manually.",
          ),
        );
      }
    }
    return (
      <>
        {inviteCode && !lobby.closed && (
          <div className="hc-invite">
            <div>
              {tr("Mã bàn", "Room code")}
              <strong>{inviteCode}</strong>
            </div>
            <button type="button" onClick={() => void copyCode()}>
              {tr("Sao chép", "Copy")}
            </button>
          </div>
        )}
        <div ref={inviteStatus} className="hc-wait">
          <span role="status">
            {error ||
              connection ||
              (lobby?.closed
                ? tr("Bàn đã đóng", "Room closed")
                : status ||
                  (inviteCode
                    ? tr("Đang chờ đối thủ…", "Waiting for opponent…")
                    : tr("Đang tạo bàn…", "Creating room…")))}
          </span>
          {(lobby || error) && (
            <button type="button" onClick={() => void leave()}>
              {tr("Rời bàn", "Leave room")}
            </button>
          )}
        </div>
      </>
    );
  }

  if (finding || cancelling || (lobby?.quick && lobby.closed && !game && error))
    return (
      <dialog
        className="match-search"
        aria-label={tr("Ghép trận nhanh", "Quick match")}
        ref={(dialog) => {
          if (dialog && !dialog.open) dialog.showModal();
        }}
        onCancel={(event) => {
          event.preventDefault();
          if (!cancelling && (lobby || error)) void leave();
        }}
      >
        {!error && <span className="match-spinner" aria-hidden="true" />}
        <p role="status">
          {error ||
            (cancelling
              ? tr("Đang hủy…", "Cancelling…")
              : connection || tr("Đang ghép trận…", "Finding a match…"))}
        </p>
        <button
          disabled={cancelling || (!lobby && !error)}
          onClick={() => void leave()}
        >
          {error && (!lobby || lobby.closed)
            ? tr("Đóng", "Close")
            : tr("Hủy ghép trận", "Cancel search")}
        </button>
      </dialog>
    );

  if ((joining || restoringRoom) && !lobby)
    return <LoadingScreen label={tr("Đang vào bàn…", "Joining room…")} />;

  if (!lobby)
    return (
      <>
        <section className="panel studio-create">
          <div>
            <h3>{tr("Tạo bàn mời", "Create private room")}</h3>
            <p>
              {tr(
                "Giao hữu với bạn bè bằng mã mời.",
                "Play a friend with an invite code.",
              )}
            </p>
            <fieldset className="studio-time">
              <legend>{tr("Thời gian mỗi bên", "Time per player")}</legend>
              {timePresets.map((preset) => (
                <label key={`${preset.minutes}+${preset.increment}`}>
                  <input
                    type="radio"
                    name="invite-time"
                    checked={
                      time.minutes === preset.minutes &&
                      time.increment === preset.increment
                    }
                    onChange={() => setTime(preset)}
                  />
                  <strong>
                    {preset.minutes}+{preset.increment}
                  </strong>
                </label>
              ))}
            </fieldset>
            <button
              className="primary studio-create-button"
              onClick={() => void enter("create")}
            >
              {tr("Tạo bàn", "Create room")}
            </button>
            <button onClick={() => void enter("quick")}>
              {tr("Ghép trận nhanh", "Quick match")}
            </button>
          </div>
          <div className="studio-art" aria-hidden="true">
            <div className="art-tiles" />
            <PieceImage color="b" kind="K" size={136} />
            <PieceImage color="w" kind="A" size={148} />
            <PieceImage color="w" kind="P" size={76} />
          </div>
        </section>
        <section className="panel studio-join">
          <div>
            <h3>{tr("Nhập mã mời", "Enter invite code")}</h3>
            <p>
              {tr(
                "Vào bàn của bạn bè bằng mã 6 ký tự.",
                "Join a friend with a six-character code.",
              )}
            </p>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void enter("join");
            }}
          >
            <input
              aria-label={tr("Mã mời", "Invite code")}
              placeholder={tr("Mã mời", "Invite code")}
              autoComplete="off"
              value={code}
              maxLength={12}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
            <button>{tr("Vào bàn", "Join room")}</button>
          </form>
        </section>
        {(error || connection || status) && (
          <p className="error" role="status">
            {error || connection || status}
          </p>
        )}
      </>
    );

  const orientation = side;
  const label = (color: "w" | "b") => (
    <Player
      view={game}
      capturedThrough={current}
      skin={skin}
      name={
        lobby.bot && color !== side
          ? game?.players[color].replace(/ · Bot$/, "")
          : game?.players[color]
      }
      avatar={
        <span className="player-avatar">
          <Avatar
            id={
              snapshot.playerProfiles?.[color].avatarId ??
              (lobby.bot && color !== side ? lobby.botAvatar : undefined) ??
              "fox"
            }
          />
        </span>
      }
      rating={snapshot.playerProfiles?.[color].rating}
      color={color}
      offset={offset.current}
      initialMs={lobby.minutes * 60000}
      giftLabel={tr("Tặng đối thủ 15 giây", "Give opponent 15 seconds")}
      gift={
        color !== side &&
        canSend &&
        game &&
        !game.result &&
        !game.pendingPromotion
          ? () => send({ type: "gift" })
          : undefined
      }
    />
  );
  const total = game?.history.length ?? 0;
  const current = review ?? total;
  const openAnalysis =
    game?.result && game.result.reason !== "opening-timeout"
      ? () => analysis.open(current)
      : undefined;
  function goTo(ply: number) {
    setReview(ply === total ? null : ply);
  }
  function step(delta: -1 | 1) {
    if (gameAnalysis) {
      const ply = gameAnalysis.active.ply + delta;
      if (ply >= 0 && ply <= total) analysis.goTo(ply);
      return;
    }
    if (!game || game.pendingPromotion) return;
    const ply = current + delta;
    if (ply < 0 || ply > total) return;
    goTo(ply);
  }
  const last = game?.history[current - 1];
  const yourTurn = !!game && game.sideToMove === side;
  const premoving =
    !!game && !!side && !yourTurn && !game.result && !game.pendingPromotion;
  const premoveChoices =
    premoving && side
      ? premoveMoves(game.board, side, game.rulesVersion)
      : undefined;
  const pending =
    preview &&
    game &&
    preview.gameId === game.gameId &&
    preview.revision === game.revision &&
    review === null &&
    !connection
      ? preview.move
      : undefined;
  const offer = game?.offer;
  const link = new URL("/join", location.href);
  link.searchParams.set("code", lobby.code);
  const heading = (
    <h2>
      {lobby.quick
        ? lobby.mode === "ranked"
          ? tr("Ghép trận nhanh · Xếp hạng", "Quick match · Ranked")
          : tr("Ghép trận nhanh", "Quick match")
        : `${lobby.mode === "ranked" ? tr("Xếp hạng", "Ranked") : tr("Giao hữu", "Casual")} · ${lobby.code}`}
    </h2>
  );
  const copyLabel = tr("Sao chép link", "Copy link");
  const copyLink = !lobby.quick && (
    <button
      type="button"
      className="game-copy"
      aria-label={copyLabel}
      title={copyLabel}
      onClick={() => {
        void navigator.clipboard
          .writeText(link.href)
          .then(() => setStatus(tr("Đã sao chép liên kết.", "Link copied.")))
          .catch(() => setStatus(link.href));
      }}
    >
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
      </svg>
    </button>
  );
  const leaveButton = (
    <button disabled={cancelling} onClick={() => void leave()}>
      {tr("Rời bàn", "Leave room")}
    </button>
  );
  function returnToLobby() {
    sessionStorage.removeItem("hidden-chess-room");
    navigate("home");
  }
  async function findNewOpponent() {
    if (!lobby) return;
    await leave(false);
    setChatOpen(false);
    setSeenChat([]);
    setText("");
    await enter("quick", {
      kind: "quick",
      code: "",
      mode: lobby.mode,
      minutes: lobby.minutes,
      increment: lobby.increment,
    });
  }
  const unreadChat = !chatOpen && visibleChat > 0;
  const chatButton = (wide: boolean) =>
    chatAvailable && (
      <button
        ref={chatToggle}
        className="room-chat-toggle"
        type="button"
        role={wide ? "tab" : undefined}
        id={wide ? "game-chat-tab" : undefined}
        aria-label={
          unreadChat
            ? tr("Chat · tin nhắn mới", "Chat · unread messages")
            : "Chat"
        }
        aria-selected={wide ? chatOpen : undefined}
        aria-expanded={wide ? undefined : chatOpen}
        aria-controls="room-chat"
        onClick={() => (chatOpen ? !wide && closeChat() : setChatOpen(true))}
      >
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        >
          <path d="M4 5h16v11H9l-5 4z" />
          <path d="M8 10h8" />
        </svg>
        {wide && "Chat"}
        {unreadChat && <span className="chat-dot" aria-hidden="true" />}
      </button>
    );
  const chatContent = chatOpen && chatAvailable && (
    <section
      className="room-chat"
      id="room-chat"
      ref={chatPanel}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          closeChat();
        }
      }}
      aria-label={tr("Trò chuyện", "Chat")}
    >
      <header className="chat-header">
        <button
          ref={chatClose}
          className="chat-close"
          type="button"
          aria-label={tr("Đóng chat", "Close chat")}
          title={tr("Đóng chat", "Close chat")}
          onClick={closeChat}
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <h3>{tr("Chat", "Chat")}</h3>
        {game && side && (
          <ChatClocks
            view={game}
            offset={offset.current}
            side={side}
            initialMs={lobby.minutes * 60000}
          />
        )}
      </header>
      {game && side && !game.result && game.sideToMove === side && (
        <button type="button" className="chat-turn" onClick={closeChat}>
          {tr("Đến lượt bạn", "Your turn")}
        </button>
      )}
      {error && (
        <p className="error chat-error" role="alert">
          {error}
        </p>
      )}
      <ul ref={chatHistory} className="history" aria-live="polite">
        {snapshot.chat.map((entry) => (
          <li key={entry.side + entry.id}>
            {colorName(entry.side)} · {entry.text}
          </li>
        ))}
      </ul>
      <div className="actions chat-emojis">
        {emojis.map((emoji) => (
          <button
            key={emoji}
            type="button"
            disabled={!canSend}
            onClick={() => chat(emoji)}
          >
            {emoji}
          </button>
        ))}
      </div>
      <form
        className="actions chat-compose"
        onSubmit={(event) => {
          event.preventDefault();
          chat(text);
        }}
      >
        <input
          aria-label={tr("Tin nhắn", "Message")}
          placeholder={tr("Nhập tin nhắn", "Write a message")}
          value={text}
          maxLength={400}
          onChange={(event) => setText(event.target.value)}
        />
        <button
          disabled={
            !canSend || !text.trim() || Array.from(text.trim()).length > 200
          }
        >
          {tr("Gửi", "Send")}
        </button>
      </form>
    </section>
  );
  const controls = (chatTab: ReactNode) => {
    if (!game || !side) return null;
    const recordStrip = (
      <div
        id="game-moves"
        className="record-strip"
        role={chatTab ? "tabpanel" : undefined}
        aria-labelledby={chatTab ? "game-moves-tab" : undefined}
      >
        <RecordNav
          current={current}
          total={total}
          disabled={!!game.pendingPromotion}
          goTo={goTo}
        />
        <MoveHistory
          history={game.history}
          current={current}
          replay={
            game.pendingPromotion ? undefined : (index) => goTo(index + 1)
          }
        />
      </div>
    );
    return (
      <section className="game-panel">
        {chatTab && (
          <div
            className="game-tabs"
            role="tablist"
            aria-label={tr("Thông tin ván", "Game details")}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                return;
              event.preventDefault();
              const activeTab =
                event.currentTarget.querySelector<HTMLButtonElement>(
                  '[aria-selected="false"]',
                );
              activeTab?.click();
              activeTab?.focus();
            }}
          >
            <button
              id="game-moves-tab"
              type="button"
              role="tab"
              aria-controls="game-moves"
              aria-selected={!chatOpen}
              onClick={() => setChatOpen(false)}
            >
              {tr("Nước đi", "Moves")}
            </button>
            {chatTab}
          </div>
        )}
        {chatTab ? chatContent || recordStrip : recordStrip}
        {!chatTab && chatContent}
        {error && !(chatOpen && chatAvailable) && (
          <p role="alert" className="error game-feedback">
            {error}
          </p>
        )}
        {(connection || status) && (
          <p className="game-feedback" role="status">
            {connection || status}
          </p>
        )}
        {game.result ? (
          <>
            {snapshot.ratingBlocked || snapshot.ratingPending ? (
              <p className="game-feedback" role="status">
                {snapshot.ratingBlocked
                  ? tr("Kết quả Elo cần đối soát.", "Rating needs review.")
                  : tr("Đang cập nhật Elo…", "Updating rating…")}
              </p>
            ) : null}
            <ResultCard
              view={game}
              side={side}
              popup={dismissedResult !== game.gameId}
              dismiss={() => setDismissedResult(game.gameId)}
              rating={snapshot.rating?.[side]}
              analyze={openAnalysis}
              newOpponent={() => void findNewOpponent()}
              newOpponentDisabled={snapshot.ratingPending}
              again={() => void send({ type: "rematch" })}
              againDisabled={!canSend}
            />
          </>
        ) : (
          <>
            {premove && (
              <div className="actions game-feedback">
                <button onClick={() => setPremove(null)}>
                  {tr("Bỏ nước đi trước", "Cancel premove")}
                </button>
              </div>
            )}
            {offer && (
              <div className="actions game-feedback">
                <p>
                  {colorName(offer.by)} {tr("xin", "requests")}{" "}
                  {offer.kind === "draw"
                    ? tr("hòa", "a draw")
                    : tr("hoàn nước", "a takeback")}
                </p>
                {offer.by === side ? (
                  <button
                    disabled={!canSend}
                    onClick={() =>
                      send({ type: "withdraw", offerId: offer.id })
                    }
                  >
                    {tr("Rút đề nghị", "Withdraw offer")}
                  </button>
                ) : (
                  [true, false].map((accept) => (
                    <button
                      disabled={!canSend}
                      key={String(accept)}
                      onClick={() =>
                        send({ type: "reply", offerId: offer.id, accept })
                      }
                    >
                      {accept
                        ? tr("Đồng ý", "Accept")
                        : tr("Từ chối", "Decline")}
                    </button>
                  ))
                )}
              </div>
            )}
            <MoveActions
              draw={
                canSend &&
                !offer &&
                !game.pendingPromotion &&
                !lobby.bot &&
                review === null
                  ? () => send({ type: "offer", kind: "draw" })
                  : undefined
              }
              resign={
                canSend && review === null
                  ? () => send({ type: "resign" })
                  : undefined
              }
              undo={
                canSend &&
                review === null &&
                !offer &&
                !game.pendingPromotion &&
                !lobby.bot &&
                game.undoBy === side &&
                game.mode !== "ranked"
                  ? () => send({ type: "offer", kind: "undo" })
                  : undefined
              }
            />
          </>
        )}
      </section>
    );
  };
  return game && orientation && (!lobby.closed || gameAnalysis) ? (
    <StitchGame
      label={`${lobby.quick ? tr("Ghép nhanh", "Quick match") : `${tr("Bàn", "Room")} ${lobby.code}`} · ${lobby.minutes}+${lobby.increment}`}
      top={label(opposite(orientation))}
      bottom={label(orientation)}
      controls={controls}
      navigate={navigate}
      back={gameAnalysis ? analysis.close : returnToLobby}
      backLabel={gameAnalysis ? tr("Thoát xem lại", "Exit review") : undefined}
      step={step}
      headerActions={copyLink}
      chatToggle={gameAnalysis ? undefined : chatButton}
      board={
        <Board
          prepareSound={sound.enable}
          queenImpact={sound.queenImpact}
          key={game.gameId}
          gameId={game.gameId}
          live={review === null && !connection}
          ply={game.history.length}
          preview={pending}
          board={
            review === null ? game.board : reviewBoard(game.history, review)
          }
          orientation={orientation}
          skin={skin}
          moves={
            review === null && yourTurn && canSend && !pending ? game.moves : []
          }
          premoves={review === null && canSend ? premoveChoices : undefined}
          premove={review === null ? premove : null}
          queuePremove={setPremove}
          cancelPremove={() => setPremove(null)}
          play={(move) => send({ type: "move", move })}
          promotion={
            game.pendingPromotion && yourTurn
              ? {
                  to: game.pendingPromotion.to,
                  color: game.sideToMove,
                  disabled: !canSend,
                  choose: (choice) => send({ type: "promote", choice }),
                }
              : undefined
          }
          last={game.pendingPromotion ?? last}
          checked={
            review === null
              ? game.check
                ? game.sideToMove
                : undefined
              : last?.check
                ? opposite(last.color)
                : undefined
          }
        />
      }
      {...(gameAnalysis && {
        board: (
          <AnalysisBoard
            analysis={gameAnalysis}
            orientation={orientation}
            skin={skin}
          />
        ),
        controls: (
          <AnalysisPanel
            analysis={gameAnalysis}
            history={game.history}
            footer={
              game.result && (
                <ReviewResult
                  view={game}
                  side={side ?? null}
                  newOpponent={() => {
                    analysis.close();
                    void findNewOpponent();
                  }}
                  newOpponentDisabled={snapshot.ratingPending}
                  again={() => {
                    analysis.close();
                    void send({ type: "rematch" });
                  }}
                  againDisabled={!canSend}
                />
              )
            }
          />
        ),
      })}
    />
  ) : (
    <div className="studio-room">
      <section className="panel">
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {heading}
        <p role="status">
          {connection ||
            status ||
            (lobby.closed
              ? tr("Bàn đã đóng.", "Room closed.")
              : lobby.guest
                ? tr("Đang mở ván…", "Starting game…")
                : tr("Đang đợi đối thủ", "Waiting for opponent"))}
        </p>
        <div className="actions">
          {openAnalysis && (
            <button onClick={openAnalysis}>{tr("Xem lại", "Review")}</button>
          )}
          {lobby.quick && game?.result && (
            <button
              disabled={snapshot.ratingPending}
              onClick={() => void findNewOpponent()}
            >
              {tr("Đối thủ mới", "New opponent")}
            </button>
          )}
          {copyLink}
          {leaveButton}
        </div>
      </section>
    </div>
  );
}
