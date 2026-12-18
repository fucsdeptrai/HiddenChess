import { tr } from "./language";
import { Navigation } from "./Navigation";
import { Player, GameStatus, RecordNav, ResultCard } from "./GamePanel";
import { StitchCollection, StitchGame, StitchHome } from "./stitch/Stitch";
import type { RoomIntent } from "./stitch/Stitch";
import { useEffect, useRef, useState } from "react";
import { createGame, formatSquare, premoveMoves } from "@hidden-chess/engine";
import type { Color, Move } from "@hidden-chess/engine";
import { opposite } from "@hidden-chess/engine/game";
import {
  clockAt,
  createMatch,
  matchView,
  reduceMatch,
  timePresets,
} from "@hidden-chess/match";
import type { Envelope } from "@hidden-chess/match";
import { Account } from "./Account";
import type { Profile } from "./Account";
import { Leaderboard } from "./Leaderboard";
import { MoveHistory } from "./MoveHistory";
import { Online } from "./Online";
import { api } from "./remote";
import { Board, colorName, names, PieceImage } from "./Board";
import { loadMatch, LocalSession, newLocalMatch } from "./local";
import type { View } from "./local";
import { settlePremove } from "./premove";

const initialView = matchView(
  createMatch(
    {
      gameId: "preview",
      mode: "local",
      players: { w: "Trắng", b: "Đen" },
      initialMs: 300000,
    },
    createGame((max) => max - 1),
    0,
  ),
);
function RobotIcon() {
  return (
    <svg
      viewBox="0 0 40 40"
      width="34"
      height="34"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 9V5" />
      <circle cx="20" cy="3.5" r="1.6" fill="currentColor" stroke="none" />
      <rect x="7" y="10" width="26" height="21" rx="6" />
      <circle cx="14.5" cy="19" r="2.4" fill="currentColor" stroke="none" />
      <circle cx="25.5" cy="19" r="2.4" fill="currentColor" stroke="none" />
      <path d="M14.5 25h11" />
      <path d="M3.5 17v6M36.5 17v6" />
      <path d="M13 31v4M27 31v4" />
    </svg>
  );
}

