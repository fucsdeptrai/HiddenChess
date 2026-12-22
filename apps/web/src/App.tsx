import { tr } from "./language";
import { Navigation } from "./Navigation";
import { Player, GameStatus, RecordNav, ResultCard } from "./GamePanel";
import { AnalysisBoard, AnalysisPanel, useGameAnalysis } from "./GameAnalysis";
import { StitchCollection, StitchGame, StitchHome } from "./stitch/Stitch";
import type { RoomIntent } from "./stitch/Stitch";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createGame,
  formatSquare,
  premoveMoves,
  projectBoard,
} from "@hidden-chess/engine";
import type { Color, Move } from "@hidden-chess/engine";
import { opposite } from "@hidden-chess/engine/game";
import {
  botMoveDelayMs,
  botPlaytestTiers,
  trialBotDepth,
} from "@hidden-chess/bot";
import {
  activeGameLimit,
  clockAt,
  clockDeadline,
  createMatch,
  matchView,
  ratingMode,
  reduceMatch,
  timePresets,
} from "@hidden-chess/match";
import type { Envelope } from "@hidden-chess/match";
import { Account } from "./Account";
import type { Profile } from "./Account";
import { Leaderboard } from "./Leaderboard";
import { LoadingScreen } from "./LoadingScreen";
import { MoveHistory } from "./MoveHistory";
import { Online } from "./Online";
import { activeRoomKey, api } from "./remote";
import type { ActiveRoomPreview } from "./remote";
import { Board, colorName, names, PieceImage } from "./Board";
import {
  activeLocalMatches,
  loadMatch,
  LocalSession,
  newLocalMatch,
  unfinishedLocalMatches,
} from "./local";
import type { View } from "./local";
import { settlePremove } from "./premove";

async function activeRoomIds(timeout: number): Promise<string[] | null> {
  try {
    const response = await fetch("/api/rooms/active", {
      signal: AbortSignal.timeout(timeout),
    });
    if (response.status === 401) return [];
    if (!response.ok) return null;
    const ids: unknown = await response.json();
    return Array.isArray(ids) && ids.every((id) => typeof id === "string")
      ? ids
      : null;
  } catch {
    return null;
  }
}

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

