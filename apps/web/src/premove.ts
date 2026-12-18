import type { Move } from "@hidden-chess/engine";

export type PremoveOutcome = {
  /** Nước đi trước cần gửi ngay, nếu đã tới lượt và còn hợp lệ. */
  move: Move | null;
  /** Nước đi trước bị bỏ vì không còn hợp lệ. */
  stale: boolean;
};

/**
 * Quyết định số phận của nước đi trước khi có lượt mới.
 * Chưa tới lượt thì giữ nguyên; tới lượt mà nước đi không còn trong danh sách
 * hợp lệ thì bỏ. Không bao giờ tự đổi nước đi trước thành nước khác.
 */
export function settlePremove(
  premove: Move | null,
  legalMoves: readonly Move[],
  yourTurn: boolean,
): PremoveOutcome {
  if (!premove || !yourTurn) return { move: null, stale: false };
  const playable = legalMoves.some(
    ({ from, to }) => from === premove.from && to === premove.to,
  );
  return playable
    ? { move: premove, stale: false }
    : { move: null, stale: true };
}
