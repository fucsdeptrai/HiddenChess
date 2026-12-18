import { expect, test } from "vitest";
import { createGame, parseSquare } from "@hidden-chess/engine";
import {
  applyMove,
  gameView,
  promote,
  startGame,
} from "@hidden-chess/engine/game";
import { positionFixture, seededRandomInt } from "../../engine/src/fixtures";
import { chooseMove } from "./index";

const fixed = { samples: 1, deadline: 1, now: () => 0 };
test("B01 · danh tính khác nhau dưới cùng view vẫn cho cùng quyết định", () => {
  const a = createGame(seededRandomInt(1));
  const b = createGame(seededRandomInt(2));
  expect(a.board).not.toEqual(b.board);
  const va = gameView(startGame(a));
  const vb = gameView(startGame(b));
  expect(va).toEqual(vb);
  expect(chooseMove(va, fixed, seededRandomInt(3))).toEqual(
    chooseMove(vb, fixed, seededRandomInt(3)),
  );
});

test("B02 · tìm chiếu hết đã thấy và fallback hợp lệ khi hết thời gian", () => {
  const position = positionFixture({
    a8: { color: "b", role: "K", actual: "K", revealed: true },
    c6: { color: "w", role: "K", actual: "K", revealed: true },
    c7: { color: "w", role: "Q", actual: "Q", revealed: true },
  });
  const game = startGame(position);
  const view = gameView(game);
  if (game.result) throw new Error("Fixture đã kết thúc.");
  const chosen = chooseMove(view, fixed, seededRandomInt(3));
  expect(chosen).toEqual({
    type: "move",
    move: { from: parseSquare("c7"), to: parseSquare("b7") },
  });
  const fallback = chooseMove(
    view,
    { ...fixed, deadline: 0 },
    seededRandomInt(3),
  );
  expect(fallback?.type === "move" && view.moves).toContainEqual(
    fallback?.type === "move" ? fallback.move : null,
  );
});

test("B02 · chỉ còn một nước cứu Vua", () => {
  const game = startGame(
    positionFixture({
      a1: { color: "w", role: "K", actual: "K", revealed: true },
      c3: { color: "b", role: "K", actual: "K", revealed: true },
      a8: { color: "b", role: "R", actual: "R", revealed: true },
    }),
  );
  const view = gameView(game);
  expect(view.moves).toEqual([
    { from: parseSquare("a1"), to: parseSquare("b1") },
  ]);
  expect(chooseMove(view, fixed, seededRandomInt(5))).toEqual({
    type: "move",
    move: view.moves[0],
  });
});

test("B02 · tránh nước cho đối thủ chiếu hết ngay", () => {
  const game = startGame(
    positionFixture({
      a1: { color: "w", role: "K", actual: "K", revealed: true },
      h1: { color: "w", role: "R", actual: "R", revealed: true },
      c3: { color: "b", role: "K", actual: "K", revealed: true },
      b3: { color: "b", role: "Q", actual: "Q", revealed: true },
      f1: { color: "b", role: "N", actual: "N", revealed: true },
    }),
  );
  const command = chooseMove(gameView(game), fixed, seededRandomInt(3));
  if (command?.type !== "move") throw new Error("Thiếu nước đi.");
  const played = applyMove(game, command.move);
  if (!played.ok) throw new Error("Nước đi không hợp lệ.");
  expect(
    gameView(played.game).moves.some((move) => {
      const reply = applyMove(played.game, move);
      return reply.ok && reply.game.result?.reason === "mate";
    }),
  ).toBe(false);
});

test("B03 · 50 seed đến 200 nửa nước với giới hạn một vòng mẫu", () => {
  const latency: number[] = [];
  let cut = 0;
  let errors = 0;
  for (let seed = 0; seed < 50; seed++) {
    const random = seededRandomInt(seed);
    let game = startGame(createGame(random));
    for (let ply = 0; ply < 200 && !game.result; ply++) {
      do {
        const start = performance.now();
        const command = chooseMove(
          gameView(game),
          { samples: 1, deadline: start + 4, now: () => performance.now() },
          random,
        );
        latency.push(performance.now() - start);
        if (!command) {
          errors++;
          break;
        }
        const next =
          command.type === "move"
            ? applyMove(game, command.move)
            : promote(game, command.choice);
        if (!next.ok) {
          errors++;
          break;
        }
        game = next.game;
      } while (game.pendingPromotion);
    }
    if (!game.result) cut++;
  }
  latency.sort((a, b) => a - b);
  const percentile = (p: number) =>
    latency[Math.floor((latency.length - 1) * p)].toFixed(2);
  process.stdout.write(
    `B03: ${latency.length} lệnh, ${errors} lỗi, ${cut}/50 ván chạm trần, p50=${percentile(0.5)}ms, p95=${percentile(0.95)}ms\n`,
  );
  expect(errors).toBe(0);
}, 120000);

test("B04 · bot nhận ra Tốt có thể bắt qua đường", () => {
  const position = positionFixture(
    {
      e1: { color: "w", role: "K", actual: "K", revealed: true },
      e8: { color: "b", role: "K", actual: "K", revealed: true },
      e5: { color: "w", role: "P", actual: "P", revealed: true },
      d7: { color: "b", role: "P", actual: "P", revealed: false },
    },
    "b",
  );
  const played = applyMove(startGame({ ...position, rulesVersion: "up-2" }), {
    from: parseSquare("d7")!,
    to: parseSquare("d5")!,
  });
  if (!played.ok) throw Error(played.error);
  const command = chooseMove(gameView(played.game), fixed, seededRandomInt(1));
  expect(command).toMatchObject({
    type: "move",
    move: {
      from: parseSquare("e5"),
      to: parseSquare("d6"),
      captureSquare: parseSquare("d5"),
    },
  });
});
