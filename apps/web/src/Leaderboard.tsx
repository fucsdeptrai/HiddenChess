import { tr } from "./language";
import { Avatar } from "./Avatar";
import { useEffect, useState } from "react";
import type { Profile } from "./Account";
import { api } from "./remote";
import { ratingModes, type RatingMode } from "@hidden-chess/match";
import { profileRating, ratingNames } from "./ratings";

type Entry = {
  rank: number;
  user_id: string;
  display_name: string;
  avatar_id: string;
  rating: number;
  peak_rating: number;
  games_count: number;
  wins: number;
};

export function Leaderboard({ profile }: { profile: Profile | null }) {
  const [category, setCategory] = useState<RatingMode>("blitz");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void api<{ entries: Entry[]; total: number }>(
      `/api/leaderboard?category=${category}`,
    )
      .then((data) => {
        if (!active) return;
        setEntries(data.entries);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(
          reason instanceof Error
            ? reason.message
            : tr(
                "Không tải được bảng xếp hạng.",
                "Could not load the leaderboard.",
              ),
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category]);
  const first = entries[0];
  const last = entries.at(-1);
  const own = profile && !profile.guest ? profile : null;
  return (
    <section
      className="panel leaderboard-panel"
      aria-labelledby="leaderboard-title"
    >
      <div className="leaderboard-head">
        <div>
          <h2 id="leaderboard-title">{tr("Bảng xếp hạng", "Leaderboard")}</h2>
          <p className="leaderboard-sub">
            {first && last
              ? `${entries.length} ${tr("kỳ thủ", "players")} · Elo ${last.rating}–${first.rating}`
              : tr("Xếp hạng theo Elo", "Ranked by Elo")}
          </p>
        </div>
        {own && (
          <p className="leaderboard-self">
            {tr("Elo của bạn", "Your Elo")}{" "}
            <strong>{profileRating(own, category).score}</strong>
          </p>
        )}
      </div>
      <div
        className="leaderboard-modes"
        role="group"
        aria-label={tr("Chế độ xếp hạng", "Ranked time control")}
      >
        {ratingModes.map((mode) => (
          <button
            key={mode}
            type="button"
            data-rating-mode={mode}
            aria-pressed={category === mode}
            onClick={() => {
              if (category === mode) return;
              setLoading(true);
              setError("");
              setEntries([]);
              setCategory(mode);
            }}
          >
            {ratingNames[mode]}
          </button>
        ))}
      </div>
      {loading && (
        <p role="status">
          {tr("Đang tải bảng xếp hạng…", "Loading leaderboard…")}
        </p>
      )}
      {error && (
        <p role="status" className="error">
          {error}
        </p>
      )}
      {!loading && !error && (
        <div className="leaderboard-scroll">
          <table
            className="leaderboard-table"
            aria-label={tr("Bảng xếp hạng theo Elo", "Elo leaderboard")}
          >
            <thead>
              <tr>
                <th scope="col">{tr("Xếp hạng", "Rank")}</th>
                <th scope="col">{tr("Kỳ thủ", "Player")}</th>
                <th scope="col">Elo</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr
                  key={entry.user_id}
                  className={
                    entry.rank <= 3
                      ? `leaderboard-top leaderboard-top-${entry.rank}`
                      : undefined
                  }
                >
                  <td className="leaderboard-rank">
                    <span aria-label={`${tr("Hạng", "Rank")} ${entry.rank}`}>
                      {entry.rank}
                    </span>
                  </td>
                  <td>
                    <div className="leaderboard-player">
                      <span className="leaderboard-avatar" aria-hidden="true">
                        <Avatar id={entry.avatar_id} />
                      </span>
                      <span className="leaderboard-name">
                        {entry.display_name}
                      </span>
                    </div>
                  </td>
                  <td className="leaderboard-rating">{entry.rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
