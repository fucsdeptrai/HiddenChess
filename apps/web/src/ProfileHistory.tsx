import { ratingMode } from "@hidden-chess/match";
import type { RatingMode } from "@hidden-chess/match";
import { profileRating, ratingNames } from "./ratings";
import { tr } from "./language";
import { useEffect, useState } from "react";
import type { Profile } from "./Account";
import { Avatar } from "./Avatar";
import { GameReview } from "./GameReview";
import type { GameReviewTarget } from "./GameReview";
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

const eloSteps = [20, 25, 50, 100, 200, 250, 500, 1000] as const;

function axisStep(span: number) {
  const target = Math.max(span, 1) / 3;
  return eloSteps.find((step) => step >= target) ?? 2000;
}

type ChartPoint = {
  x: number;
  value: number;
  event?: Rating;
  order?: number;
};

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
  const sorted = [...ratings].sort((a, b) => a.ended_at - b.ended_at);
  const events = month
    ? sorted.filter((event) => event.ended_at >= cutoff)
    : sorted;
  const count = events.length;
  const xAt = (index: number) =>
    count <= 1 ? 50 : 4 + (92 * index) / (count - 1);
  const series = (["blitz", "bullet", "rapid"] as const).map((mode) => {
    const score = profileRating(profile, mode).score;
    const changes = events
      .map((event, index) => ({ event, index }))
      .filter(({ event }) => event.category === mode);
    let points: ChartPoint[] = [];
    if (!changes.length) {
      points = [
        { x: 0, value: score },
        { x: 100, value: score },
      ];
    } else {
      const first = changes[0]!;
      const last = changes.at(-1)!;
      if (first.index > 0)
        points.push({ x: 0, value: first.event.before_rating });
      for (const { event, index } of changes)
        points.push({
          x: xAt(index),
          value: event.after_rating,
          event,
          order: index,
        });
      if (last.index < count - 1)
        points.push({ x: 100, value: last.event.after_rating });
    }
    return {
      mode,
      last: changes.at(-1)?.event.after_rating ?? score,
      points,
    };
  });
  const values = series.flatMap(({ points }) =>
    points.map(({ value }) => value),
  );
  const step = axisStep(Math.max(...values) - Math.min(...values));
  const floor = Math.floor(Math.min(...values) / step) * step;
  const ceiling = Math.ceil(Math.max(...values) / step) * step;
  const min = floor === ceiling ? floor - step : floor;
  const ceilingMax = floor === ceiling ? ceiling + step : ceiling;
  const max = ceilingMax - min < step * 2 ? min + step * 2 : ceilingMax;
  const ticks: number[] = [];
  for (let value = min; value <= max; value += step) ticks.push(value);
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
  const startDate = events.length ? date.format(events[0]!.ended_at) : "";
  const endDate = events.length ? date.format(events.at(-1)!.ended_at) : "";
  return (
    <section className="panel rating-chart">
      <header>
        <h3>{tr("Biến động Elo", "Elo history")}</h3>
        <div
          className="rating-range"
          role="group"
          aria-label={tr("Khoảng thời gian", "Time range")}
        >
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
        {ticks.map((value) => (
          <span
            className="rating-gridline"
            key={value}
            style={{ top: y(value) + "%" }}
          />
        ))}
        {ticks.map((value) => (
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
              points={points
                .map(({ x, value }) => `${x},${y(value)}`)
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
        {series.flatMap(({ mode, points }) =>
          points
            .filter(
              (point): point is ChartPoint & { event: Rating; order: number } =>
                point.event !== undefined,
            )
            .map(({ x, value, event, order }) => {
              const diff = event.after_rating - event.before_rating;
              const tooltip = `${ratingNames[mode]} · ${gameDate.format(event.ended_at)} · ${event.before_rating} → ${event.after_rating} (${signed(diff)} Elo)`;
              const align = x < 22 ? "start" : x > 78 ? "end" : "center";
              return (
                <button
                  type="button"
                  key={`${mode}-${order}`}
                  className="rating-point"
                  data-rating-mode={mode}
                  data-align={align}
                  style={{ left: x + "%", top: y(value) + "%" }}
                  aria-label={tooltip}
                >
                  <span className="rating-tooltip" aria-hidden="true">
                    {tooltip}
                  </span>
                </button>
              );
            }),
        )}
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
      <ul
        className="rating-legend"
        aria-label={tr("Chú thích màu Elo", "Elo color legend")}
      >
        {series.map(({ mode, last }) => (
          <li key={mode} data-rating-mode={mode}>
            <i aria-hidden="true" />
            <span>{ratingNames[mode]}</span>
            <b>{last}</b>
          </li>
        ))}
      </ul>
      {events.length > 0 && (
        <footer>
          <time>{startDate}</time>
          {endDate !== startDate && <time>{endDate}</time>}
        </footer>
      )}
    </section>
  );
}

function GameRow({
  game,
  onReview,
}: {
  game: Game;
  onReview: (target: GameReviewTarget) => void;
}) {
  const draw = game.outcome === "draw";
  const won = game.side === game.outcome;
  const mySide = game.side;
  const minutes = game.initial_ms == null ? null : game.initial_ms / 60000;
  const increment = (game.increment_ms ?? 0) / 1000;
  const category = minutes === null ? null : ratingMode(minutes);
  const sideName = (side: "w" | "b") =>
    side === "w" ? tr("Trắng", "White") : tr("Đen", "Black");
  const modeLabel =
    game.mode === "ranked"
      ? tr("Xếp hạng", "Ranked")
      : game.mode === "bot"
        ? tr("Giao hữu · Ghép nhanh", "Casual · Quick match")
        : tr("Giao hữu", "Casual");
  return (
    <li className="past-game" data-game-id={game.id}>
      <button
        type="button"
        className="past-game-button"
        aria-haspopup="dialog"
        title={tr("Bấm để xem lại ván", "Click to review game")}
        onClick={() =>
          onReview({
            id: game.id,
            side: game.side,
            opponent_name: game.opponent_name,
          })
        }
      >
        <span className="past-player">
          <span className="past-avatar" aria-hidden="true">
            {game.opponent_avatar ? (
              <Avatar id={game.opponent_avatar} />
            ) : (
              "♟"
            )}
          </span>
          <i
            className={mySide}
            role="img"
            aria-label={sideName(mySide)}
            title={sideName(mySide)}
          />
          <b>{game.opponent_name}</b>
        </span>
        <span
          className="past-result"
          data-result={draw ? "draw" : won ? "win" : "loss"}
        >
          <span className="past-result-label">
            {draw
              ? tr("Hòa", "Draw")
              : won
                ? tr("Thắng", "Win")
                : tr("Thua", "Loss")}
          </span>
          {game.delta != null && (
            <small>{signed(game.delta) + " Elo"}</small>
          )}
        </span>
        <span className="past-mode">
          <span className="past-kind">{modeLabel}</span>
          {category && (
            <>
              <span className="past-sep" aria-hidden="true">
                ·
              </span>
              <span className="past-category">{ratingNames[category]}</span>
            </>
          )}
          {minutes !== null && (
            <>
              <span className="past-sep" aria-hidden="true">
                ·
              </span>
              <small className="past-duration">{`${minutes}+${increment}`}</small>
            </>
          )}
          <span className="past-sep" aria-hidden="true">
            ·
          </span>
          <time dateTime={new Date(game.started_at).toISOString()}>
            {gameDate.format(game.started_at)}
          </time>
        </span>
        <span className="sr-only">{tr("Xem lại ván", "Review game")}</span>
      </button>
    </li>
  );
}

export function ProfileHistory({ profile }: { profile: Profile }) {
  const [games, setGames] = useState<Game[]>([]);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [review, setReview] = useState<GameReviewTarget | null>(null);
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
              <GameRow key={game.id} game={game} onReview={setReview} />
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
      {review && (
        <GameReview
          game={review}
          profile={profile}
          onClose={() => setReview(null)}
        />
      )}
    </>
  );
}