export function App() {
  const [savedView, setView] = useState<View | null>(null);
  const [draft, setDraft] = useState(false);
  const view = draft ? null : savedView;
  const [page, setPage] = useState<
    | "home"
    | "setup"
    | "play"
    | "rules"
    | "online"
    | "account"
    | "edit-profile"
    | "collection"
    | "leaderboard"
  >(() => {
    if (typeof location === "undefined") return "home";
    if (new URLSearchParams(location.search).get("view") === "edit-profile")
      return "edit-profile";
    if (new URLSearchParams(location.search).get("view") === "account")
      return "account";
    if (
      new URLSearchParams(location.search).get("view") === "leaderboard" ||
      location.pathname === "/leaderboard"
    )
      return "leaderboard";
    if (
      location.pathname === "/join" ||
      sessionStorage.getItem("hidden-chess-room")
    )
      return "online";
    if (location.pathname === "/game") return "play";
    return "home";
  });
  const [roomIntent, setRoomIntent] = useState<RoomIntent>();
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("view") !== "account")
      void api<Profile>("/api/me")
        .then(setProfile)
        .catch(() => undefined);
    if (location.pathname === "/join")
      sessionStorage.setItem(
        "hidden-chess-invite",
        location.pathname + location.search,
      );
  }, []);
  useEffect(() => {
    if (page !== "collection" && page !== "account" && page !== "home") return;
    let active = true;
    void api<Profile>("/api/me")
      .then((next) => {
        if (active) setProfile(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [page]);
  const [orientation, setOrientation] = useState<Color>("w");
  const [minutes, setMinutes] = useState(5);
  const [increment, setIncrement] = useState(0);
  const [mode, setMode] = useState<"local" | "bot">("local");
  const [human, setHuman] = useState<Color | "random">("w");
  const [review, setReview] = useState<
    ReturnType<LocalSession["replay"]>[number] | null
  >(null);
  const [premove, setPremove] = useState<Move | null>(null);
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(true);

  const [muted, setMuted] = useState(
    () =>
      typeof window !== "undefined" &&
      localStorage.getItem("hidden-chess-muted") === "true",
  );
  const session = useRef<LocalSession | null>(null);
  const starting = useRef(false);
  const audio = useRef<AudioContext | null>(null);
  const latest = useRef<View | null>(null);

  function receive(next: View) {
    const previous = latest.current;
    latest.current = next;
    if (
      previous?.gameId !== next.gameId ||
      previous?.history.length !== next.history.length
    )
      setReview(null);
    if (!previous && next.mode === "bot")
      setOrientation(next.players.w === "Máy" ? "b" : "w");
    if (previous && previous.gameId !== next.gameId && previous.result)
      setOrientation((color) => opposite(color));
    setView(next);

    playSound(previous, next);
  }

  function playSound(previous: View | null, next: View) {
    const context = audio.current;
    if (
      !context ||
      !previous ||
      next.gameId !== previous.gameId ||
      next.history.length <= previous.history.length
    )
      return;
    const played = next.history.at(-1);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = next.result
      ? 220
      : played?.check
        ? 680
        : played?.captured
          ? 310
          : 440;
    gain.gain.setValueAtTime(0.09, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.14);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.15);
  }

  useEffect(() => {
    let disposed = false;
    let release: (() => void) | undefined;
    const restore = async () => {
      try {
        const match = await loadMatch();
        if (match && !disposed) {
          const restored = new LocalSession(match, setError);
          session.current = restored;
          restored.subscribe(receive);
        }
      } catch {
        if (!disposed)
          setError(
            tr(
              "Không đọc được ván đã lưu. Có thể bắt đầu ván mới.",
              "Could not read the saved game. You can start a new one.",
            ),
          );
      }
      if (!disposed) setLocked(false);
    };
    if (navigator.locks) {
      void navigator.locks.request(
        "hidden-chess-active",
        { ifAvailable: true },
        async (lock) => {
          if (disposed) return;
          if (!lock) {
            setError(
              tr(
                "Ván đang được điều khiển ở tab khác. Tải lại sau khi đóng tab đó.",
                "This game is active in another tab. Close it and reload.",
              ),
            );
            return;
          }
          const held = new Promise<void>((done) => {
            release = done;
          });
          await restore();
          await held;
        },
      );
    } else {
      setError(
        tr(
          "Trình duyệt này không hỗ trợ khóa ván giữa các tab.",
          "This browser cannot lock games across tabs.",
        ),
      );
    }
    const resync = () => session.current?.reconnect();
    document.addEventListener("visibilitychange", resync);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", resync);
      const pending = session.current?.dispose();
      session.current = null;
      if (pending) void pending.finally(() => release?.());
      else release?.();
    };
  }, []);

  useEffect(() => {
    if (!view || view.mode !== "bot" || view.result || locked) return;
    const computer = view.players.w === "Máy" ? "w" : "b";
    const submit = (command: Envelope["command"]) => {
      if (
        latest.current?.revision !== view.revision ||
        latest.current.gameId !== view.gameId
      )
        return;
      session.current?.send(
        {
          id: crypto.randomUUID(),
          gameId: view.gameId,
          revision: view.revision,
          command,
        },
        computer,
      );
    };
    if (view.offer?.by === opposite(computer)) {
      const { id } = view.offer;
      const values = { K: 0, Q: 9, R: 5, B: 3.25, N: 3, P: 1 };
      const balance = view.board.reduce(
        (sum, piece) =>
          piece
            ? sum +
              (piece.hidden ? 2.5 : values[piece.kind]) *
                (piece.color === "w" ? 1 : -1)
            : sum,
        0,
      );
      const timer = window.setTimeout(
        () =>
          submit({
            type: "reply",
            offerId: id,
            accept: view.history.length >= 40 && Math.abs(balance) <= 0.5,
          }),
        250,
      );
      return () => window.clearTimeout(timer);
    }
    if (view.sideToMove !== computer) return;
    const fallback = () => {
      if (view.pendingPromotion) submit({ type: "promote", choice: "Q" });
      else if (view.moves[0]) submit({ type: "move", move: view.moves[0] });
    };
    let worker: Worker;
    try {
      worker = new Worker(new URL("./bot.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      fallback();
      return;
    }
    const remaining = clockAt(view.clock, Date.now()).remaining[computer];
    const cutoff = Math.max(1, Math.min(800, remaining - 25));
    const timer = window.setTimeout(fallback, cutoff);
    worker.onerror = fallback;
    worker.onmessage = ({
      data,
    }: MessageEvent<{
      gameId: string;
      revision: number;
      command: Envelope["command"] | null;
    }>) => {
      if (
        data.gameId === view.gameId &&
        data.revision === view.revision &&
        data.command
      )
        submit(data.command);
    };
    worker.postMessage({ view, budget: Math.min(400, cutoff) });
    return () => {
      window.clearTimeout(timer);
      worker.terminate();
    };
  }, [view, locked]);

  function start(firstMove?: Move, side: Color = "w") {
    if (starting.current) return;
    const initial = newLocalMatch(
      minutes * 60000,
      mode,
      side,
      increment * 1000,
    );
    let next = initial;
    if (firstMove) {
      const reply = reduceMatch(
        initial,
        "w",
        {
          id: crypto.randomUUID(),
          gameId: initial.gameId,
          revision: initial.revision,
          command: { type: "move", move: firstMove },
        },
        initial.clock.anchorMs,
      );
      if (reply.error) return;
      next = reply.match;
    }
    setError("");
    setReview(null);
    latest.current = matchView(initial);
    starting.current = true;
    const previous = session.current;
    const local = previous ?? new LocalSession(next, setError);
    session.current = local;
    void local.replace(next);
    if (!previous) local.subscribe(receive);
    starting.current = false;
    setDraft(false);
    if (mode === "bot") setOrientation(side);
  }

  function enterBoard() {
    enableAudio();
    setDraft(true);
    setReview(null);
    setOrientation("w");
    setPage("play");
    if (mode === "bot") {
      const side =
        human === "random"
          ? crypto.getRandomValues(new Uint8Array(1))[0] % 2
            ? "w"
            : "b"
          : human;
      if (side === "b") start(undefined, side);
    }
  }

  function send(command: Envelope["command"], actor: Color) {
    if (!view || !session.current) return;
    setError("");
    session.current.send(
      {
        id: crypto.randomUUID(),
        gameId: view.gameId,
        revision: view.revision,
        command,
      },
      actor,
    );
  }

  function enableAudio() {
    if (muted) return;
    audio.current ??= new AudioContext();
    void audio.current.resume().catch(() => undefined);
  }

  const sound = {
    muted,
    enable: enableAudio,
    play: playSound,
    toggle: () => {
      localStorage.setItem("hidden-chess-muted", String(!muted));
      setMuted(!muted);
      if (!muted) {
        void audio.current?.close();
        audio.current = null;
      }
    },
  };
  const display = view ?? initialView;

  const canPlay = !locked && !display.result && !display.pendingPromotion;
  const isBotTurn =
    view?.mode === "bot" && view.players[view.sideToMove] === "Máy";
  const shown = review ?? display;
  const current = shown.history.length;
  const total = display.history.length;
  function goTo(ply: number) {
    setReview(ply === total ? null : (session.current?.replay()[ply] ?? null));
  }
  const mark = shown.pendingPromotion ?? shown.history.at(-1);
  const botSide: Color | null =
    view?.mode === "bot" ? (view.players.w === "Máy" ? "w" : "b") : null;
  const yourSide = botSide ? opposite(botSide) : null;
  const waitingForBot =
    !!view && isBotTurn && !view.result && !view.pendingPromotion;
  const premoveChoices =
    waitingForBot && yourSide ? premoveMoves(view.board, yourSide) : undefined;
  useEffect(() => {
    setPremove(null);
  }, [view?.gameId]);
  useEffect(() => {
    if (!premove || !view || !yourSide || page !== "play") return;
    if (view.result) {
      setPremove(null);
      return;
    }
    const outcome = settlePremove(
      premove,
      view.moves,
      view.sideToMove === yourSide,
    );
    if (!outcome.move && !outcome.stale) return;
    setPremove(null);
    if (outcome.move) {
      enableAudio();
      send({ type: "move", move: outcome.move }, yourSide);
    } else {
      setError(
        tr(
          "Nước đi trước không còn hợp lệ nên đã bỏ.",
          "Invalid premove cancelled.",
        ),
      );
    }
  }, [premove, view, yourSide, page]);
  useEffect(() => {
    if (page !== "play") setPremove(null);
  }, [page]);
  const player = (color: Color) => (
    <Player
      view={view}
      color={color}
      initialMs={session.current?.initialMs ?? minutes * 60000}
      gift={
        view &&
        canPlay &&
        (display.mode !== "bot" || display.players[color] === "Máy")
          ? () => send({ type: "gift" }, opposite(color))
          : undefined
      }
    />
  );
  if (page === "edit-profile")
    return (
      <main className="profile-editor" data-background={profile?.background_id}>
        <Account
          key={profile && !profile.guest ? "member" : "guest"}
          profile={profile}
          change={setProfile}
          collection={false}
          editing
        />
      </main>
    );
  const quick = roomIntent?.kind === "quick";
  if (page === "home" || (page === "online" && quick))
    return (
      <>
        {page === "home" && (
          <StitchHome
            profile={profile}
            navigate={(destination) => {
              if (destination === "play") setDraft(false);
              setPage(destination);
            }}
            resume={!!savedView}
            local={(value, duration) => {
              if (
                savedView &&
                !savedView.result &&
                !window.confirm(
                  tr(
                    "Bỏ ván hiện tại và chơi ván mới?",
                    "Leave this game and start another?",
                  ),
                )
              )
                return;
              setHuman("w");
              setMode(value);
              setMinutes(duration.minutes);
              setIncrement(duration.increment);
              setPage("setup");
            }}
            invitation={
              roomIntent?.kind === "create" && (
                <Online
                  sound={sound}
                  intent={roomIntent}
                  inlineInvite
                  navigate={(destination) => {
                    setRoomIntent(undefined);
                    setPage(destination);
                  }}
                />
              )
            }
            room={(intent) => {
              setRoomIntent(intent);
              if (intent.kind === "join") setPage("online");
            }}
          />
        )}
        {quick && (
          <Online
            sound={sound}
            skin={profile?.skin_id}
            intent={roomIntent}
            onMatched={() => setPage("online")}
            navigate={(destination) => {
              setRoomIntent(undefined);
              setPage(destination);
            }}
          />
        )}
      </>
    );
  if (page === "setup" || (page === "play" && !savedView && !draft))
    return (
      <main className="game-setup-page">
        <section className="panel setup" aria-labelledby="setup-title">
          <h1 id="setup-title">{tr("Thiết lập ván", "Game setup")}</h1>
          <fieldset className="setup-group">
            <legend>{tr("Chế độ", "Mode")}</legend>
            <div className="setup-choices setup-choices--mode">
              <label className="setup-choice">
                <input
                  type="radio"
                  name="mode"
                  value="local"
                  checked={mode === "local"}
                  onChange={() => setMode("local")}
                />
                <span
                  className="setup-choice-icon setup-choice-pair"
                  aria-hidden="true"
                >
                  <PieceImage color="w" kind="K" size={28} />
                  <PieceImage color="b" kind="K" size={28} />
                </span>
                <span className="setup-choice-label">
                  <strong>{tr("Chơi chung", "Pass and play")}</strong>
                  <small>{tr("Thiết bị", "One device")}</small>
                </span>
              </label>
              <label className="setup-choice">
                <input
                  type="radio"
                  name="mode"
                  value="bot"
                  checked={mode === "bot"}
                  onChange={() => setMode("bot")}
                />
                <span className="setup-choice-icon" aria-hidden="true">
                  <RobotIcon />
                </span>
                <span className="setup-choice-label">
                  <strong>{tr("Đấu máy", "Play a bot")}</strong>
                  <small>{tr("Một cấp", "One level")}</small>
                </span>
              </label>
            </div>
          </fieldset>
          {mode === "bot" && (
            <fieldset className="setup-group">
              <legend>{tr("Bên cầm", "Play as")}</legend>
              <div className="setup-choices setup-choices--side">
                {(
                  [
                    ["w", tr("Trắng", "White")],
                    ["b", tr("Đen", "Black")],
                    ["random", tr("Ngẫu nhiên", "Random")],
                  ] as const
                ).map(([value, label]) => (
                  <label className="setup-choice" key={value}>
                    <input
                      type="radio"
                      name="human"
                      value={value}
                      checked={human === value}
                      onChange={() => setHuman(value)}
                    />
                    <span
                      className={`setup-choice-icon${value === "random" ? " setup-choice-pair setup-choice-pair--tight" : ""}`}
                      aria-hidden="true"
                    >
                      {value === "random" ? (
                        <>
                          <PieceImage color="w" kind="K" size={26} />
                          <PieceImage color="b" kind="K" size={26} />
                        </>
                      ) : (
                        <PieceImage color={value} kind="K" size={34} />
                      )}
                    </span>
                    <span className="setup-choice-label">
                      <strong>{label}</strong>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset className="setup-group">
            <legend>
              {tr("Thời gian mỗi bên", "Time per player")}
              <span className="setup-hint" aria-hidden="true">
                {tr("phút + giây cộng mỗi nước", "minutes + seconds per move")}
              </span>
            </legend>
            <div className="setup-choices setup-choices--time">
              {timePresets.map((preset) => (
                <label
                  className="setup-choice"
                  key={`${preset.minutes}+${preset.increment}`}
                >
                  <input
                    type="radio"
                    name="time-control"
                    value={`${preset.minutes}+${preset.increment}`}
                    checked={
                      minutes === preset.minutes &&
                      increment === preset.increment
                    }
                    onChange={() => {
                      setMinutes(preset.minutes);
                      setIncrement(preset.increment);
                    }}
                  />
                  <span className="setup-choice-label">
                    <strong>
                      {preset.minutes} + {preset.increment}
                    </strong>
                    <small>
                      {preset.minutes < 3
                        ? tr("Siêu chớp", "Bullet")
                        : preset.minutes < 10
                          ? tr("Chớp", "Blitz")
                          : tr("Nhanh", "Rapid")}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="actions">
            <button type="button" onClick={() => setPage("home")}>
              {tr("Về sảnh", "Back to lobby")}
            </button>
            <button
              type="button"
              className="primary"
              disabled={locked}
              onClick={enterBoard}
            >
              {tr("Vào bàn", "Start game")}
            </button>
          </div>
          {error && (
            <p role="status" className="error">
              {error}
            </p>
          )}
        </section>
      </main>
    );
  if (page === "collection")
    return (
      <StitchCollection
        profile={profile}
        navigate={setPage}
        equip={(skinId) => {
          void api<Profile>("/api/me", { skinId }, "PATCH")
            .then(setProfile)
            .catch(() => undefined);
        }}
      />
    );
  return (
    <main
      className={page === "play" ? "stitch-game-shell" : "shell"}
      data-background={
        profile?.background_id?.startsWith("data:")
          ? undefined
          : profile?.background_id
      }
    >
      {page !== "play" && <Navigation page={page} navigate={setPage} />}
      <div className={page === "play" ? undefined : "studio-content"}>
        {page === "online" && (
          <Online
            sound={sound}
            skin={profile?.skin_id}
            intent={roomIntent}
            navigate={setPage}
          />
        )}
        {page === "account" && (
          <Account
            key={profile && !profile.guest ? "member" : "guest"}
            profile={profile}
            change={setProfile}
            collection={false}
          />
        )}
        {page === "leaderboard" && <Leaderboard profile={profile} />}
        {page === "rules" && (
          <section className="panel">
            <h2>{tr("Cách chơi", "How to play")}</h2>
            <p>
              {tr(
                "Quân úp đi theo vai trò ở ô gốc. Ví dụ quân ở b1 nhảy như Mã tới c3, rồi lật và đi theo danh tính vừa hiện.",
                "A hidden piece moves like the piece normally on its starting square. For example, the piece on b1 can jump to c3 like a knight. Once revealed, it moves as its true piece type.",
              )}
            </p>
            <p>
              {tr(
                "Quân úp bị bắt được lật cho cả hai bên. Tốt tới hàng cuối phong Hậu, Xe, Tượng hoặc Mã.",
                "Captured hidden pieces are revealed to both players. Pawns reaching the last rank promote to a queen, rook, bishop or knight.",
              )}
            </p>
            <p>
              {tr(
                "Chiếu hết hoặc làm đối phương hết giờ để thắng. Hai bên có thể đồng ý hòa hoặc hoàn đúng một nửa nước.",
                "Win by checkmate or when your opponent runs out of time. Both players can agree to a draw or take back the last move.",
              )}
            </p>
            <details>
              <summary>{tr("Bộ quân Joker", "Joker pieces")}</summary>
              {[32, 44, 64].map((size) => (
                <div
                  className="gallery-row"
                  key={size}
                  aria-label={`${tr("Cỡ", "Size")} ${size} pixel`}
                >
                  {(["w", "b"] as const).flatMap((color) =>
                    (
                      [
                        "A",
                        ...(Object.keys(names) as (keyof typeof names)[]),
                      ] as const
                    ).map((kind) => (
                      <span
                        key={color + kind}
                        aria-label={`${kind === "A" ? "Joker" : names[kind]} ${colorName(color)}`}
                        role="img"
                      >
                        <PieceImage color={color} kind={kind} size={size} />
                      </span>
                    )),
                  )}
                </div>
              ))}
            </details>
          </section>
        )}
        {page === "play" && (
          <StitchGame
            navigate={setPage}
            top={player(opposite(orientation))}
            board={
              <Board
                children={
                  <ResultCard
                    view={display}
                    live={!review}
                    side={yourSide}
                    home={() => setPage("home")}
                    again={() => {
                      if (yourSide) send({ type: "rematch" }, yourSide);
                      else {
                        const first = display.rematch.includes("w") ? "b" : "w";
                        send({ type: "rematch" }, first);
                      }
                    }}
                  />
                }
                gameId={display.gameId}
                live={!review}
                ply={shown.history.length}
                board={shown.board}
                orientation={orientation}
                skin={profile?.skin_id}
                moves={canPlay && !isBotTurn && !review ? display.moves : []}
                premoves={review ? [] : premoveChoices}
                premove={premove}
                queuePremove={setPremove}
                promotion={
                  view?.pendingPromotion && !isBotTurn && !locked && !review
                    ? {
                        to: view.pendingPromotion.to,
                        color: view.sideToMove,
                        choose: (choice) => {
                          enableAudio();
                          send({ type: "promote", choice }, view.sideToMove);
                        },
                      }
                    : undefined
                }
                last={mark}
                checked={shown.check ? shown.sideToMove : undefined}
                play={(move: Move) => {
                  if (!audio.current) enableAudio();
                  if (view) send({ type: "move", move }, display.sideToMove);
                  else if (!locked) start(move);
                }}
              />
            }
            bottom={player(orientation)}
            controls={
              <>
                <RecordNav
                  current={current}
                  total={total}
                  disabled={!!display.pendingPromotion}
                  goTo={goTo}
                  flip={() => setOrientation(opposite(orientation))}
                  sound={sound}
                />
                {!view && (
                  <section className="panel">
                    {!locked && (
                      <p role="status">{tr("Lượt Trắng", "White to move")}</p>
                    )}
                    <MoveHistory history={[]} />
                  </section>
                )}
                {view && (
                  <section className={view.result ? "panel finished" : "panel"}>
                    {isBotTurn && !view.result && (
                      <p role="status">
                        {tr("Máy đang suy nghĩ…", "Bot thinking…")}
                      </p>
                    )}
                    <GameStatus view={view} />
                    {premove ? (
                      <div className="actions">
                        <p>
                          {tr("Nước đi trước:", "Premove:")}{" "}
                          {formatSquare(premove.from)} →{" "}
                          {formatSquare(premove.to)}
                        </p>
                        <button onClick={() => setPremove(null)}>
                          {tr("Bỏ nước đi trước", "Cancel premove")}
                        </button>
                      </div>
                    ) : (
                      waitingForBot && (
                        <p className="hint">
                          {tr(
                            "Chưa tới lượt: chạm hoặc kéo quân để xếp nước đi trước.",
                            "Tap or drag a piece to queue a premove while you wait.",
                          )}
                        </p>
                      )
                    )}
                    {view.result ? (
                      <div className="actions">
                        {(["w", "b"] as const).map((color) => (
                          <button
                            key={color}
                            disabled={
                              view.rematch.includes(color) ||
                              (view.mode === "bot" &&
                                view.players[color] === "Máy")
                            }
                            onClick={() => send({ type: "rematch" }, color)}
                          >
                            {colorName(color)}{" "}
                            {view.rematch.includes(color)
                              ? tr("đã đồng ý", "accepted")
                              : tr("tái đấu", "rematch")}
                          </button>
                        ))}
                        <button
                          onClick={() => {
                            setReview(null);
                            setView(null);
                            setPremove(null);
                            latest.current = null;
                          }}
                        >
                          {tr("Về bàn mới", "New board")}
                        </button>
                      </div>
                    ) : (
                      <>
                        {view.offer && (
                          <div className="actions">
                            <p>
                              {colorName(view.offer.by)} {tr("xin", "requests")}{" "}
                              {view.offer.kind === "draw"
                                ? tr("hòa", "a draw")
                                : tr("hoàn nước", "a takeback")}
                              .
                            </p>
                            {view.mode !== "bot" &&
                              [true, false].map((accept) => {
                                const offer = view.offer!;
                                return (
                                  <button
                                    key={String(accept)}
                                    onClick={() =>
                                      send(
                                        {
                                          type: "reply",
                                          offerId: offer.id,
                                          accept,
                                        },
                                        opposite(offer.by),
                                      )
                                    }
                                  >
                                    {accept
                                      ? tr("Đồng ý", "Accept")
                                      : tr("Từ chối", "Decline")}
                                  </button>
                                );
                              })}
                            <button
                              onClick={() => {
                                const offer = view.offer!;
                                send(
                                  { type: "withdraw", offerId: offer.id },
                                  offer.by,
                                );
                              }}
                            >
                              {tr("Rút đề nghị", "Withdraw offer")}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                    {review && (
                      <button onClick={() => setReview(null)}>
                        {tr("Về thế cuối", "Latest position")}
                      </button>
                    )}
                    <MoveHistory
                      history={view.history}
                      current={shown.history.length}
                      replay={
                        view.pendingPromotion
                          ? undefined
                          : (index) => goTo(index + 1)
                      }
                      finished={!!view.result}
                      draw={
                        canPlay && !view.offer && !review
                          ? () =>
                              send(
                                { type: "offer", kind: "draw" },
                                isBotTurn
                                  ? opposite(view.sideToMove)
                                  : view.sideToMove,
                              )
                          : undefined
                      }
                      undo={
                        canPlay &&
                        !review &&
                        !view.offer &&
                        view.undoBy &&
                        view.mode !== "bot"
                          ? () => {
                              if (view.undoBy)
                                send(
                                  { type: "offer", kind: "undo" },
                                  view.undoBy,
                                );
                            }
                          : undefined
                      }
                      resign={
                        !view.result && !locked && !review
                          ? () => {
                              const side = isBotTurn
                                ? opposite(view.sideToMove)
                                : view.sideToMove;
                              if (
                                window.confirm(
                                  `${colorName(side)} ${tr("đầu hàng?", "resigns?")}`,
                                )
                              )
                                send({ type: "resign" }, side);
                            }
                          : undefined
                      }
                    />
                  </section>
                )}
                {error && (
                  <p role="status" className="error">
                    {error}
                  </p>
                )}
              </>
            }
          />
        )}
      </div>
    </main>
  );
}
