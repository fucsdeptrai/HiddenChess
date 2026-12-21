import { expect, test } from "vitest";
import { createGame, parseSquare } from "@hidden-chess/engine";
import {
  applyMove,
  gameView,
  promote,
  startGame,
} from "@hidden-chess/engine/game";
import { positionFixture, seededRandomInt } from "../../engine/src/fixtures";
import { chooseMove, nearestBotTier, type SearchStats } from "./index";

const fixed = { samples: 1, deadline: 1, now: () => 0 };

test("Bot chọn phong Hậu ngay, kể cả khi hết ngân sách tìm kiếm", () => {
  const game = startGame(
    positionFixture({
      e1: { color: "w", role: "K", actual: "K", revealed: true },
      e8: { color: "b", role: "K", actual: "K", revealed: true },
      a7: { color: "w", role: "P", actual: "P", revealed: true },
      h7: { color: "b", role: "P", actual: "N", revealed: false },
    }),
  );
  const played = applyMove(game, {
    from: parseSquare("a7")!,
    to: parseSquare("a8")!,
  });
  if (!played.ok || !played.game.pendingPromotion)
    throw new Error("Thiếu thế chờ phong cấp.");
  const view = gameView(played.game);
  for (const level of [1, 2] as const)
    expect(
      chooseMove(view, { ...fixed, level, deadline: 0 }, () => {
        throw new Error("Phong cấp không cần lấy mẫu quân úp.");
      }),
    ).toEqual({ type: "promote", choice: "Q" });
});

