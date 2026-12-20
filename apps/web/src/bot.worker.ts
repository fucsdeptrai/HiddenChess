import { cryptoRandomInt } from "@hidden-chess/engine/crypto-random";
import { botPlaytestTiers, chooseMove } from "@hidden-chess/bot";
import type { View } from "./local";

self.onmessage = ({
  data,
}: MessageEvent<{
  view: View;
  budget: number;
  depth: 2 | 3 | 4;
  deepScoutQ: boolean;
  botRating?: number;
}>) => {
  const { view, budget, depth, deepScoutQ, botRating } = data;
  const tier = deepScoutQ
    ? botPlaytestTiers.find((item) => item.rating === botRating)
    : undefined;
  const command = chooseMove(
    view,
    {
      level: 2,
      depth: tier && tier.depth < depth ? tier.depth : depth,
      search: deepScoutQ ? "iterative" : undefined,
      technique: deepScoutQ ? "quiescence" : undefined,
      hiddenRoleWeight: deepScoutQ ? 0.1 : undefined,
      samples: tier?.samples ?? 12,
      maxSteps: tier?.maxSteps,
      deadline: performance.now() + budget,
      now: () => performance.now(),
    },
    cryptoRandomInt(crypto),
  );
  self.postMessage({ gameId: view.gameId, revision: view.revision, command });
};
