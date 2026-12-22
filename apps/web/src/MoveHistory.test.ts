import { expect, test } from "vitest";
import type { PlayedMove } from "@hidden-chess/engine/game";
import { moveRounds } from "./MoveHistory";

const played = (move: Partial<PlayedMove>): PlayedMove => ({
  from: 0,
  to: 8,
  color: "w",
  check: false,
  mate: false,
  ...move,
});

test("Quân úp ghi theo kiểu đã đi kèm quân lật ra, không dùng dấu phong cấp", () => {
  const [round] = moveRounds([
    played({
      from: 7,
      to: 63,
      revealed: "P",
      promotion: "Q",
      captured: { color: "b", kind: "R", promotedFromPawn: false },
      check: true,
      mate: true,
    }),
  ]);
  expect(round.w).toMatchObject({
    icon: "♜",
    notation: "xh8 (♛)#",
  });
});

test("Quân úp lật khác kiểu ghi kiểu đã đi và quân lật", () => {
  const [round] = moveRounds([
    played({ from: 1, to: 18, revealed: "R", check: true }),
  ]);
  expect(round.w).toMatchObject({
    icon: "♞",
    notation: "c3 (♜)+",
  });
});

test("Phong cấp thật giữ dấu bằng và các nước sau dùng quân đã phong", () => {
  const [round] = moveRounds([
    played({ from: 48, to: 56, promotion: "Q" }),
    played({ from: 56, to: 49, color: "b" }),
  ]);
  expect(round.w).toMatchObject({ icon: "", notation: "a8=♛" });
  expect(round.b).toMatchObject({ icon: "♛", notation: "b7" });
});
