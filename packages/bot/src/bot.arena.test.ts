import { createGame } from "@hidden-chess/engine";
import {
  applyMove,
  gameView,
  promote,
  startGame,
} from "@hidden-chess/engine/game";
import { expect, test } from "vitest";
import { seededRandomInt } from "../../engine/src/fixtures";
import { chooseMove, type BotLimits } from "./index";

const entrants: {
  name: string;
  level: 2;
  depth: 2 | 3 | 4;
  technique?: BotLimits["technique"];
  hiddenRoleWeight?: number;
  variant?: BotLimits["variant"];
  search?: BotLimits["search"];
}[] = [
  { name: "Scout", level: 2, depth: 2, variant: undefined },
  { name: "Keeper", level: 2, depth: 2, variant: "keeper" },
  { name: "Explorer", level: 2, depth: 2, variant: "explorer" },
  { name: "Sentinel", level: 2, depth: 2, variant: "sentinel" },
  { name: "Wide Scout", level: 2, depth: 2, variant: "wide" },
  { name: "Ordered Scout", level: 2, depth: 2, search: "ordered" },
  { name: "Deep Scout", level: 2, depth: 4, search: "iterative" },
  { name: "Oracle", level: 2, depth: 2, search: "expectiminimax" },
  { name: "Deep Oracle", level: 2, depth: 3, search: "expectiminimax" },
  {
    name: "Deep Scout TT",
    level: 2,
    depth: 4,
    search: "iterative",
    technique: "tt",
  },
  {
    name: "Deep Scout Q",
    level: 2,
    depth: 4,
    search: "iterative",
    technique: "quiescence",
  },
  {
    name: "Deep Scout Q + vai trò úp",
    level: 2,
    depth: 4,
    search: "iterative",
    technique: "quiescence",
    hiddenRoleWeight: 0.1,
  },
  {
    name: "Deep Scout PVS",
    level: 2,
    depth: 4,
    search: "iterative",
    technique: "pvs",
  },
  { name: "Adaptive Scout", level: 2, depth: 4, search: "adaptive" },
  { name: "Hybrid Scout", level: 2, depth: 2, search: "hybrid" },
];

