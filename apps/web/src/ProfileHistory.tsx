import type { RatingMode } from "@hidden-chess/match";
import { profileRating, ratingNames } from "./ratings";
import { tr } from "./language";
import { useEffect, useState } from "react";
import type { Profile } from "./Account";
import { Avatar } from "./Avatar";
import { api } from "./remote";
import "./profile.css";

type Rating = {
  category: RatingMode;
  started_at: number;
  ended_at: number;
  before_rating: number;
  after_rating: number;
};
type Game = {
  id: string;
  started_at: number;
  ended_at: number;
  initial_ms: number | null;
  increment_ms: number | null;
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

function RatingChart({
  ratings,
  profile,
}: {
  ratings: Rating[];
  profile: Profile;
}) {
  const [month, setMonth] = useState(false);
  const [now] = useState(Date.now);
  const cutoff = now - 30 * 86400000;
  const events = month
    ? ratings.filter((event) => event.ended_at >= cutoff)
    : ratings;
  const start =
    month || !events.length
      ? cutoff
      : events.reduce(
          (earliest, event) =>
            Math.min(earliest, event.started_at, event.ended_at - 1),
          events[0].ended_at,
        );
  const lastEvent = events.at(-1)?.ended_at ?? now;
  const end = month ? Math.max(now, lastEvent) : lastEvent;
  const span = Math.max(1, end - start);
  const startDate = date.format(start);
  const endDate = date.format(end);
  const series = (["blitz", "bullet", "rapid"] as const).map((mode) => {
    const changes = events.filter((event) => event.category === mode);
    const score = profileRating(profile, mode).score;
    const first = changes[0]?.before_rating ?? score;
    const last = changes.at(-1)?.after_rating ?? score;
    return {
      mode,
      last,
      points: new Map([
        [start, first],
        ...changes.map(
          (event) => [event.ended_at, event.after_rating] as const,
        ),
        [end, last],
      ]),
    };
  });
  const values = series.flatMap(({ points }) => [...points.values()]);
  const min = Math.floor(Math.min(...values) / 10) * 10 - 10;
  const max = Math.ceil(Math.max(...values) / 10) * 10 + 10;
  const x = (time: number) => (100 * (time - start)) / span;
  const y = (value: number) => (100 * (max - value)) / (max - min);
  let nextLabel = 9;
  const labels = [...series]
    .sort((a, b) => b.last - a.last)
    .map(({ mode, last }, index) => {
      const dot = y(last);
      const top = Math.min(
        91 - (series.length - 1 - index) * 24,
        Math.max(nextLabel, dot),
      );
      nextLabel = top + 24;
      return { mode, last, dot, top };
    });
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
      <div className="rating-plot">
        {[max, (max + min) / 2, min].map((value) => (
          <span
            className="rating-tick"
            key={value}
            style={{ top: y(value) + "%" }}
          >
            {value}
          </span>
        ))}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          role="img"
          aria-label={series
            .map(({ mode, last }) => `${ratingNames[mode]} ${last} Elo`)
            .join(", ")}
        >
          {series.map(({ mode, points }) => (
            <polyline
              key={mode}
              data-rating-mode={mode}
              points={[...points]
                .map(([time, value]) => `${x(time)},${y(value)}`)
                .join(" ")}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <svg
          className="rating-connectors"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {labels.map(({ mode, dot, top }) => (
            <path
              key={mode}
              data-rating-mode={mode}
              d={`M0 ${dot} H22 L82 ${top} H100`}
              fill="none"
              stroke="currentColor"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        {labels.map(({ mode, last, top }) => (
          <span
            className="rating-label"
            key={mode}
            data-rating-mode={mode}
            style={{ top: top + "%" }}
          >
            {ratingNames[mode]} <b>{last}</b>
          </span>
        ))}
      </div>
      {events.length > 0 && (
        <footer>
          <time>{startDate}</time>
          {endDate !== startDate && <time>{endDate}</time>}
        </footer>
      )}
    </section>
  );
}

function GameRow({ game, profile }: { game: Game; profile: Profile }) {
  const draw = game.outcome === "draw";
  const won = game.side === game.outcome;
  const minutes = game.initial_ms == null ? null : game.initial_ms / 60000;
  const increment = (game.increment_ms ?? 0) / 1000;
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
        {minutes !== null && (
          <small className="past-duration">
            {increment
              ? `${minutes}+${increment}`
              : `${minutes} ${tr("phút", "min")}`}
          </small>
        )}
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
      <RatingChart ratings={ratings} profile={profile} />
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
