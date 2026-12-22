import { expect, test } from "vitest";
import { createGame, parseSquare, projectBoard } from "@hidden-chess/engine";
import { applyMove, captureView, replay } from "@hidden-chess/engine/game";
import { analysisFrames } from "./analysisGame";

test("Phân tích online giữ các lần lật và bắt đã ghi, rồi dùng một túi quân hợp lệ cho thế thử", () => {
  const square = (name: string) => parseSquare(name)!;
  const initial = createGame((max) => max - 1);
  const original = replay(
    initial,
    [
      ["b1", "c3"],
      ["a7", "a6"],
      ["c3", "c7"],
    ].map(([from, to]) => ({
      type: "move",
      move: { from: square(from), to: square(to) },
    })),
  );
  const history = original.at(-1)!.history;
  const frames = analysisFrames(history, initial.rulesVersion, () => 0);
  expect(frames.map((frame) => projectBoard(frame.board))).toEqual(
    original.map((frame) => projectBoard(frame.board)),
  );
  expect(frames.at(-1)?.history).toEqual(history);
  const hiddenCapture = captureView(history, null, "b");
  const privateFrames = analysisFrames(
    hiddenCapture.history,
    initial.rulesVersion,
    () => 0,
  );
  expect(privateFrames.map((frame) => projectBoard(frame.board))).toEqual(
    original.map((frame) => projectBoard(frame.board)),
  );
  for (const color of ["w", "b"]) {
    const kinds = (board: typeof initial.board) =>
      board
        .flatMap((piece) => (piece?.color === color ? [piece.actual] : []))
        .sort();
    expect(kinds(frames[0].board)).toEqual(kinds(initial.board));
  }
  const alternative = applyMove(frames[0], {
    from: square("b1"),
    to: square("a3"),
  });
  expect(alternative.ok && alternative.game.history[0].revealed).toBe("R");
  expect(frames[0].history).toHaveLength(0);
  expect(frames.at(-1)?.history).toHaveLength(3);
});
