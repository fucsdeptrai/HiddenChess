import { expect, test } from "vitest";
import { settlePremove } from "./premove";

const queued = { from: 12, to: 28 };
const other = { from: 11, to: 27 };

test("P03 · Chưa tới lượt thì giữ nước đi trước", () => {
  expect(settlePremove(queued, [], false)).toEqual({
    move: null,
    stale: false,
  });
});

test("P04 · Tới lượt và còn hợp lệ thì gửi đúng nước đã xếp", () => {
  expect(settlePremove(queued, [other, queued], true)).toEqual({
    move: queued,
    stale: false,
  });
});

test("P05 · Tới lượt nhưng nước đã xếp không còn hợp lệ thì bỏ", () => {
  expect(settlePremove(queued, [other], true)).toEqual({
    move: null,
    stale: true,
  });
  expect(settlePremove(queued, [], true)).toEqual({ move: null, stale: true });
});

test("P06 · Không có nước đi trước thì không làm gì", () => {
  expect(settlePremove(null, [queued], true)).toEqual({
    move: null,
    stale: false,
  });
});
