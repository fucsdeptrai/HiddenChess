import { tr } from "./language";
import { useEffect, useState } from "react";
import type { Profile } from "./Account";
import { Avatar } from "./Avatar";
import { api } from "./remote";
import "./profile.css";

type Rating = {
  started_at: number;
  ended_at: number;
  before_rating: number;
  after_rating: number;
};
type Game = {
  id: string;
  started_at: number;
  ended_at: number;
  total: number;
  mode: string;
  side: "w" | "b";
  outcome: "w" | "b" | "draw";
  opponent_name: string;
  opponent_avatar: string | null;
  opponent_rating: number | null;
  my_rating: number | null;
  delta: number | null;
};

const date = new Intl.DateTimeFormat(tr("vi-VN", "en-US"), {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const gameDate = new Intl.DateTimeFormat(tr("vi-VN", "en-US"), {
  dateStyle: "short",
  timeStyle: "short",
});
const signed = (n: number) => (n > 0 ? "+" + n : String(n));

function RatingChart({ ratings }: { ratings: Rating[] }) {
  const [month, setMonth] = useState(false);
  const [cutoff] = useState(() => Date.now() - 30 * 86400000);
  const events = month ? ratings.filter((r) => r.ended_at >= cutoff) : ratings;
  const first = events[0];
  const points = first
    ? [
        {
          time: month ? Math.max(cutoff, first.started_at) : first.started_at,
          value: first.before_rating,
        },
        ...events.map((r) => ({ time: r.ended_at, value: r.after_rating })),
      ]
    : [];
  const last = points.at(-1);
  const start = points[0]?.time ?? 0;
  const span = Math.max(1, (last?.time ?? 0) - start);
  const values = points.map((p) => p.value);
  const min = Math.floor(Math.min(...values) / 10) * 10 - 10;
  const max = Math.ceil(Math.max(...values) / 10) * 10 + 10;
  const x = (time: number) => (100 * (time - start)) / span;
  const y = (v: number) => (100 * (max - v)) / (max - min);
  return (
    <section className="panel rating-chart">
      <header>
        <h3>{tr("Biến động Elo", "Elo history")}</h3>
        <div>
          {[true, false].map((short) => (
            <button
              key={String(short)}
              aria-pressed={month === short}
              onClick={() => setMonth(short)}
            >
              {short ? tr("30 ngày", "30 days") : tr("Tất cả", "All time")}
            </button>
          ))}
        </div>
      </header>
      {last && first && (
        <>
          <div className="rating-plot">
            {[max, (max + min) / 2, min].map((value) => (
              <span key={value} style={{ top: y(value) + "%" }}>
                {value}
              </span>
            ))}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              role="img"
              aria-label={`Elo ${first.before_rating} → ${last.value} · ${events.length} ${tr("ván xếp hạng", "ranked games")}`}
            >
              <polyline
                points={points
                  .map((p) => x(p.time) + "," + y(p.value))
                  .join(" ")}
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <i style={{ left: x(last.time) + "%", top: y(last.value) + "%" }} />
          </div>
          <footer>
            <time>{date.format(start)}</time>
            <time>{date.format(last.time)}</time>
          </footer>
        </>
      )}
    </section>
  );
}

function GameRow({ game, profile }: { game: Game; profile: Profile }) {
  const draw = game.outcome === "draw";
  const won = game.side === game.outcome;
  const seconds = Math.max(
    0,
    Math.floor((game.ended_at - game.started_at) / 1000),
  );
  const duration =
    seconds >= 60
      ? tr(
          `${Math.floor(seconds / 60)} phút ${seconds % 60} giây`,
          `${Math.floor(seconds / 60)} min ${seconds % 60} sec`,
        )
      : tr(`${seconds} giây`, `${seconds} sec`);
  return (
    <li className="past-game">
      <div className="past-mode">
        {game.mode === "ranked"
          ? tr("Xếp hạng", "Ranked")
          : game.mode === "bot"
            ? tr("Giao hữu · Ghép nhanh", "Casual · Quick match")
            : tr("Giao hữu", "Casual")}
        <time dateTime={new Date(game.started_at).toISOString()}>
          {gameDate.format(game.started_at)}
        </time>
        <small className="past-duration">
          {tr("Thời lượng", "Duration")} {duration}
        </small>
      </div>
      <div>
        {(["w", "b"] as const).map((side) => {
          const me = side === game.side;
          const rating = me ? game.my_rating : game.opponent_rating;
          const avatar = me ? profile.avatar_id : game.opponent_avatar;
          return (
            <div className="past-player" key={side}>
              <span aria-hidden="true">
                {avatar ? <Avatar id={avatar} /> : "♟"}
              </span>
              <i
                className={side}
                role="img"
                aria-label={
                  side === "w" ? tr("Trắng", "White") : tr("Đen", "Black")
                }
              />
              <b>{me ? profile.display_name : game.opponent_name}</b>
              {rating != null && <small>({rating})</small>}
              <strong>{draw ? "½" : game.outcome === side ? 1 : 0}</strong>
            </div>
          );
        })}
      </div>
      <div
        className="past-result"
        data-result={draw ? "draw" : won ? "win" : "loss"}
      >
        {draw ? (
          tr("Hòa", "Draw")
        ) : (
          <span className="sr-only">
            {won ? tr("Thắng", "Win") : tr("Thua", "Loss")}
          </span>
        )}
        <small>{game.delta == null ? "—" : signed(game.delta) + " Elo"}</small>
      </div>
    </li>
  );
}

export function ProfileHistory({ profile }: { profile: Profile }) {
  const [games, setGames] = useState<Game[]>([]);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void Promise.all([
      api<Game[]>("/api/me/games"),
      api<Rating[]>("/api/me/ratings"),
    ])
      .then(([history, series]) => {
        if (active) {
          setGames(history);
          setRatings(series);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const total = games[0]?.total ?? 0;
  async function more() {
    const last = games.at(-1);
    if (!last) return;
    setLoading(true);
    setError(false);
    try {
      const next = await api<Game[]>(
        `/api/me/games?cursor=${last.ended_at}&before=${encodeURIComponent(last.id)}`,
      );
      setGames([...games, ...next]);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  if (!games.length && loading)
    return <p role="status">{tr("Đang tải lịch sử…", "Loading history…")}</p>;
  if (!games.length && error)
    return (
      <p role="alert">
        {tr(
          "Không tải được lịch sử và Elo. Vui lòng tải lại trang.",
          "Could not load games and ratings. Reload the page.",
        )}
      </p>
    );
  return (
    <>
      <RatingChart ratings={ratings} />
      <section className="panel past-games">
        <h3>
          {tr("Lịch sử ván đấu", "Game history")} <span>({total})</span>
        </h3>
        {games.length ? (
          <ul>
            {games.map((game) => (
              <GameRow key={game.id} profile={profile} game={game} />
            ))}
          </ul>
        ) : (
          <p>
            {tr(
              "Chưa có ván online nào hoàn tất.",
              "No completed online games yet.",
            )}
          </p>
        )}
        {error && (
          <p role="alert">
            {tr(
              "Không tải được các ván trước.",
              "Could not load earlier games.",
            )}
          </p>
        )}
        {games.length < total && (
          <button disabled={loading} onClick={() => void more()}>
            {loading
              ? tr("Đang tải…", "Loading…")
              : tr("Xem thêm", "Show more")}
          </button>
        )}
      </section>
    </>
  );
}
