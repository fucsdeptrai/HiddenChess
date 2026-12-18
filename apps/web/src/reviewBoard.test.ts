import { expect, test } from "vitest";
import { reviewBoard } from "./reviewBoard";
import type { PlayedMove } from "@hidden-chess/engine/game";

test("Xem lại chỉ lật quân ở đúng nước và giữ nguyên quân đã phong cấp", () => {
  const history: PlayedMove[] = [
    { from: 8, to: 48, color: "w", revealed: "P", check: false, mate: false },
    { from: 48, to: 56, color: "w", promotion: "Q", check: false, mate: false },
    { from: 56, to: 57, color: "w", check: false, mate: false },
  ];
  expect(reviewBoard(history, 0)[8]).toMatchObject({ hidden: true });
  expect(reviewBoard(history, 1)[48]).toMatchObject({
    kind: "P",
    hidden: false,
  });
  expect(reviewBoard(history, 3)[57]).toMatchObject({
    kind: "Q",
    hidden: false,
  });
  expect(reviewBoard(history, 3)[56]).toBeNull();
});
test("Xem lại nhập thành và bắt qua đường cập nhật cả ô phụ", () => {
  const board = reviewBoard(
    [
      {
        from: 4,
        to: 6,
        color: "w",
        rook: { from: 7, to: 5 },
        rookRevealed: "N",
        check: false,
        mate: false,
      },
      {
        from: 48,
        to: 17,
        color: "b",
        revealed: "P",
        captureSquare: 9,
        check: false,
        mate: false,
      },
    ],
    2,
  );
  expect(board[5]).toMatchObject({ kind: "N", hidden: false });
  expect(board[6]).toMatchObject({ kind: "K" });
  expect(board[7]).toBeNull();
  expect(board[9]).toBeNull();
});
