import { Avatar } from "./Avatar";
import { useEffect, useState } from "react";
import type { Profile } from "./Account";
import { api } from "./remote";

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
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void api<{ entries: Entry[]; total: number }>("/api/leaderboard")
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
            : "Không tải được bảng xếp hạng.",
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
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
          <h2 id="leaderboard-title">Bảng xếp hạng</h2>
          <p className="leaderboard-sub">
            {first && last
              ? `${entries.length} kỳ thủ · Elo ${last.rating}–${first.rating}`
              : "Xếp hạng theo Elo"}
          </p>
        </div>
        {own && (
          <p className="leaderboard-self">
            Elo của bạn <strong>{own.rating}</strong>
          </p>
        )}
      </div>
      {loading && <p role="status">Đang tải bảng xếp hạng…</p>}
      {error && (
        <p role="status" className="error">
          {error}
        </p>
      )}
      {!loading && !error && (
        <div className="leaderboard-scroll">
          <table
            className="leaderboard-table"
            aria-label="Bảng xếp hạng theo Elo"
          >
            <thead>
              <tr>
                <th scope="col">Xếp hạng</th>
                <th scope="col">Kỳ thủ</th>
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
                    <span aria-label={`Hạng ${entry.rank}`}>{entry.rank}</span>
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