test("B01 · danh tính khác nhau dưới cùng view vẫn cho cùng quyết định", () => {
  const a = createGame(seededRandomInt(1));
  const b = createGame(seededRandomInt(2));
  expect(a.board).not.toEqual(b.board);
  const va = gameView(startGame(a));
  const vb = gameView(startGame(b));
  expect(va).toEqual(vb);
  for (const level of [1, 2] as const)
    expect(chooseMove(va, { ...fixed, level }, seededRandomInt(3))).toEqual(
      chooseMove(vb, { ...fixed, level }, seededRandomInt(3)),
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
  for (const level of [1, 2] as const) {
    const chosen = chooseMove(view, { ...fixed, level }, seededRandomInt(3));
    expect(chosen).toEqual({
      type: "move",
      move: { from: parseSquare("c7"), to: parseSquare("b7") },
    });
    const fallback = chooseMove(
      view,
      { ...fixed, level, deadline: 0 },
      seededRandomInt(3),
    );
    expect(view.moves).toContainEqual(
      fallback?.type === "move" ? fallback.move : null,
    );
  }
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

test("Bậc 2 chấm quân úp theo giá trị kỳ vọng thay vì cộng cả giá Xe", () => {
  const position = positionFixture({
    a1: { color: "w", role: "K", actual: "K", revealed: true },
    h8: { color: "b", role: "K", actual: "K", revealed: true },
    d4: { color: "w", role: "R", actual: "R", revealed: true },
    d6: { color: "b", role: "R", actual: "Q", revealed: false },
    f4: { color: "b", role: "B", actual: "B", revealed: true },
  });
  const view = gameView(startGame(position));
  expect(view.moves).toContainEqual({
    from: parseSquare("d4"),
    to: parseSquare("d6"),
  });
  expect(
    chooseMove(view, { ...fixed, level: 2, deadline: 0 }, seededRandomInt(3)),
  ).toEqual({
    type: "move",
    move: { from: parseSquare("d4"), to: parseSquare("f4") },
  });
});

test("Độ sâu 4 xét thêm nước đáp và giữ kết quả độ sâu 2 khi hết ngân sách", () => {
  const view = gameView(
    startGame(
      positionFixture({
        g8: { role: "K", actual: "K", color: "w", revealed: true },
        b2: { role: "K", actual: "K", color: "b", revealed: true },
        e2: { role: "Q", actual: "Q", color: "w", revealed: true },
        h5: { role: "R", actual: "R", color: "b", revealed: true },
        f2: { role: "N", actual: "N", color: "w", revealed: true },
        d2: { role: "P", actual: "P", color: "b", revealed: true },
      }),
    ),
  );
  const move = (from: string, to: string) => ({
    type: "move",
    move: { from: parseSquare(from), to: parseSquare(to) },
  });
  const select = (depth: 2 | 3 | 4, maxSteps?: number) =>
    chooseMove(
      view,
      { ...fixed, level: 2, depth, maxSteps },
      seededRandomInt(1),
    );
  expect(select(2)).toEqual(move("e2", "d2"));
  expect(select(3)).toEqual(move("f2", "d3"));
  expect(select(4)).toEqual(move("f2", "d1"));
  expect(select(4, 200)).toEqual(select(2));
  const ordered = {
    ...fixed,
    level: 2,
    depth: 4,
    search: "iterative",
  } as const;
  const baseline = chooseMove(view, ordered, seededRandomInt(1));
  for (const technique of ["tt", "pvs"] as const) {
    expect(
      chooseMove(view, { ...ordered, technique }, seededRandomInt(1)),
    ).toEqual(baseline);
  }
});

test("Bậc 2 giữ Xe khi đổi ngang nhưng vẫn bắt Xe không có quân bảo vệ", () => {
  const pieces = {
    f6: { role: "K", actual: "K", color: "w", revealed: true },
    h4: { role: "R", actual: "R", color: "w", revealed: true },
    a4: { role: "R", actual: "R", color: "b", revealed: true },
    b7: { role: "B", actual: "B", color: "w", revealed: true },
    a2: { role: "B", actual: "B", color: "b", revealed: true },
    h3: { role: "P", actual: "P", color: "w", revealed: true },
    f5: { role: "P", actual: "P", color: "b", revealed: true },
  } as const;
  const king = { role: "K", actual: "K", color: "b", revealed: true } as const;
  const choose = (kingSquare: string) => {
    const view = gameView(
      startGame(positionFixture({ ...pieces, [kingSquare]: king })),
    );
    return chooseMove(view, { ...fixed, level: 2 }, seededRandomInt(1));
  };
  expect(choose("a5")).toEqual({
    type: "move",
    move: { from: parseSquare("h4"), to: parseSquare("h5") },
  });
  expect(choose("d7")).toEqual({
    type: "move",
    move: { from: parseSquare("h4"), to: parseSquare("a4") },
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

test("Expectiminimax xử lý quân úp theo phân bố và trả nước hợp lệ khi hết ngân sách", () => {
  const view = gameView(startGame(createGame(seededRandomInt(7))));
  const limits = {
    ...fixed,
    level: 2,
    depth: 3,
    search: "expectiminimax",
    maxSteps: 100,
  } as const;
  const chosen = chooseMove(view, limits, seededRandomInt(1));
  expect(chosen?.type).toBe("move");
  expect(view.moves).toContainEqual(chosen?.type === "move" && chosen.move);
  expect(chooseMove(view, limits, seededRandomInt(2))).toEqual(chosen);
  const fallback = chooseMove(
    view,
    { ...limits, maxSteps: 0 },
    seededRandomInt(3),
  );
  expect(view.moves).toContainEqual(fallback?.type === "move" && fallback.move);
});

test("Adaptive Scout dùng xác suất ở khai cuộc và báo fallback khi hết ngân sách", () => {
  const view = gameView(startGame(createGame(seededRandomInt(11))));
  const runs: SearchStats[] = [];
  const limits = {
    ...fixed,
    level: 2,
    search: "adaptive",
    onSearch: (stats: SearchStats) => runs.push(stats),
  } as const;
  chooseMove(view, { ...limits, maxSteps: 600 }, seededRandomInt(1));
  chooseMove(view, { ...limits, maxSteps: 0 }, seededRandomInt(1));
  expect(runs[0]).toMatchObject({ completedDepth: 1 });
  expect(runs[0].chanceNodes).toBeGreaterThan(0);
  expect(runs[1]).toMatchObject({ completedDepth: 0, decisionNodes: 0 });
});

test("Điểm vai trò quân úp ưu tiên bắt Xe úp hơn Tốt úp cùng màu", () => {
  const view = gameView(
    startGame(
      positionFixture({
        a1: { color: "w", role: "K", actual: "K", revealed: true },
        h8: { color: "b", role: "K", actual: "K", revealed: true },
        d4: { color: "w", role: "R", actual: "R", revealed: true },
        d6: { color: "b", role: "R", actual: "P", revealed: false },
        f4: { color: "b", role: "P", actual: "Q", revealed: false },
      }),
    ),
  );
  expect(
    chooseMove(
      view,
      { ...fixed, level: 2, deadline: 0, hiddenRoleWeight: 0.1 },
      seededRandomInt(3),
    ),
  ).toEqual({
    type: "move",
    move: { from: parseSquare("d4"), to: parseSquare("d6") },
  });
});

test.each([
  [100, 200],
  [1850, 1800],
  [1900, 2000],
  [2200, 2000],
])("Elo %i dùng bậc bot %i", (rating, expected) =>
  expect(nearestBotTier(rating).rating).toBe(expected),
);
