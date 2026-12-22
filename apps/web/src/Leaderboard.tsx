import { tr } from "./language";
import { Avatar } from "./Avatar";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Profile } from "./Account";
import { api } from "./remote";
import { ratingModes, type RatingMode } from "@hidden-chess/match";
import { ratingNames } from "./ratings";
import { ratingIcons } from "./ratingIcons";

type Entry = {
  rank: number;
  user_id: string;
  display_name: string;
  avatar_id: string;
  rating: number;
  peak_rating: number;
  games_count: number;
  wins: number;
  simulated: boolean;
};

type EloBand = "all" | "under1200" | "1200-1500" | "1500-1800" | "over1800";

const eloBands: {
  id: EloBand;
  label: () => string;
  test: (rating: number) => boolean;
}[] = [
  { id: "all", label: () => tr("Tất cả Elo", "All Elo"), test: () => true },
  {
    id: "under1200",
    label: () => tr("Dưới 1200", "Under 1200"),
    test: (rating) => rating < 1200,
  },
  {
    id: "1200-1500",
    label: () => tr("1200 – 1500", "1200 – 1500"),
    test: (rating) => rating >= 1200 && rating < 1500,
  },
  {
    id: "1500-1800",
    label: () => tr("1500 – 1800", "1500 – 1800"),
    test: (rating) => rating >= 1500 && rating < 1800,
  },
  {
    id: "over1800",
    label: () => tr("Trên 1800", "Over 1800"),
    test: (rating) => rating >= 1800,
  },
];

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

function winRate(entry: Entry | null | undefined) {
  if (!entry || entry.games_count <= 0) return "—";
  return `${Math.round((entry.wins / entry.games_count) * 100)}%`;
}