test.skipIf(!process.env.HC_BOT_ARENA)(
  "Arena · vòng tròn đổi màu",
  () => {
    const seeds = Number(process.env.HC_BOT_ARENA);
    const firstSeed = Number(process.env.HC_BOT_FIRST_SEED ?? 0);
    const maxSteps = Number(process.env.HC_BOT_STEPS ?? 600);
    const moveMs = Number(process.env.HC_BOT_MOVE_MS ?? 0);
    expect(Number.isFinite(moveMs) && moveMs >= 0).toBe(true);
    const maxPly = 200;
    const samples = 2;
    expect(Number.isSafeInteger(seeds) && seeds > 0).toBe(true);
    expect(Number.isSafeInteger(firstSeed) && firstSeed >= 0).toBe(true);
    expect(Number.isSafeInteger(maxSteps) && maxSteps > 0).toBe(true);

    const names = process.env.HC_BOT_ENTRANTS?.split(",");
    const selected = names
      ? entrants.filter((bot) => names.includes(bot.name))
      : entrants.filter((bot) => !bot.search);
    expect(selected.length).toBeGreaterThanOrEqual(2);
    if (names) expect(selected).toHaveLength(names.length);
    const standings = selected.map((bot) => ({
      ...bot,
      wins: 0,
      draws: 0,
      losses: 0,
      capped: 0,
      times: [] as number[],
      depths: [0, 0, 0, 0, 0],
      decisionNodes: 0,
      chanceNodes: 0,
      alphaBetaCutoffs: 0,
      alphaBetaNodes: 0,
      ttHits: 0,
      ttProbes: 0,
    }));
    const pairings = [];
    for (const [index, first] of standings.entries()) {
      for (const second of standings.slice(index + 1)) {
        const pairing = {
          first: first.name,
          second: second.name,
          firstWins: 0,
          secondWins: 0,
          draws: 0,
          capped: 0,
          reasons: {} as Record<string, number>,
        };
        for (let seed = firstSeed; seed < firstSeed + seeds; seed++) {
          const position = createGame(seededRandomInt(seed));
          for (const [w, b] of [
            [first, second],
            [second, first],
          ] as const) {
            const seats = { w, b };
            let game = startGame(position);
            const random = {
              w: seededRandomInt(2 * seed + 1),
              b: seededRandomInt(2 * seed + 2),
            };
            while (!game.result && game.history.length < maxPly) {
              const side = game.sideToMove;
              const {
                name,
                level,
                depth,
                variant,
                search,
                technique,
                hiddenRoleWeight,
                times,
              } = seats[side];
              const view = gameView(game);
              const start = performance.now();
              const command = chooseMove(
                view,
                {
                  level,
                  depth,
                  variant,
                  search,
                  technique,
                  hiddenRoleWeight,
                  samples,
                  maxSteps: moveMs ? undefined : maxSteps,
                  deadline: moveMs ? start + moveMs : 1,
                  now: moveMs ? () => performance.now() : () => 0,
                  onSearch(stats) {
                    const bot = seats[side];
                    bot.depths[stats.completedDepth]++;
                    bot.decisionNodes += stats.decisionNodes;
                    bot.chanceNodes += stats.chanceNodes;
                    bot.alphaBetaCutoffs += stats.alphaBetaCutoffs;
                    bot.alphaBetaNodes += stats.alphaBetaNodes;
                    bot.ttHits += stats.ttHits;
                    bot.ttProbes += stats.ttProbes;
                  },
                },
                random[side],
              );
              times.push(performance.now() - start);
              const context = `Seed ${seed}, bot ${name}, màu ${side}`;
              if (!command) throw new Error(`${context}: thiếu lệnh`);
              const next =
                command.type === "move"
                  ? applyMove(game, command.move)
                  : promote(game, command.choice);
              if (!next.ok) throw new Error(`${context}: ${next.error}`);
              game = next.game;
            }

            const reason = game.result?.reason ?? "capped";
            pairing.reasons[reason] = (pairing.reasons[reason] ?? 0) + 1;
            if (!game.result) {
              pairing.capped++;
              first.capped++;
              second.capped++;
            } else if (!game.result.winner) {
              pairing.draws++;
              first.draws++;
              second.draws++;
            } else {
              const winner = seats[game.result.winner];
              const loser = winner === first ? second : first;
              winner.wins++;
              loser.losses++;
              if (winner === first) pairing.firstWins++;
              else pairing.secondWins++;
            }
          }
        }
        expect(
          pairing.firstWins +
            pairing.secondWins +
            pairing.draws +
            pairing.capped,
        ).toBe(seeds * 2);
        pairings.push(pairing);
      }
    }

    const ranking = standings
      .map(({ times, ...bot }) => {
        times.sort((a, b) => a - b);
        return {
          ...bot,
          points: bot.wins + (bot.draws + bot.capped) / 2,
          ttHitRate: bot.ttProbes ? bot.ttHits / bot.ttProbes : null,
          cutoffRate: bot.alphaBetaNodes
            ? bot.alphaBetaCutoffs / bot.alphaBetaNodes
            : null,
          fallbackRate:
            bot.depths[0] / bot.depths.reduce((sum, count) => sum + count, 0),
          nodesPerSecond: Math.round(
            (1000 * (bot.decisionNodes + bot.chanceNodes)) /
              times.reduce((sum, ms) => sum + ms, 0),
          ),
          p95Ms: Number(times[Math.floor(times.length * 0.95)].toFixed(2)),
        };
      })
      .sort((a, b) => b.points - a.points);
    process.stdout.write(
      JSON.stringify({
        seeds,
        firstSeed,
        maxSteps: moveMs ? undefined : maxSteps,
        moveMs: moveMs || undefined,
        maxPly,
        samples,
        ranking,
        pairings,
      }) + "\n",
    );
  },
  1200000,
);
