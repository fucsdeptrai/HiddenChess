import type { RatingMode } from "@hidden-chess/match";

export const ratingIcons: Record<RatingMode, { path: string; color: string }> =
  {
    bullet: {
      path: "M9 15 5 14l-3 1 4-6 4-1Q15 2 22 2q0 7-6 12l-1 4-6 4 1-4Zm-3 2-3 4 4-2M16 7a1 1 0 1 0 0 2 1 1 0 1 0 0-2",
      color: "#ffbd45",
    },
    blitz: {
      path: "M14 2 4 14h7l-1 8 10-13h-7Z",
      color: "#f5d55d",
    },
    rapid: {
      path: "M9 2h6m-3 0v3m6 2 2-2m-8 4v5l3 2m5-2a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z",
      color: "#a8d86a",
    },
  };