export function Leaderboard({ profile }: { profile: Profile | null }) {
  const [category, setCategory] = useState<RatingMode>("blitz");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [me, setMe] = useState<{ rank: number; rating: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [eloBand, setEloBand] = useState<EloBand>("all");
  const [highlightRank, setHighlightRank] = useState<number | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const ownRowRef = useRef<HTMLTableRowElement | null>(null);
  const filterRef = useRef<HTMLDivElement | null>(null);
  const infoRef = useRef<HTMLDivElement | null>(null);
  const pendingJump = useRef(false);
  const highlightTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void api<{
      entries: Entry[];
      total: number;
      me: { rank: number; rating: number } | null;
    }>(`/api/leaderboard?category=${category}`)
      .then((data) => {
        if (!active) return;
        setEntries(data.entries);
        setMe(data.me);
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

  useEffect(
    () => () => {
      window.clearTimeout(highlightTimer.current);
    },
    [],
  );

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (filterRef.current && !filterRef.current.contains(target)) {
        setFilterOpen(false);
      }
      if (infoRef.current && !infoRef.current.contains(target)) {
        setInfoOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setFilterOpen(false);
      setInfoOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const own = profile && !profile.guest ? profile : null;
  const normalizedQuery = normalize(query);
  const filtered = useMemo(() => {
    const band = eloBands.find((item) => item.id === eloBand)!;
    return entries.filter(
      (entry) =>
        band.test(entry.rating) &&
        (!normalizedQuery ||
          normalize(entry.display_name).includes(normalizedQuery)),
    );
  }, [entries, eloBand, normalizedQuery]);
  const filtersActive = normalizedQuery.length > 0 || eloBand !== "all";
  const simulatedCount = entries.filter((entry) => entry.simulated).length;
  const ownEntry = me ? entries.find((entry) => entry.rank === me.rank) : null;
  const ownRank = me?.rank ?? null;

  function jumpToOwn() {
    if (!me) return;
    if (filtersActive) {
      pendingJump.current = true;
      setQuery("");
      setEloBand("all");
      return;
    }
    scrollToOwn();
  }

  function scrollToOwn() {
    if (!me) return;
    const node = ownRowRef.current;
    if (!node) return;
    const reduce = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    node.scrollIntoView({
      block: "center",
      inline: "nearest",
      behavior: reduce ? "auto" : "smooth",
    });
    node.focus({ preventScroll: true });
    setHighlightRank(me.rank);
    window.clearTimeout(highlightTimer.current);
    highlightTimer.current = window.setTimeout(
      () => setHighlightRank(null),
      2400,
    );
  }

  useEffect(() => {
    if (!pendingJump.current || filtersActive || loading) return;
    pendingJump.current = false;
    const frame = window.requestAnimationFrame(scrollToOwn);
    return () => window.cancelAnimationFrame(frame);
  }, [filtersActive, loading, entries]);

  function resetFilters() {
    setQuery("");
    setEloBand("all");
    setFilterOpen(false);
  }

  function rowClass(entry: Entry) {
    const classes: string[] = [];
    if (entry.rank <= 3)
      classes.push("leaderboard-top", `leaderboard-top-${entry.rank}`);
    if (me && entry.rank === me.rank) classes.push("leaderboard-own");
    if (highlightRank === entry.rank) classes.push("leaderboard-jump");
    return classes.length ? classes.join(" ") : undefined;
  }

  return (
    <section
      className="panel leaderboard-panel"
      aria-labelledby="leaderboard-title"
    >
      <div className="leaderboard-head">
        <h2 id="leaderboard-title">{tr("Bảng xếp hạng", "Leaderboard")}</h2>
        <div className="leaderboard-meta">
          <p className="leaderboard-subtitle">
            <span className="leaderboard-subtitle-text">
              {tr(
                "Elo cập nhật sau mỗi ván xếp hạng",
                "Elo updated after each ranked game",
              )}
            </span>
            {!loading && !error && (
              <span
                className="leaderboard-count"
                role="status"
                aria-live="polite"
              >
                {filtersActive
                  ? tr(
                      `Hiển thị ${filtered.length}/${entries.length} kỳ thủ`,
                      `Showing ${filtered.length}/${entries.length} players`,
                    )
                  : tr(`${entries.length} kỳ thủ`, `${entries.length} players`)}
              </span>
            )}
          </p>
          {!loading && !error && simulatedCount > 0 && (
            <div className="leaderboard-info" ref={infoRef}>
              <button
                type="button"
                className="leaderboard-info-button"
                aria-label={tr(
                  `Thông tin dữ liệu mô phỏng: Có ${simulatedCount} hồ sơ dùng thống kê mô phỏng.`,
                  `Simulated data: ${simulatedCount} profiles show simulated statistics.`,
                )}
                title={tr(
                  `Có ${simulatedCount} hồ sơ dùng thống kê mô phỏng.`,
                  `${simulatedCount} profiles show simulated statistics.`,
                )}
                aria-expanded={infoOpen}
                aria-controls="leaderboard-bot-info"
                onClick={() => setInfoOpen((open) => !open)}
              >
                <span aria-hidden="true">ⓘ</span>
              </button>
              {infoOpen && (
                <div
                  id="leaderboard-bot-info"
                  className="leaderboard-info-tip"
                  role="status"
                >
                  {tr(
                    `Có ${simulatedCount} hồ sơ dùng thống kê mô phỏng.`,
                    `${simulatedCount} profiles show simulated statistics.`,
                  )}
                </div>
              )}
            </div>
          )}
        </div>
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
              setMe(null);
              resetFilters();
              setFilterOpen(false);
              setInfoOpen(false);
              setHighlightRank(null);
              setCategory(mode);
            }}
          >
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke={ratingIcons[mode].color}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={ratingIcons[mode].path} />
            </svg>
            <span>{ratingNames[mode]}</span>
          </button>
        ))}
      </div>
      {!loading && !error && (
        <div className="leaderboard-tools">
          <div className="leaderboard-search">
            <label className="sr-only" htmlFor="leaderboard-search">
              {tr("Tìm kỳ thủ", "Search players")}
            </label>
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="leaderboard-search"
              type="search"
              value={query}
              placeholder={tr("Tìm theo tên kỳ thủ…", "Search by player name…")}
              autoComplete="off"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                className="leaderboard-search-clear"
                aria-label={tr("Xoá tìm kiếm", "Clear search")}
                onClick={() => setQuery("")}
              >
                ×
              </button>
            )}
          </div>
          <div className="leaderboard-filter" ref={filterRef}>
            <button
              type="button"
              className={
                eloBand === "all"
                  ? "leaderboard-filter-button"
                  : "leaderboard-filter-button leaderboard-filter-active"
              }
              aria-label={tr("Lọc Elo", "Filter Elo")}
              aria-haspopup="listbox"
              aria-expanded={filterOpen}
              aria-controls="leaderboard-elo-menu"
              onClick={() => setFilterOpen((open) => !open)}
            >
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z" />
              </svg>
              <span>{tr("Lọc Elo", "Filter Elo")}</span>
            </button>
            {filterOpen && (
              <div
                id="leaderboard-elo-menu"
                className="leaderboard-filter-menu"
                role="listbox"
                aria-label={tr("Khoảng Elo", "Elo range")}
              >
                {eloBands.map((band) => (
                  <button
                    key={band.id}
                    type="button"
                    role="option"
                    aria-selected={eloBand === band.id}
                    onClick={() => {
                      setEloBand(band.id);
                      setFilterOpen(false);
                    }}
                  >
                    <span>{band.label()}</span>
                    {eloBand === band.id && (
                      <svg
                        aria-hidden="true"
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m5 12 4.5 4.5L19 7" />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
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
                <th scope="col">#</th>
                <th scope="col">{tr("Kỳ thủ", "Player")}</th>
                <th scope="col" className="leaderboard-num">
                  {tr("Số ván", "Games")}
                </th>
                <th scope="col" className="leaderboard-num">
                  {tr("Tỉ lệ thắng", "Win rate")}
                </th>
                <th scope="col" className="leaderboard-num">
                  Elo
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr className="leaderboard-empty-row">
                  <td colSpan={5}>
                    <div className="leaderboard-empty">
                      <p>
                        {tr(
                          "Không tìm thấy kỳ thủ phù hợp với bộ lọc.",
                          "No players match your filters.",
                        )}
                      </p>
                      <button type="button" onClick={resetFilters}>
                        {tr("Xoá bộ lọc", "Clear filters")}
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr
                    key={entry.user_id}
                    ref={entry.rank === ownRank ? ownRowRef : undefined}
                    className={rowClass(entry)}
                    data-rank={entry.rank}
                    tabIndex={entry.rank === ownRank ? -1 : undefined}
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
                        {entry.rank === ownRank && (
                          <span className="leaderboard-you" aria-hidden="true">
                            {tr("Bạn", "You")}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="leaderboard-num leaderboard-games">
                      {entry.games_count}
                    </td>
                    <td className="leaderboard-num leaderboard-winrate">
                      {winRate(entry)}
                    </td>
                    <td className="leaderboard-num leaderboard-rating">
                      {entry.rating}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {own && me && (
              <tfoot>
                <tr
                  ref={ownEntry ? undefined : ownRowRef}
                  className={
                    highlightRank === me.rank
                      ? "leaderboard-own leaderboard-pinned leaderboard-jump"
                      : "leaderboard-own leaderboard-pinned"
                  }
                  tabIndex={0}
                  title={tr(
                    "Nhảy tới vị trí của bạn trong bảng",
                    "Jump to your position in the table",
                  )}
                  aria-label={tr(
                    `Hạng của bạn #${me.rank}. Nhảy tới vị trí của bạn`,
                    `Your rank #${me.rank}. Jump to your position`,
                  )}
                  onClick={jumpToOwn}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    jumpToOwn();
                  }}
                >
                  <td className="leaderboard-rank">
                    <span aria-label={`${tr("Hạng", "Rank")} ${me.rank}`}>
                      #{me.rank}
                    </span>
                  </td>
                  <td>
                    <div className="leaderboard-player">
                      <span className="leaderboard-avatar" aria-hidden="true">
                        <Avatar id={own.avatar_id} />
                      </span>
                      <span className="leaderboard-pinned-label">
                        {tr("Bạn", "You")}
                      </span>
                      <span className="leaderboard-name">
                        {own.display_name}
                      </span>
                    </div>
                  </td>
                  <td className="leaderboard-num leaderboard-games">
                    {ownEntry ? ownEntry.games_count : "—"}
                  </td>
                  <td className="leaderboard-num leaderboard-winrate">
                    {winRate(ownEntry)}
                  </td>
                  <td className="leaderboard-num leaderboard-rating">
                    {me.rating}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </section>
  );
}
