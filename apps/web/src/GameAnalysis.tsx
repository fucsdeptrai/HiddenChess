import { useEffect, useRef, useState } from "react";
import type { Color, Move, Position, Promotion } from "@hidden-chess/engine";
import { legalMoves, projectBoard } from "@hidden-chess/engine";
import { cryptoRandomInt } from "@hidden-chess/engine/crypto-random";
import { applyMove, promote } from "@hidden-chess/engine/game";
import type { Game } from "@hidden-chess/engine/game";
import { Board, colorName } from "./Board";
import { RecordNav } from "./GamePanel";
import type { GameAudio } from "./GamePanel";
import { MoveHistory } from "./MoveHistory";
import { analysisFrames } from "./analysisGame";
import { tr } from "./language";
import type { View } from "./local";

type Review = {
  gameId: string;
  frames: readonly Game[];
  ply: number;
  variation: Game | null;
};

function advance(state: Review, game: Game): Review {
  const recorded = state.frames[state.ply + 1]?.history.at(-1);
  const played = game.history[state.ply];
  if (
    !game.pendingPromotion &&
    game.history.length === state.ply + 1 &&
    recorded &&
    played.from === recorded.from &&
    played.to === recorded.to &&
    played.promotion === recorded.promotion
  ) {
    return { ...state, ply: state.ply + 1, variation: null };
  }
  return { ...state, variation: game };
}

export function useGameAnalysis(view: View | null | undefined) {
  const [review, setReview] = useState<Review | null>(null);
  const active = view?.result && review?.gameId === view.gameId ? review : null;

  return {
    active,
    open(ply: number, initial?: Position) {
      if (!view?.result || view.result.reason === "opening-timeout") return;
      const frames = analysisFrames(
        view.history,
        view.rulesVersion,
        cryptoRandomInt(crypto),
        initial,
      );
      setReview({
        gameId: view.gameId,
        frames,
        ply,
        variation: null,
      });
    },
    close() {
      setReview(null);
    },
    goTo(ply: number) {
      setReview((state) => state && { ...state, ply, variation: null });
    },
    play(move: Move) {
      setReview((state) => {
        if (!state) return state;
        const game = state.variation ?? state.frames[state.ply];
        // Analysis can continue from automatic draws whenever moves remain.
        const next = applyMove({ ...game, result: null }, move);
        return next.ok ? advance(state, next.game) : state;
      });
    },
    choose(choice: Promotion) {
      setReview((state) => {
        if (!state?.variation) return state;
        const next = promote(state.variation, choice);
        return next.ok ? advance(state, next.game) : state;
      });
    },
  };
}

type Analysis = ReturnType<typeof useGameAnalysis> & { active: Review };

export function AnalysisBoard({
  analysis,
  orientation,
  skin,
}: {
  analysis: Analysis;
  orientation: Color;
  skin?: string;
}) {
  const { active, play, choose } = analysis;
  const game = active.variation ?? active.frames[active.ply];
  const pending = game.pendingPromotion;
  return (
    <Board
      gameId={active.gameId}
      live={false}
      ply={game.history.length}
      board={projectBoard(game.board)}
      orientation={orientation}
      skin={skin}
      moves={pending ? [] : legalMoves(game, game.sideToMove)}
      play={play}
      promotion={
        pending ? { to: pending.to, color: game.sideToMove, choose } : undefined
      }
      last={pending ?? game.history.at(-1)}
      checked={game.check ? game.sideToMove : undefined}
    />
  );
}

export function AnalysisPanel({
  analysis,
  history,
  sound,
  flip,
}: {
  analysis: Analysis;
  history: View["history"];
  sound: GameAudio;
  flip: () => void;
}) {
  const { active, goTo, close } = analysis;
  const { ply, variation } = active;
  const game = variation ?? active.frames[ply];
  const notice = game.pendingPromotion
    ? tr(
        `${colorName(game.sideToMove)} chọn phong cấp`,
        `${colorName(game.sideToMove)} to promote`,
      )
    : game.result?.reason === "mate"
      ? tr("Chiếu hết", "Checkmate")
      : game.result?.reason === "stalemate"
        ? tr("Hết nước hợp lệ", "Stalemate")
        : null;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);

  return (
    <section className="panel analysis-panel" aria-labelledby="analysis-title">
      <header>
        <h2 id="analysis-title" ref={title} tabIndex={-1}>
          {tr("Xem lại", "Review")}
        </h2>
        <button type="button" onClick={close}>
          {tr("Đóng", "Close")}
        </button>
      </header>
      <RecordNav
        current={ply}
        total={history.length}
        disabled={!!variation}
        goTo={goTo}
        flip={flip}
        sound={sound}
      />
      <MoveHistory
        history={history}
        current={variation ? undefined : ply}
        replay={(index) => goTo(index + 1)}
        finished
      />
      {(notice || variation) && (
        <footer>
          {notice && <p role="status">{notice}</p>}
          {variation && (
            <button type="button" onClick={() => goTo(ply)}>
              {tr("Bỏ nước thử, về thế trong ván", "Discard trial moves")}
            </button>
          )}
        </footer>
      )}
    </section>
  );
}
