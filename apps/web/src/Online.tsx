import { Avatar } from "./Avatar";
import { tr } from "./language";
import { StitchGame } from "./stitch/Stitch";
import type { Destination, RoomIntent } from "./stitch/Stitch";
import { useEffect, useRef, useState } from "react";
import { formatSquare, premoveMoves } from "@hidden-chess/engine";
import type { Move } from "@hidden-chess/engine";
import { opposite } from "@hidden-chess/engine/game";
import { Player, GameStatus, RecordNav, ResultCard } from "./GamePanel";
import { AnalysisBoard, AnalysisPanel, useGameAnalysis } from "./GameAnalysis";
import type { GameAudio } from "./GamePanel";
import { LoadingScreen } from "./LoadingScreen";
import { reviewBoard } from "./reviewBoard";
import {
  timePresets,
  type Envelope,
  type TimeControl,
} from "@hidden-chess/match";
import { Board, colorName, PieceImage } from "./Board";
import { activeRoomKey, api, RemoteSession } from "./remote";
import type { Snapshot } from "./remote";
import { MoveHistory } from "./MoveHistory";
import { settlePremove } from "./premove";

const emojis = ["🙂", "👏", "🤝", "♟️", "👋"];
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
  const [flipped, setFlipped] = useState(false);
  const [review, setReview] = useState<number | null>(null);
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
  const [muted, setMuted] = useState(false);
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
      setFlipped(false);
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
    if (!chatOpen || !chatAvailable || muted || !messages) return;
    setSeenChat(
      messages
        .filter((message) => message.side !== side)
        .map((message) => message.id),
    );
    const history = chatHistory.current;
    if (history) history.scrollTop = history.scrollHeight;
  }, [chatOpen, chatAvailable, messages, muted, side]);

  useEffect(() => {
    const panel = chatPanel.current;
    if (!chatOpen || !chatAvailable || !panel) return;
    chatClose.current?.focus({ preventScroll: true });
    const viewport = window.visualViewport;
    const update = () => {
      if (viewport)
        panel.style.setProperty(
          "--chat-keyboard",
          `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`,
        );
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
    };
  }, [chatOpen, chatAvailable]);

  function closeChat() {
    setChatOpen(false);
    chatToggle.current?.focus({ preventScroll: true });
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

  const orientation = side && flipped ? opposite(side) : side;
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
  const copyLink = !lobby.quick && (
    <button
      onClick={() => {
        void navigator.clipboard
          .writeText(link.href)
          .then(() => setStatus(tr("Đã sao chép liên kết.", "Link copied.")))
          .catch(() => setStatus(link.href));
      }}
    >
      {tr("Sao chép link", "Copy link")}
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
  const newOpponent = lobby.quick && !!game?.result && (
    <button
      className="new-opponent"
      disabled={snapshot.ratingPending}
      type="button"
      onClick={() => void findNewOpponent()}
    >
      {tr("Đối thủ mới", "New opponent")}
    </button>
  );
  const controls = (
    <section
      className={game?.result && !lobby.closed ? "panel finished" : "panel"}
    >
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {(!game || lobby.closed) && (newOpponent || heading)}
      {game && !lobby.closed ? (
        <>
          {(connection || status) && (
            <p role="status">{connection || status}</p>
          )}
          <GameStatus view={game} />
        </>
      ) : (
        <p role="status">
          {connection ||
            status ||
            (lobby.closed
              ? tr("Bàn đã đóng.", "Room closed.")
              : lobby.guest
                ? tr("Đang mở ván…", "Starting game…")
                : lobby.isOwner
                  ? tr("Đang đợi đối thủ", "Waiting for opponent")
                  : tr(
                      "Chưa thể vào ván xếp hạng.",
                      "Could not start the ranked game.",
                    ))}
        </p>
      )}
      {premove && game && !game.result ? (
        <div className="actions">
          <p>
            {tr("Nước đi trước:", "Premove:")} {formatSquare(premove.from)} →{" "}
            {formatSquare(premove.to)}
          </p>
          <button onClick={() => setPremove(null)}>
            {tr("Bỏ nước đi trước", "Cancel premove")}
          </button>
        </div>
      ) : premoving && review === null ? (
        <p className="hint">
          {tr(
            "Chưa tới lượt: chạm hoặc kéo quân để xếp nước đi trước.",
            "Tap or drag a piece to queue a premove while you wait.",
          )}
        </p>
      ) : null}
      {(!game || lobby.closed) && (
        <div className="actions">
          {openAnalysis && (
            <button className="analysis-open" onClick={openAnalysis}>
              {tr("Xem lại", "Review")}
            </button>
          )}
          {copyLink}
          {leaveButton}
        </div>
      )}
      {game && side && !lobby.closed && (
        <>
          {snapshot.rating && (
            <p>
              {tr("Elo của bạn", "Your Elo")} {snapshot.rating[side].before} →{" "}
              {snapshot.rating[side].after}
            </p>
          )}
          {snapshot.ratingBlocked ? (
            <p role="status">
              {tr("Kết quả Elo cần đối soát.", "Rating needs review.")}
            </p>
          ) : (
            snapshot.ratingPending && (
              <p role="status">
                {tr("Đang cập nhật Elo…", "Updating rating…")}
              </p>
            )
          )}
          {game.result && (
            <div className="actions">
              {openAnalysis && (
                <button className="analysis-open" onClick={openAnalysis}>
                  {tr("Xem lại", "Review")}
                </button>
              )}
              <button
                disabled={!canSend || game.rematch.includes(side)}
                onClick={() => send({ type: "rematch" })}
              >
                {tr("Tái đấu", "Rematch")}
              </button>
            </div>
          )}
          {offer && (
            <div className="actions">
              <p>
                {colorName(offer.by)} {tr("xin", "requests")}{" "}
                {offer.kind === "draw"
                  ? tr("hòa", "a draw")
                  : tr("hoàn nước", "a takeback")}
                .
              </p>
              {offer.by === side ? (
                <button
                  disabled={!canSend}
                  onClick={() => send({ type: "withdraw", offerId: offer.id })}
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
                    {accept ? tr("Đồng ý", "Accept") : tr("Từ chối", "Decline")}
                  </button>
                ))
              )}
            </div>
          )}
          {newOpponent ? (
            <div className="room-tools">{newOpponent}</div>
          ) : (
            <div className="room-tools">
              {heading}{" "}
              {game.result ? (
                leaveButton
              ) : (
                <button
                  className="room-back"
                  type="button"
                  onClick={returnToLobby}
                >
                  {tr("Về sảnh", "Back to lobby")}
                </button>
              )}
            </div>
          )}
          {review !== null && (
            <button onClick={() => setReview(null)}>
              {tr("Về thế cuối", "Latest position")}
            </button>
          )}
          <MoveHistory
            history={game.history}
            finished={!!game.result}
            current={current}
            replay={
              game.pendingPromotion ? undefined : (index) => goTo(index + 1)
            }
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
              canSend && !game.result && review === null
                ? () => {
                    if (
                      window.confirm(
                        tr("Bạn muốn đầu hàng?", "Resign this game?"),
                      )
                    )
                      send({ type: "resign" });
                  }
                : undefined
            }
            undo={
              canSend &&
              !game.result &&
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
          {chatAvailable && (
            <button
              ref={chatToggle}
              className="room-chat-toggle"
              type="button"
              aria-expanded={chatOpen}
              aria-controls={chatOpen ? "room-chat" : undefined}
              onClick={() => (chatOpen ? closeChat() : setChatOpen(true))}
            >
              Chat
              {!chatOpen && !muted && visibleChat ? ` (${visibleChat})` : ""}
            </button>
          )}
          {chatOpen && chatAvailable && (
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
              <header>
                <h3>{tr("Trò chuyện", "Chat")}</h3>
                <button ref={chatClose} type="button" onClick={closeChat}>
                  {tr("Đóng chat", "Close chat")}
                </button>
              </header>
              <button type="button" onClick={() => setMuted(!muted)}>
                {muted
                  ? tr("Hiện tin nhắn", "Show messages")
                  : tr("Ẩn tin nhắn", "Hide messages")}
              </button>
              {!muted && (
                <>
                  <ul ref={chatHistory} className="history" aria-live="polite">
                    {snapshot.chat.map((entry) => (
                      <li key={entry.side + entry.id}>
                        {colorName(entry.side)} · {entry.text}
                      </li>
                    ))}
                  </ul>
                  <form
                    className="actions"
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
                        !canSend ||
                        !text.trim() ||
                        Array.from(text.trim()).length > 200
                      }
                    >
                      {tr("Gửi", "Send")}
                    </button>
                  </form>
                  <div className="actions">
                    {emojis.map((emoji) => (
                      <button
                        key={emoji}
                        disabled={!canSend}
                        onClick={() => chat(emoji)}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}
        </>
      )}
    </section>
  );
  return game && orientation && (!lobby.closed || gameAnalysis) ? (
    <StitchGame
      label={`${lobby.quick ? tr("Ghép nhanh", "Quick match") : `${tr("Bàn", "Room")} ${lobby.code}`} · ${lobby.minutes}+${lobby.increment}`}
      top={label(opposite(orientation))}
      bottom={label(orientation)}
      controls={
        <>
          <RecordNav
            current={current}
            total={total}
            disabled={!!game.pendingPromotion}
            goTo={goTo}
            flip={() => setFlipped(!flipped)}
            sound={sound}
          >
            {copyLink}
          </RecordNav>
          {controls}
        </>
      }
      navigate={navigate}
      board={
        <Board
          children={
            <ResultCard
              view={game}
              live={review === null && !connection}
              analyze={openAnalysis}
              side={side ?? null}
              rating={side ? snapshot.rating?.[side] : undefined}
              newOpponent={side ? () => void findNewOpponent() : undefined}
              newOpponentDisabled={snapshot.ratingPending}
              again={() => send({ type: "rematch" })}
            />
          }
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
            flip={() => setFlipped(!flipped)}
            sound={sound}
          />
        ),
      })}
    />
  ) : (
    <div className="studio-room">{controls}</div>
  );
}