function scheduleBot(local: LocalSession, view: View, isLocal: boolean) {
  if (view.mode !== "bot" || view.result) return;
  const computer = view.players.w === "Máy" ? "w" : "b";
  const submit = (command: Envelope["command"]) => {
    local.send(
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
  const earliestMove =
    view.clock.anchorMs + (view.pendingPromotion ? 0 : botMoveDelayMs);
  let worker: Worker | undefined;
  let moveTimer: number | undefined;
  let decided = false;
  function ready(command: Envelope["command"]) {
    if (decided) return;
    decided = true;
    window.clearTimeout(searchTimer);
    worker?.terminate();
    moveTimer = window.setTimeout(
      () => submit(command),
      Math.max(0, earliestMove - Date.now()),
    );
  }
  const fallback = () => {
    if (view.pendingPromotion) ready({ type: "promote", choice: "Q" });
    else if (view.moves[0]) ready({ type: "move", move: view.moves[0] });
  };
  const cleanup = () => {
    decided = true;
    window.clearTimeout(searchTimer);
    window.clearTimeout(moveTimer);
    worker?.terminate();
  };
  const initialMs = local.initialMs;
  const depth = isLocal ? trialBotDepth[ratingMode(initialMs / 60000)] : 2;
  const budget = depth === 4 ? 1700 : depth === 3 ? 650 : 400;
  const remaining = clockAt(view.clock, Date.now()).remaining[computer];
  const cutoff = Math.max(
    1,
    Math.min(depth === 4 ? 1900 : 800, remaining - 25),
  );
  const searchTimer = window.setTimeout(fallback, cutoff);
  try {
    worker = new Worker(new URL("./bot.worker.ts", import.meta.url), {
      type: "module",
    });
  } catch {
    fallback();
    return cleanup;
  }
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
      ready(data.command);
  };
  worker.postMessage({
    view: local.botView(),
    depth,
    deepScoutQ: isLocal,
    botRating: local.botRating,
    budget: Math.min(budget, depth === 2 ? cutoff : Math.max(1, cutoff - 10)),
  });
  return cleanup;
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
  useEffect(() => {
    if (page === "play" && location.pathname !== "/game")
      history.replaceState(null, "", "/game");
    else if (page === "home" && location.pathname === "/game")
      history.replaceState(null, "", "/");
  }, [page]);
  const currentPage = useRef(page);
  useEffect(() => {
    currentPage.current = page;
  }, [page]);
  const [roomIntent, setRoomIntent] = useState<RoomIntent>();
  const [onlineGames, setOnlineGames] = useState<
    { id: string; preview: ActiveRoomPreview }[]
  >([]);
  const [localGames, setLocalGames] = useState<
    Awaited<ReturnType<typeof activeLocalMatches>>
  >([]);
  useEffect(() => {
    if (page !== "home") return;
    let current = true;
    let refresh = 0;
    async function refreshGames() {
      const request = ++refresh;
      const legacy = localStorage.getItem(activeRoomKey);
      const ids = await activeRoomIds(5000);
      const rooms = [...new Set([...(ids ?? []), ...(legacy ? [legacy] : [])])];
      const active: { id: string; preview: ActiveRoomPreview }[] = [];
      for (let i = 0; i < rooms.length; i += 5) {
        const batch = await Promise.all(
          rooms.slice(i, i + 5).map(async (id) => {
            const response = await fetch(
              `/api/rooms/${encodeURIComponent(id)}/active`,
            );
            if ([401, 403, 404, 410].includes(response.status)) return;
            if (!response.ok) throw new Error("Could not load game preview");
            const state: { active: boolean; preview?: ActiveRoomPreview } =
              await response.json();
            if (state.active && state.preview)
              return { id, preview: state.preview };
          }),
        ).catch(() => null);
        if (!current || request !== refresh || !batch) return;
        for (const row of batch) if (row) active.push(row);
      }
      if (current && request === refresh && (ids || legacy))
        setOnlineGames(active);
    }
    void refreshGames();
    window.addEventListener("storage", refreshGames);
    window.addEventListener("focus", refreshGames);
    const timer = window.setInterval(refreshGames, 15000);
    return () => {
      current = false;
      window.clearInterval(timer);
      window.removeEventListener("storage", refreshGames);
      window.removeEventListener("focus", refreshGames);
    };
  }, [page]);
  useEffect(() => {
    if (page !== "home") return;
    let current = true;
    let timer: number | undefined;
    const refresh = () => {
      void activeLocalMatches()
        .then((games) => {
          if (!current) return;
          setLocalGames(games);
          window.clearTimeout(timer);
          const deadline = Math.min(
            ...games.map((match) => clockDeadline(match.clock) ?? Infinity),
          );
          if (Number.isFinite(deadline))
            timer = window.setTimeout(
              refresh,
              Math.max(1, deadline - Date.now()),
            );
        })
        .catch(() => undefined);
    };
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("maskchess-local-saved", refresh);
    return () => {
      current = false;
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("maskchess-local-saved", refresh);
    };
  }, [page, savedView]);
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
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(
    globalThis.location?.hostname ?? "",
  );
  const [botRating, setBotRating] = useState(2000);
  const [mode, setMode] = useState<"local" | "bot">("local");
  const [human, setHuman] = useState<Color | "random">("w");
  const [review, setReview] = useState<
    ReturnType<LocalSession["replay"]>[number] | null
  >(null);
  const [premove, setPremove] = useState<Move | null>(null);
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(true);
  const [restoring, setRestoring] = useState(true);

  const [muted, setMuted] = useState(
    () =>
      typeof window !== "undefined" &&
      localStorage.getItem("hidden-chess-muted") === "true",
  );
  const session = useRef<LocalSession | null>(null);
  const localSessions = useRef(new Map<LocalSession, () => void>());
  const starting = useRef(false);
  const audio = useRef<AudioContext | null>(null);
  const latest = useRef<View | null>(null);

  function receive(next: View) {
    const previous = latest.current;
    latest.current = next;
    sessionStorage.setItem("maskchess-local-game", next.gameId);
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

    if (currentPage.current === "play") playSound(previous, next);
  }

  function attachLocal(
    match: NonNullable<Awaited<ReturnType<typeof loadMatch>>>,
    selected = true,
  ) {
    let stopBot: (() => void) | undefined;
    const local = new LocalSession(
      match,
      setError,
      (candidate) => session.current === candidate,
    );
    if (selected) session.current = local;
    else if (local.finished) {
      void local.dispose();
      return local;
    }
    const unsubscribe = local.subscribe((next) => {
      stopBot?.();
      stopBot = scheduleBot(local, next, isLocal);
      if (session.current === local) receive(next);
      else if (next.result) {
        localSessions.current.get(local)?.();
        localSessions.current.delete(local);
        void local.dispose();
      }
    });
    localSessions.current.set(local, () => {
      unsubscribe();
      stopBot?.();
    });
    return local;
  }

  function releaseFinishedLocal() {
    const previous = session.current;
    if (!previous?.finished) return;
    localSessions.current.get(previous)?.();
    localSessions.current.delete(previous);
    void previous.dispose();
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
    if (
      next.history.length === previous.history.length + 1 &&
      (played?.revealed === "Q" ||
        played?.rookRevealed === "Q" ||
        played?.promotion === "Q")
    )
      return;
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

  const playQueenImpact = useCallback(() => {
    const context = audio.current;
    if (context?.state !== "running") return;
    const now = context.currentTime;
    const body = context.createOscillator();
    const attack = context.createOscillator();
    const bodyGain = context.createGain();
    const attackGain = context.createGain();
    body.frequency.setValueAtTime(158, now);
    body.frequency.exponentialRampToValueAtTime(57, now + 0.11);
    bodyGain.gain.setValueAtTime(0.22, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    attack.type = "triangle";
    attack.frequency.setValueAtTime(480, now);
    attack.frequency.exponentialRampToValueAtTime(110, now + 0.038);
    attackGain.gain.setValueAtTime(0.095, now);
    attackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    body.connect(bodyGain).connect(context.destination);
    attack.connect(attackGain).connect(context.destination);
    body.start(now);
    attack.start(now);
    body.stop(now + 0.18);
    attack.stop(now + 0.045);
  }, []);

  useEffect(() => {
    let disposed = false;
    let release: (() => void) | undefined;
    const restore = async () => {
      try {
        const match =
          (await loadMatch(
            sessionStorage.getItem("maskchess-local-game") ?? undefined,
          )) ?? (await loadMatch());
        if (match && !disposed) attachLocal(match);
        const active = await unfinishedLocalMatches();
        if (!disposed) {
          for (const saved of active)
            if (saved.gameId !== match?.gameId) attachLocal(saved, false);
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
      if (!disposed) {
        setLocked(false);
        setRestoring(false);
      }
    };
    if (navigator.locks) {
      void navigator.locks
        .request("hidden-chess-active", { ifAvailable: true }, async (lock) => {
          if (disposed) return;
          if (!lock) {
            setRestoring(false);
            setError(
              tr(
                "Các ván offline đang mở ở tab khác. Tải lại sau khi đóng tab đó.",
                "Offline games are open in another tab. Close it and reload.",
              ),
            );
            return;
          }
          const held = new Promise<void>((done) => {
            release = done;
          });
          await restore();
          await held;
        })
        .catch(() => {
          if (!disposed) {
            setRestoring(false);
            setError(
              tr(
                "Không mở được ván trên thiết bị này.",
                "Could not open a game on this device.",
              ),
            );
          }
        });
    } else {
      setRestoring(false);
      setError(
        tr(
          "Trình duyệt này không hỗ trợ khóa ván giữa các tab.",
          "This browser cannot lock games across tabs.",
        ),
      );
    }
    const resync = () =>
      localSessions.current.forEach((_, local) => local.reconnect());
    document.addEventListener("visibilitychange", resync);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", resync);
      const pending = [...localSessions.current].map(([local, stop]) => {
        stop();
        return local.dispose();
      });
      localSessions.current.clear();
      session.current = null;
      void Promise.allSettled(pending).finally(() => release?.());
    };
  }, []);

  const limitMessage = tr(
    "Chỉ có thể chơi tối đa 20 ván cùng lúc.",
    "You can play up to 20 games at once.",
  );

  async function hasFreeGameSlot(checkOnline = false) {
    const [local, ids] = await Promise.all([
      activeLocalMatches(),
      checkOnline ? activeRoomIds(1500) : null,
    ]);
    const online = ids?.length ?? onlineGames.length;
    if (local.length + online < activeGameLimit) return true;
    setError(limitMessage);
    return false;
  }

  async function selectLocal(gameId: string) {
    if (locked || starting.current) return;
    starting.current = true;
    try {
      if (latest.current?.gameId !== gameId) {
        const existing = [...localSessions.current.keys()].find(
          (local) => local.gameId === gameId,
        );
        const match = existing ? null : await loadMatch(gameId);
        if (!existing && !match) return;
        releaseFinishedLocal();
        latest.current = null;
        if (existing) {
          session.current = existing;
          receive(existing.view());
        } else if (match) attachLocal(match);
        const next = session.current?.view();
        setOrientation(
          next?.mode === "bot" && next.players.w === "Máy" ? "b" : "w",
        );
      }
      setReview(null);
      setDraft(false);
      setError("");
      setPage("play");
    } catch {
      setError(
        tr("Không mở được ván đã lưu.", "Could not open the saved game."),
      );
    } finally {
      starting.current = false;
    }
  }

  async function start(firstMove?: Move, side: Color = "w") {
    if (starting.current) return;
    starting.current = true;
    try {
      if (!(await hasFreeGameSlot(true))) return;
      const initial = newLocalMatch(
        minutes * 60000,
        mode,
        side,
        increment * 1000,
        isLocal && mode === "bot" ? botRating : undefined,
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
      releaseFinishedLocal();
      setError("");
      setReview(null);
      latest.current = matchView(initial);
      const local = attachLocal(next);
      await local.replace(next);
      setDraft(false);
      if (mode === "bot") setOrientation(side);
    } catch {
      setError(
        tr(
          "Không tạo được ván trên thiết bị này.",
          "Could not start a game on this device.",
        ),
      );
    } finally {
      starting.current = false;
    }
  }

  async function enterBoard() {
    try {
      if (!(await hasFreeGameSlot())) return;
    } catch {
      setError(
        tr("Không đọc được các ván đã lưu.", "Could not read saved games."),
      );
      return;
    }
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
      if (side === "b") void start(undefined, side);
    }
  }

  async function send(command: Envelope["command"], actor: Color) {
    if (!view || !session.current) return;
    if (
      command.type === "rematch" &&
      !(await hasFreeGameSlot(true).catch(() => false))
    )
      return;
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
    queenImpact: playQueenImpact,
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
  const analysis = useGameAnalysis(view);
  const gameAnalysis = analysis.active
    ? { ...analysis, active: analysis.active }
    : null;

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
    waitingForBot && yourSide
      ? premoveMoves(view.board, yourSide, view.rulesVersion)
      : undefined;
  const openAnalysis =
    view?.result && view.result.reason !== "opening-timeout"
      ? () => analysis.open(current)
      : undefined;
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
      capturedThrough={current}
      skin={profile?.skin_id}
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
            error={error}
            activeGames={[
              ...onlineGames.map(({ id, preview }) => ({
                id,
                preview,
                open: () => {
                  sessionStorage.setItem("hidden-chess-room", id);
                  setRoomIntent(undefined);
                  setPage("online");
                },
              })),
              ...localGames.map((match) => ({
                id: match.gameId,
                preview: {
                  board: projectBoard(match.game.board),
                  side: (match.mode === "bot" && match.players.w === "Máy"
                    ? "b"
                    : "w") as Color,
                  last:
                    match.game.pendingPromotion ?? match.game.history.at(-1),
                  mode: match.mode,
                  startedAt: match.startedAtMs,
                },
                open: () => void selectLocal(match.gameId),
              })),
            ].sort(
              (a, b) => (b.preview.startedAt ?? 0) - (a.preview.startedAt ?? 0),
            )}
            local={(value, duration) => {
              setError("");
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
                  skin={profile?.skin_id}
                  intent={roomIntent}
                  inlineInvite
                  canStart={() => hasFreeGameSlot(true).catch(() => true)}
                  navigate={(destination) => {
                    setRoomIntent(undefined);
                    setPage(destination);
                  }}
                />
              )
            }
            room={(intent) => {
              setError("");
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
            canStart={() => hasFreeGameSlot(true).catch(() => true)}
            navigate={(destination) => {
              if (destination === "home")
                sessionStorage.removeItem("hidden-chess-room");
              setRoomIntent(undefined);
              setPage(destination);
            }}
          />
        )}
      </>
    );
  if (page === "play" && !draft && restoring) return <LoadingScreen />;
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
                  <small>
                    {isLocal
                      ? tr("10 cấp", "10 levels")
                      : tr("Một cấp", "One level")}
                  </small>
                </span>
              </label>
            </div>
          </fieldset>
          {mode === "bot" && isLocal && (
            <fieldset className="setup-group">
              <legend>{tr("Sức chơi của máy", "Bot strength")}</legend>
              <div className="bot-rating-control">
                <input
                  type="range"
                  min={botPlaytestTiers[0].rating}
                  max={botPlaytestTiers.at(-1)?.rating}
                  step={botPlaytestTiers[1].rating - botPlaytestTiers[0].rating}
                  aria-label={tr("Sức chơi của máy", "Bot strength")}
                  aria-valuetext={`${botRating} Elo`}
                  value={botRating}
                  onChange={(event) =>
                    setBotRating(event.currentTarget.valueAsNumber)
                  }
                />
                <output>{botRating} Elo</output>
              </div>
            </fieldset>
          )}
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
            canStart={() => hasFreeGameSlot(true).catch(() => true)}
            navigate={(destination) => {
              if (destination === "home") {
                sessionStorage.removeItem("hidden-chess-room");
                setRoomIntent(undefined);
              }
              setPage(destination);
            }}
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
          <article className="panel rules-guide">
            <header>
              <h1>{tr("Cách chơi", "How to play")}</h1>
              <p>
                {tr(
                  "MaskChess chơi trên bàn cờ vua. Vua luôn ngửa, còn 15 quân mỗi bên được xáo danh tính và đặt úp. Mục tiêu là chiếu hết Vua đối phương.",
                  "MaskChess uses a standard chessboard. Both kings start face up, and each side’s other 15 pieces are shuffled and placed face down. The goal is to checkmate the opposing king.",
                )}
              </p>
            </header>
            <section>
              <h2>{tr("1. Bắt đầu ván", "1. Start a game")}</h2>
              <p>
                {tr(
                  "Chọn Chơi chung, Đấu máy hoặc chơi online. Chọn thời gian trước khi vào bàn. Ví dụ 3 + 2 nghĩa là mỗi bên có 3 phút và được cộng 2 giây sau mỗi nước. Trắng đi trước.",
                  "Choose pass and play, play a bot, or play online. Set the time before entering the board. For example, 3 + 2 gives each side 3 minutes and adds 2 seconds after each move. White moves first.",
                )}
              </p>
            </section>
            <section>
              <h2>{tr("2. Đi và lật quân", "2. Move and reveal pieces")}</h2>
              <ol>
                <li>
                  <strong>
                    {tr(
                      "Chọn quân và ô đích. ",
                      "Select a piece and its destination. ",
                    )}
                  </strong>
                  {tr(
                    "Khi còn úp, quân đi và bắt theo vai trò của ô xuất phát trên bàn cờ vua. Quân ở ô Xe đi ngang hoặc dọc, quân ở ô Mã nhảy chữ L, quân ở hàng Tốt tiến thẳng và bắt chéo.",
                    "A hidden piece moves and captures according to its standard starting square. From a rook’s starting square it moves along ranks and files, from a knight’s it jumps in an L, and from a pawn’s it moves forward and captures diagonally.",
                  )}
                </li>
                <li>
                  <strong>
                    {tr("Lật sau khi đi. ", "Reveal after moving. ")}
                  </strong>
                  {tr(
                    "Một nước hợp lệ lật quân vừa đi. Ví dụ quân ở b1 có thể nhảy tới c3 như Mã. Nếu lật ra Xe, nó di chuyển và khống chế ô như Xe ngay từ lúc đó.",
                    "A legal move reveals the piece that moved. For example, the piece on b1 can jump to c3 like a knight. If it reveals a rook, it moves and attacks like a rook from that moment on.",
                  )}
                </li>
                <li>
                  <strong>
                    {tr("Xem quân đã bắt. ", "See what you captured. ")}
                  </strong>
                  {tr(
                    "Nếu bắt một quân còn úp, chỉ bạn thấy danh tính thật của quân đó. Sau khi lật và xử lý phong cấp nếu có, ván cờ mới tính chiếu và chuyển lượt.",
                    "If you capture a hidden piece, only you see its true identity. Check is evaluated and the turn passes after revealing and resolving any promotion.",
                  )}
                </li>
              </ol>
            </section>
            <section>
              <h2>{tr("3. Các nước đặc biệt", "3. Special moves")}</h2>
              <ul>
                <li>
                  <strong>
                    {tr("Tốt tiến hai ô. ", "Pawn double step. ")}
                  </strong>
                  {tr(
                    "Tốt có thể tiến hai ô từ hàng 2 của Trắng hoặc hàng 7 của Đen nếu cả hai ô trống. Trong ván mới, Tốt đã lật cũng có thể tiến hai ô từ hàng 1 của Trắng hoặc hàng 8 của Đen.",
                    "A pawn can advance two squares from White’s second rank or Black’s seventh rank if both squares are empty. In new games, a revealed pawn may also do this from White’s first rank or Black’s eighth rank.",
                  )}
                </li>
                <li>
                  <strong>{tr("Bắt Tốt qua đường. ", "En passant. ")}</strong>
                  {tr(
                    "Nếu Tốt đối thủ vừa tiến hai ô và dừng cạnh Tốt của bạn, bạn có thể bắt bằng cách đi chéo vào ô nó vừa đi qua. Cơ hội chỉ có ở lượt kế tiếp và quân đích phải hiện là Tốt.",
                    "If an opposing pawn just advanced two squares and landed beside yours, you can capture it by moving diagonally into the square it passed. This is available only on the next turn, and the target must be showing as a pawn.",
                  )}
                </li>
                <li>
                  <strong>{tr("Nhập thành. ", "Castling. ")}</strong>
                  {tr(
                    "Đi Vua hai ô về phía quân góc còn úp có vai trò Xe. Vua phải chưa từng đi, đường giữa hai quân phải trống, và Vua phải an toàn ở ô hiện tại, ô đi qua và ô đích. Quân góc chuyển sang ô Vua vừa đi qua rồi lật.",
                    "Move your king two squares toward a hidden corner piece with the rook role. The king must not have moved, the path must be clear, and the king’s starting, crossing and landing squares must be safe. The corner piece moves to the square the king crossed and is revealed.",
                  )}
                </li>
                <li>
                  <strong>{tr("Phong cấp. ", "Promotion. ")}</strong>
                  {tr(
                    "Tốt tới hàng cuối phía đối phương phải phong Hậu, Xe, Tượng hoặc Mã. Quy tắc này cũng áp dụng nếu quân vừa đi lật ra Tốt ngay tại hàng đó. Đồng hồ vẫn chạy trong lúc chọn.",
                    "A pawn that reaches the far rank must promote to a queen, rook, bishop or knight. This also applies if a piece reveals a pawn on that rank. Your clock keeps running while you choose.",
                  )}
                </li>
              </ul>
            </section>
            <section>
              <h2>
                {tr("4. Thắng, thua và hòa", "4. Wins, losses and draws")}
              </h2>
              <ul>
                <li>
                  {tr(
                    "Bạn thắng khi chiếu hết, đối phương đầu hàng hoặc hết giờ chính. Chiếu hết là khi Vua đang bị chiếu và không còn nước hợp lệ để thoát.",
                    "You win by checkmate, resignation or your opponent running out of main clock time. Checkmate means the king is in check and there is no legal escape.",
                  )}
                </li>
                <li>
                  {tr(
                    "Ván hòa nếu bên tới lượt hết nước hợp lệ mà Vua không bị chiếu, chỉ còn hai Vua, cùng thế xuất hiện ba lần, qua 50 lượt của mỗi bên mà không bắt quân, đi Tốt hay lật quân, hoặc hai bên đồng ý hòa.",
                    "The game draws by stalemate, bare kings, threefold repetition, 50 moves by each side without a capture, pawn move or reveal, or mutual agreement.",
                  )}
                </li>
                <li>
                  {tr(
                    "Trong ván online, mỗi bên có 10 giây để bắt đầu nước đầu tiên. Nếu quá hạn, ván bị hủy. Chỉ ván xếp hạng đã có kết quả mới tính Elo.",
                    "In an online game, each side has 10 seconds to start their first move. If either side misses that window, the game is cancelled. Elo changes apply to completed ranked games.",
                  )}
                </li>
              </ul>
            </section>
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
          </article>
        )}
        {page === "play" && (
          <StitchGame
            navigate={setPage}
            top={player(opposite(orientation))}
            board={
              <Board
                queenImpact={sound.queenImpact}
                children={
                  <ResultCard
                    view={display}
                    live={!review}
                    analyze={openAnalysis}
                    side={yourSide}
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
                premove={review ? null : premove}
                queuePremove={setPremove}
                cancelPremove={() => setPremove(null)}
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
                  else if (!locked) void start(move);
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
                        {openAnalysis && (
                          <button
                            className="analysis-open"
                            onClick={openAnalysis}
                          >
                            {tr("Xem lại", "Review")}
                          </button>
                        )}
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
            {...(gameAnalysis && {
              board: (
                <AnalysisBoard
                  analysis={gameAnalysis}
                  orientation={orientation}
                  skin={profile?.skin_id}
                />
              ),
              controls: (
                <AnalysisPanel
                  analysis={gameAnalysis}
                  history={display.history}
                  flip={() => setOrientation(opposite(orientation))}
                  sound={sound}
                />
              ),
            })}
          />
        )}
      </div>
    </main>
  );
}
