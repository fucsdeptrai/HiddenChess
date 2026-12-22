import { useEffect, useRef, useState } from "react";
import { projectBoard } from "@hidden-chess/engine";
import type { Kind, Position } from "@hidden-chess/engine";
import { cryptoRandomInt } from "@hidden-chess/engine/crypto-random";
import type { Game, PlayedMove } from "@hidden-chess/engine/game";
import { Board } from "./Board";
import { RecordNav } from "./GamePanel";
import { MoveHistory } from "./MoveHistory";
import { analysisFrames } from "./analysisGame";
import { tr } from "./language";
import { api } from "./remote";
import type { Profile } from "./Account";

type GameRecord = {
  id: string;
  rules_version: Position["rulesVersion"];
  public_replay: string | null;
};

type Replay = {
  history: PlayedMove<Kind | null>[];
  frames: Game[];
};

export type GameReviewTarget = {
  id: string;
  side: "w" | "b";
  opponent_name: string;
};

export function GameReview({
  game,
  profile,
  onClose,
}: {
  game: GameReviewTarget;
  profile: Profile;
  onClose: () => void;
}) {
  const [replay, setReplay] = useState<Replay | null>(null);
  const [ply, setPly] = useState(0);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  useEffect(() => {
    let active = true;
    void api<GameRecord>(`/api/games/${game.id}`)
      .then((record) => {
        if (!active) return;
        if (!record.public_replay) {
          setError(
            tr(
              "Ván này chưa có dữ liệu xem lại.",
              "This game has no replay data yet.",
            ),
          );
          return;
        }
        let history: unknown;
        try {
          history = (JSON.parse(record.public_replay) as { history?: unknown })
            .history;
        } catch {
          setError(
            tr("Không đọc được dữ liệu ván.", "Could not read the replay."),
          );
          return;
        }
        if (!Array.isArray(history)) {
          setError(
            tr("Không đọc được dữ liệu ván.", "Could not read the replay."),
          );
          return;
        }
        const played = history as PlayedMove<Kind | null>[];
        const rulesVersion = ["up-1", "up-2", "up-3"].includes(
          record.rules_version,
        )
          ? record.rules_version
          : "up-3";
        try {
          const frames = analysisFrames(
            played,
            rulesVersion,
            cryptoRandomInt(crypto),
          );
          if (!active) return;
          setReplay({ history: played, frames });
          setPly(frames.length - 1);
        } catch {
          setError(
            tr(
              "Không dựng được thế cờ xem lại.",
              "Could not rebuild the replay.",
            ),
          );
        }
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : tr("Không tải được ván này.", "Could not load this game."),
          );
      });
    return () => {
      active = false;
    };
  }, [game.id]);

  const current = replay
    ? replay.frames[Math.min(ply, replay.frames.length - 1)]!
    : null;
  return (
    <dialog
      className="game-review"
      aria-labelledby="game-review-title"
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="game-review-card">
        <header className="game-review-head">
          <div>
            <h2 id="game-review-title" ref={heading} tabIndex={-1}>
              {tr("Xem lại ván", "Review game")}
            </h2>
            <p>{game.opponent_name}</p>
          </div>
          <button type="button" onClick={onClose}>
            {tr("Đóng", "Close")}
          </button>
        </header>
        {error ? (
          <p role="alert">{error}</p>
        ) : !replay || !current ? (
          <p role="status">{tr("Đang tải ván…", "Loading game…")}</p>
        ) : (
          <div className="game-review-body">
            <div className="game-review-board">
              <Board
                gameId={`review-${game.id}`}
                live={false}
                ply={current.history.length}
                board={projectBoard(current.board)}
                orientation={game.side}
                skin={profile.skin_id}
                moves={[]}
                play={() => undefined}
                last={current.pendingPromotion ?? current.history.at(-1)}
                checked={current.check ? current.sideToMove : undefined}
              />
            </div>
            <div className="game-review-side">
              <RecordNav
                current={ply}
                total={replay.history.length}
                disabled={false}
                goTo={setPly}
              />
              <MoveHistory
                history={replay.history}
                current={ply}
                replay={(index) => setPly(index + 1)}
              />
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
