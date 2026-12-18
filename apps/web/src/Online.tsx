import { StitchGame } from "./stitch/Stitch";
import type { Destination, RoomIntent } from "./stitch/Stitch";
import { useEffect, useRef, useState } from "react";
import { formatSquare, premoveMoves } from "@hidden-chess/engine";
import type { Move } from "@hidden-chess/engine";
import { opposite } from "@hidden-chess/engine/game";
import { Player, GameStatus, RecordNav } from "./GamePanel";
import type { GameAudio } from "./GamePanel";
import { reviewBoard } from "./reviewBoard";
import {
  timePresets,
  type Envelope,
  type TimeControl,
} from "@hidden-chess/match";
import { Board, colorName, PieceImage } from "./Board";
import { api, RemoteSession } from "./remote";
import type { Snapshot } from "./remote";
import { MoveHistory } from "./MoveHistory";
import { settlePremove } from "./premove";

const emojis = ["🙂", "👏", "🤝", "♟️", "👋"];
export function Online({
  sound,
  skin,
  intent,
  onMatched,
  navigate,
}: {
  sound: GameAudio;
  skin?: string;
  intent?: RoomIntent;
  onMatched?: () => void;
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
  const [finding, setFinding] = useState(intent?.kind === "quick");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [connection, setConnection] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [time, setTime] = useState<TimeControl>({ minutes: 5, increment: 0 });
  const [text, setText] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [premove, setPremove] = useState<Move | null>(null);
  const [seenChat, setSeenChat] = useState<number>(0);
  const [muted, setMuted] = useState(false);
  const [now, setNow] = useState(0);
  const offset = useRef(0);
  const remote = useRef<RemoteSession | null>(null);
  const entering = useRef(false);
  const mounted = useRef(false);

  function receive(next: Snapshot) {
    const previous = previousGame.current;
    previousGame.current = next.game;
    if (next.lobby.quick) {
      setFinding(!next.game && !next.lobby.closed);
      if (next.game && !previous) onMatched?.();
    }
    if (next.game) sound.play(previous, next.game);
    if (next.game?.gameId !== previous?.gameId) setFlipped(false);
    if (
      next.game?.gameId !== previous?.gameId ||
      next.game?.history.length !== previous?.history.length ||
      next.game?.pendingPromotion ||
      (next.game?.result && !previous?.result)
    )
      setReview(null);
    offset.current = next.serverNow - performance.now();
    setNow(next.serverNow);
    setSnapshot(next);
  }

  function connect(room: Snapshot) {
    remote.current?.dispose();
    receive(room);
    sessionStorage.setItem("hidden-chess-room", room.lobby.id);
    remote.current = new RemoteSession(
      room.lobby.id,
      receive,
      setConnection,
      setError,
    );
  }

  useEffect(() => {
    mounted.current = true;
    const roomId = sessionStorage.getItem("hidden-chess-room");
    if (intent) void enter(intent.kind, intent);
    else if (roomId)
      remote.current = new RemoteSession(
        roomId,
        receive,
        setConnection,
        setError,
      );
    const timer = window.setInterval(
      () => setNow(performance.now() + offset.current),
      100,
    );
    const wake = () => remote.current?.reconnect();
    document.addEventListener("visibilitychange", wake);
    return () => {
      mounted.current = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      remote.current?.dispose();
    };
  }, []);

  useEffect(() => {
    setPremove(null);
  }, [snapshot?.game?.gameId]);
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
    if (outcome.move)
      remote.current?.send({
        id: crypto.randomUUID(),
        gameId: game.gameId,
        revision: game.revision,
        command: { type: "move", move: outcome.move },
      });
    else setError("Nước đi trước không còn hợp lệ nên đã bỏ.");
  }, [premove, snapshot, connection]);

  async function enter(kind: RoomIntent["kind"], selection?: RoomIntent) {
    if (entering.current) return;
    entering.current = true;
    setError("");
    setFinding(kind === "quick");
    setStatus("");
    try {
      await api("/api/guest", {});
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
                minutes: selection?.minutes ?? time.minutes,
                increment: selection?.increment ?? time.increment,
              })
            : await api<Snapshot>("/api/rooms/join", {
                code: selection?.code ?? code,
              });
      if (mounted.current) connect(room);
    } catch (cause) {
      if (mounted.current)
        setError(cause instanceof Error ? cause.message : "Không mở được bàn.");
    } finally {
      entering.current = false;
      if (mounted.current) setStatus("");
    }
  }

  async function leave() {
    if (snapshot?.lobby.quick && !snapshot.game) {
      setCancelling(true);
      try {
        await api("/api/quick-match/cancel", { roomId: snapshot.lobby.id });
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Không hủy được ghép trận.",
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
    if (onMatched || snapshot?.lobby.quick) navigate("home");
  }

  const lobby = snapshot?.lobby;
  const game = snapshot?.game ?? null;
  const side = snapshot?.side;
  const ready = lobby?.isOwner ? lobby.ownerReady : lobby?.guestReady;
  const visibleChat =
    snapshot?.chat.filter(
      (message) => message.at > seenChat && message.side !== side,
    ).length ?? 0;
  const canSend = !connection && !lobby?.closed;
  function send(command: Envelope["command"]) {
    if (command.type === "move" || command.type === "promote") sound.enable();
    if (canSend && game) setError("");
    if (canSend && game)
      remote.current?.send({
        id: crypto.randomUUID(),
        gameId: game.gameId,
        revision: game.revision,
        command,
      });
  }
  function chat(content: string) {
    if (!content.trim() || !canSend) return;
    remote.current?.lobby({
      type: "chat",
      id: crypto.randomUUID(),
      text: content,
    });
    setText("");
  }

  if (finding || cancelling)
    return (
      <dialog
        className="match-search"
        aria-label="Ghép trận nhanh"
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
            (cancelling ? "Đang hủy…" : connection || "Đang ghép trận…")}
        </p>
        <button
          disabled={cancelling || (!lobby && !error)}
          onClick={() => void leave()}
        >
          {error && !lobby ? "Đóng" : "Hủy ghép trận"}
        </button>
      </dialog>
    );

  if (!lobby)
    return (
      <>
        <section className="panel studio-create">
          <div>
            <h3>Tạo bàn mời</h3>
            <p>Giao hữu với bạn bè bằng mã mời.</p>
            <fieldset className="studio-time">
              <legend>Thời gian mỗi bên</legend>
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
              Tạo bàn
            </button>
            <button onClick={() => void enter("quick")}>Ghép trận nhanh</button>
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
            <h3>Nhập mã mời</h3>
            <p>Vào bàn của bạn bè bằng mã 6 ký tự.</p>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void enter("join");
            }}
          >
            <input
              aria-label="Mã mời"
              placeholder="Mã mời"
              autoComplete="off"
              value={code}
              maxLength={12}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
            <button>Vào bàn</button>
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
      name={lobby.quick ? (color === side ? "Bạn" : "Đối thủ") : undefined}
      color={color}
      now={now}
      initialMs={lobby.minutes * 60000}
      giftLabel="Tặng đối thủ 15 giây"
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
  function goTo(ply: number) {
    setReview(ply === total ? null : ply);
  }
  const last = game?.history[current - 1];
  const yourTurn = !!game && game.sideToMove === side;
  const premoving =
    !!game && !!side && !yourTurn && !game.result && !game.pendingPromotion;
  const premoveChoices =
    premoving && side ? premoveMoves(game.board, side) : undefined;
  const offer = game?.offer;
  const link = new URL("/join", location.href);
  link.searchParams.set("code", lobby.code);
  const heading = (
    <h2>
      {lobby.quick
        ? "Ghép trận nhanh"
        : `${lobby.mode === "ranked" ? "Xếp hạng" : "Giao hữu"} · ${lobby.code}`}
    </h2>
  );
  const copyLink = !lobby.quick && (
    <button
      onClick={() => {
        void navigator.clipboard
          .writeText(link.href)
          .then(() => setStatus("Đã sao chép liên kết."))
          .catch(() => setStatus(link.href));
      }}
    >
      Sao chép link
    </button>
  );
  const leaveButton = (
    <button disabled={cancelling} onClick={() => void leave()}>
      Rời bàn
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
      {(!game || lobby.closed) && heading}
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
            (lobby.closed ? "Bàn đã đóng." : "Đang chờ sẵn sàng")}
        </p>
      )}
      {premove && game && !game.result ? (
        <div className="actions">
          <p>
            Nước đi trước: {formatSquare(premove.from)} →{" "}
            {formatSquare(premove.to)}
          </p>
          <button onClick={() => setPremove(null)}>Bỏ nước đi trước</button>
        </div>
      ) : premoving && review === null ? (
        <p className="hint">
          Chưa tới lượt: chạm hoặc kéo quân để xếp nước đi trước.
        </p>
      ) : null}
      {(!game || lobby.closed) && (
        <div className="actions">
          {copyLink}
          {leaveButton}
        </div>
      )}
      {!game && !lobby.closed && !lobby.quick && (
        <>
          <p>
            {lobby.owner} {lobby.ownerReady ? "· Sẵn sàng" : "· Chưa sẵn sàng"}
          </p>
          <p>
            {lobby.guest
              ? `${lobby.guest} ${lobby.guestReady ? "· Sẵn sàng" : "· Chưa sẵn sàng"}`
              : "Đang chờ người thứ hai"}
          </p>
          <div className="actions">
            <button
              disabled={!canSend}
              className="primary"
              onClick={() =>
                remote.current?.lobby({
                  type: "ready",
                  ready: !ready,
                  revision: lobby.revision,
                })
              }
            >
              {ready ? "Hủy sẵn sàng" : "Sẵn sàng"}
            </button>
            {!lobby.isOwner && (
              <span>
                Thời gian {lobby.minutes}+{lobby.increment}
              </span>
            )}
            {lobby.isOwner && (
              <>
                <label>
                  Thời gian{" "}
                  <select
                    disabled={!canSend}
                    value={`${lobby.minutes}+${lobby.increment}`}
                    onChange={(event) =>
                      remote.current?.lobby({
                        type: "configure",
                        ...timePresets[event.target.selectedIndex],
                        mode: lobby.mode,
                        revision: lobby.revision,
                      })
                    }
                  >
                    {timePresets.map(({ minutes, increment }) => (
                      <option
                        key={`${minutes}+${increment}`}
                        value={`${minutes}+${increment}`}
                      >
                        {minutes}+{increment}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  disabled={!canSend || !lobby.rankedAvailable}
                  onClick={() =>
                    remote.current?.lobby({
                      type: "configure",
                      minutes: lobby.minutes,
                      increment: lobby.increment,
                      mode: lobby.mode === "ranked" ? "friendly" : "ranked",
                      revision: lobby.revision,
                    })
                  }
                >
                  {lobby.mode === "ranked"
                    ? "Đổi sang giao hữu"
                    : "Đổi sang xếp hạng"}
                </button>
              </>
            )}
          </div>
        </>
      )}
      {game && side && !lobby.closed && (
        <>
          {snapshot.rating && (
            <p>
              Elo của bạn {snapshot.rating[side].before} →{" "}
              {snapshot.rating[side].after}
            </p>
          )}
          {snapshot.ratingBlocked ? (
            <p role="status">Kết quả Elo cần đối soát.</p>
          ) : (
            snapshot.ratingPending && <p role="status">Đang cập nhật Elo…</p>
          )}
          {game.result && (
            <div className="actions">
              <button
                disabled={!canSend || game.rematch.includes(side)}
                onClick={() => send({ type: "rematch" })}
              >
                Tái đấu
              </button>
            </div>
          )}
          {offer && (
            <div className="actions">
              <p>
                {colorName(offer.by)} xin{" "}
                {offer.kind === "draw" ? "hòa" : "hoàn nước"}.
              </p>
              {offer.by === side ? (
                <button
                  disabled={!canSend}
                  onClick={() => send({ type: "withdraw", offerId: offer.id })}
                >
                  Rút đề nghị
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
                    {accept ? "Đồng ý" : "Từ chối"}
                  </button>
                ))
              )}
            </div>
          )}
          <div className="room-tools">
            {heading}{" "}
            <button
              disabled={!snapshot.chatEnabled}
              onClick={() => {
                setChatOpen(!chatOpen);
                setSeenChat(snapshot.chat.at(-1)?.at ?? 0);
              }}
            >
              Chat
              {!chatOpen && !muted && visibleChat ? ` (${visibleChat})` : ""}
            </button>
            {leaveButton}
          </div>
          {chatOpen && snapshot.chatEnabled && (
            <section className="room-chat" aria-label="Trò chuyện">
              <button onClick={() => setMuted(!muted)}>
                {muted ? "Hiện tin nhắn" : "Ẩn tin nhắn"}
              </button>
              {!muted && (
                <>
                  <ul className="history" aria-live="polite">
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
                      aria-label="Tin nhắn"
                      value={text}
                      maxLength={400}
                      onChange={(event) => setText(event.target.value)}
                    />
                    <button disabled={!canSend}>Gửi</button>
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
          {review !== null && (
            <button onClick={() => setReview(null)}>Về thế cuối</button>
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
                    if (window.confirm("Bạn muốn đầu hàng?"))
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
        </>
      )}
    </section>
  );
  return game && orientation && !lobby.closed ? (
    <StitchGame
      label={`${lobby.quick ? "Ghép nhanh" : `Bàn ${lobby.code}`} · ${lobby.minutes}+${lobby.increment}`}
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
          key={game.gameId}
          board={
            review === null ? game.board : reviewBoard(game.history, review)
          }
          orientation={orientation}
          skin={skin}
          moves={review === null && yourTurn && canSend ? game.moves : []}
          premoves={review === null && canSend ? premoveChoices : undefined}
          premove={review === null ? premove : null}
          queuePremove={setPremove}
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
    />
  ) : (
    <div className="studio-room">{controls}</div>
  );
}
