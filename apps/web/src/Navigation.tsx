import { tr } from "./language";
import "./navigation.css";

const items = [
  ["home", tr("Sảnh", "Lobby"), "M3 10 12 3l9 7v11h-6v-7H9v7H3Z"],
  [
    "leaderboard",
    tr("Xếp hạng", "Rankings"),
    "M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 2v6m-5 1h10",
  ],
  [
    "collection",
    tr("Bộ sưu tập", "Collection"),
    "m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5",
  ],
  [
    "account",
    tr("Hồ sơ", "Profile"),
    "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0",
  ],
] as const;

export function Navigation({
  page,
  navigate,
}: {
  page: string;
  navigate: (target: (typeof items)[number][0]) => void;
}) {
  return (
    <nav
      className="chess-nav"
      aria-label={tr("Điều hướng chính", "Main navigation")}
    >
      <strong>
        <img src="/pieces/w-A.svg" alt="" width="36" height="36" />
        <span>MaskChess</span>
      </strong>
      {items.map(([target, label, path]) => (
        <button
          key={target}
          type="button"
          aria-current={page === target ? "page" : undefined}
          onClick={() => navigate(target)}
        >
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={path} />
          </svg>
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
