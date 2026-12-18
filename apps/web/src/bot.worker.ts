import { cryptoRandomInt } from "@hidden-chess/engine/crypto-random";
import { chooseMove } from "@hidden-chess/bot";
import type { View } from "./local";

self.onmessage = ({ data }: MessageEvent<{ view: View; budget: number }>) => {
  const { view, budget } = data;
  const command = chooseMove(
    view,
    {
      samples: 12,
      deadline: performance.now() + budget,
      now: () => performance.now(),
    },
    cryptoRandomInt(crypto),
  );
  self.postMessage({ gameId: view.gameId, revision: view.revision, command });
};
