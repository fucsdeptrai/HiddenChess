import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const home = (page: Page) =>
  page.frameLocator('iframe[title="Sảnh MaskChess"]');
const game = (page: Page) => page.frameLocator('iframe[title="Ván cờ"]');

test("Mũi tên xin đi lại căn giữa trên nhãn tiếng Anh", async ({
  page,
  hasTouch,
}, info) => {
  if (!hasTouch) await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() =>
    localStorage.setItem("maskchess-language", "en"),
  );
  await page.goto("/game");
  await page.getByRole("button", { name: "Start game" }).click();
  const actions = page
    .frameLocator('iframe[title="Chess game"]')
    .locator(".move-actions");
  const undo = actions.getByRole("button", { name: "Request takeback" });
  await expect(undo).toBeVisible();
  const geometry = await undo.evaluate((button) => {
    const icon = button.querySelector("svg")!.getBoundingClientRect();
    const range = button.ownerDocument.createRange();
    range.selectNode(button.lastChild!);
    const label = range.getBoundingClientRect();
    const center = (rect: DOMRect) => rect.left + rect.width / 2;
    return {
      iconWidth: icon.width,
      alignment: center(icon) - center(label),
      gap: label.top - icon.bottom,
    };
  });
  expect(geometry.iconWidth).toBe(20);
  expect(geometry.alignment).toBeCloseTo(0, 0);
  expect(geometry.gap).toBeGreaterThanOrEqual(0);
  await actions.screenshot({ path: info.outputPath("move-actions.png") });
});

test("Điện thoại chạm sát mép nút tua và nước đi trong lịch sử", async ({
  page,
  hasTouch,
}, info) => {
  test.skip(!hasTouch, "Bố cục cảm ứng");
  await page.setViewportSize({ width: 375, height: 667 });
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/game", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Vào bàn" }).click();
  const ui = game(page);
  await expect(ui.locator('[data-color="w"] .clock.active')).toBeVisible();
  await ui.getByRole("button", { name: /^b1,/ }).press("Enter");
  await ui.getByRole("button", { name: /^c3,.*đích hợp lệ/ }).press("Enter");
  const previous = ui.getByRole("button", { name: "Nước trước" });
  const next = ui.getByRole("button", { name: "Nước sau" });
  const entry = ui.locator("button.move-entry");
  await expect(previous).toBeEnabled();
  const historyStyle = await ui
    .locator(".move-record .history")
    .evaluate((list) => {
      const style = list.ownerDocument.defaultView!.getComputedStyle(list);
      return { userSelect: style.userSelect, overflowX: style.overflowX };
    });
  expect(historyStyle).toEqual({ userSelect: "none", overflowX: "auto" });
  await ui.locator(".record-strip").screenshot({
    path: info.outputPath("mobile-move-history.png"),
  });
  for (const [button, minimum] of [
    [previous, 52],
    [next, 52],
    [previous, 52],
    [entry, 56],
  ] as const) {
    await expect(button).toBeEnabled();
    const { x, y, width, height } = (await button.boundingBox())!;
    expect(width).toBeGreaterThanOrEqual(minimum);
    expect(height).toBe(44);
    expect(y + height).toBeLessThanOrEqual(667);
    await page.touchscreen.tap(x + width - 5, y + height - 5);
  }
  await expect(entry).toHaveAttribute("aria-current", "step");
  expect((await ui.locator(".board").boundingBox())!.width).toBe(375);
});

for (const [width, height] of [
  [375, 667],
  [390, 844],
  [1440, 900],
]) {
  test(`Màn ván đấu vừa viewport ${width}×${height}`, async ({
    page,
    browser,
    baseURL,
  }, info) => {
    const wide = width >= 1024;
    test.skip(
      wide ? info.project.name !== "chromium" : info.project.name !== "mobile",
    );
    await page.setViewportSize({ width, height });
    const other = await browser.newPage({ viewport: { width, height } });
    try {
      for (const [player, id] of [
        [page, "linh"],
        [other, "minh"],
      ] as const) {
        expect(
          (
            await player.request.post("/api/auth/test", {
              headers: { origin: new URL(baseURL!).origin },
              data: { id },
            })
          ).ok(),
        ).toBe(true);
      }
      await Promise.all([page.goto("/"), other.goto("/")]);
      await expect(
        home(other).getByRole("button", { name: "Ghép trận nhanh" }),
      ).toBeVisible();
      const queue = page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/quick-match") && response.ok(),
      );
      await home(page).getByRole("button", { name: "Ghép trận nhanh" }).click();
      const { lobby } = await (await queue).json();
      await home(other)
        .getByRole("button", { name: "Ghép trận nhanh" })
        .click();
      await expect(game(page).locator(".board")).toBeVisible();
      await expect(game(other).locator(".board")).toBeVisible();
      expect(
        (await page.request.post(`/__fixture/rooms/${lobby.id}/captures`)).ok(),
      ).toBe(true);
      await Promise.all([page.reload(), other.reload()]);

      const ui = game(page);
      const board = ui.locator(".board");
      await expect(board).toBeVisible();
      const whitePage =
        (await ui
          .locator("#game-player .player")
          .getAttribute("data-color")) === "w"
          ? page
          : other;
      const blackPage = whitePage === page ? other : page;
      const white = game(whitePage);
      const black = game(blackPage);
      const fit = async () => {
        expect(
          await board.evaluate((node) => {
            const { documentElement: html } = node.ownerDocument;
            return [html.scrollWidth, html.scrollHeight];
          }),
        ).toEqual([width, height]);
      };
      const tapSquare = (side: typeof white, square: string) =>
        side.getByRole("button", { name: new RegExp(`^${square},`) }).click();
      await expect(ui.getByRole("heading", { level: 1 })).toHaveText(
        "Ghép nhanh · 5+0",
      );
      await expect(ui.getByText("Lượt Trắng", { exact: true })).toHaveCount(0);
      await expect(
        ui.getByRole("button", { name: "Về sảnh", exact: true }),
      ).toHaveCount(0);
      await expect(
        ui.getByRole("button", { name: "Tặng đối thủ 15 giây" }),
      ).toHaveText("+15s");
      expect((await ui.locator(".game-header").boundingBox())!.height).toBe(48);
      expect((await ui.locator(".move-actions").boundingBox())!.height).toBe(
        56,
      );
      const initial = (await board.boundingBox())!;
      expect(initial.width).toBeCloseTo(initial.height, 0);
      const seatBoxes = async (side: typeof white) => ({
        board: await side.locator(".board").boundingBox(),
        white: await side.locator('.player[data-color="w"]').boundingBox(),
        black: await side.locator('.player[data-color="b"]').boundingBox(),
      });
      const expectOpening = async (side: typeof white, color: "w" | "b") => {
        const player = side.locator(`.player[data-color="${color}"]`);
        const opening = player.locator(".player-detail .opening-clock");
        await expect(opening).toHaveText(/^Nước đầu: \d+s$/);
        await expect(
          player.locator(".player-timer .opening-clock"),
        ).toHaveCount(0);
        await expect(player.locator(".clock")).toHaveText(/^\d+:\d{2}$/);
        const metrics = await opening.evaluate((node) => {
          const detail = node.closest(".player-detail")!;
          const range = node.ownerDocument.createRange();
          range.selectNodeContents(node);
          const rect = node.getBoundingClientRect();
          const detailRect = detail.getBoundingClientRect();
          return {
            whiteSpace: getComputedStyle(node).whiteSpace,
            lines: range.getClientRects().length,
            rightGap: detailRect.right - rect.right,
            inside:
              rect.top >= detailRect.top - 0.5 &&
              rect.bottom <= detailRect.bottom + 0.5,
            detailHeight: detailRect.height,
          };
        });
        expect(metrics.whiteSpace).toBe("nowrap");
        expect(metrics.lines).toBe(1);
        expect(metrics.rightGap).toBeCloseTo(12, 0);
        expect(metrics.inside).toBe(true);
        expect(metrics.detailHeight).toBe(wide ? 32 : 22);
      };
      const openingBoxes = {
        white: await seatBoxes(white),
        black: await seatBoxes(black),
      };
      await expectOpening(white, "w");
      await expectOpening(black, "w");
      await expect(white.locator(".opening-clock")).toHaveCount(1);
      await expect(black.locator(".opening-clock")).toHaveCount(1);
      if (wide) {
        const side = (await ui.locator(".game-side").boundingBox())!;
        expect(side.width).toBe(360);
        expect(side.height).toBeCloseTo(initial.height, 0);
        expect(side.y).toBeCloseTo(initial.y, 0);
        expect(side.x).toBeGreaterThan(initial.x + initial.width);
      } else {
        expect(initial.width).toBe(width);
        expect(
          (await ui.locator("#game-opponent").boundingBox())!.y,
        ).toBeLessThan(initial.y);
        expect(
          (await ui.locator("#game-player").boundingBox())!.y,
        ).toBeGreaterThan(initial.y);
        expect(
          (await ui.locator(".record-strip").boundingBox())!.y,
        ).toBeLessThan((await ui.locator(".move-actions").boundingBox())!.y);
      }
      await fit();
      await tapSquare(white, "b1");
      await expect(white.locator("#game-player .player-note")).toHaveText(
        "Đang đi như Mã",
      );
      await expectOpening(white, "w");
      await expectOpening(black, "w");
      await expect(
        white.locator(".board").getByText("Đang đi như Mã"),
      ).toHaveCount(0);
      await tapSquare(white, "c3");
      await expect(
        white.locator('.player[data-color="w"] .opening-clock'),
      ).toHaveCount(0);
      await expect(
        white.locator('.player[data-color="b"] .opening-clock'),
      ).toHaveCount(1);
      await expect(
        white.locator('[data-color="b"] .clock.active'),
      ).toBeVisible();
      await expectOpening(white, "b");
      await expectOpening(black, "b");
      expect(await seatBoxes(white)).toEqual(openingBoxes.white);
      expect(await seatBoxes(black)).toEqual(openingBoxes.black);
      for (const [side, from, to] of [
        [black, "a7", "a6"],
        [white, "c3", "c7"],
        [black, "a6", "a5"],
        [white, "c7", "d7"],
      ] as const) {
        await tapSquare(side, from);
        await expect(
          side.getByRole("button", {
            name: new RegExp(`^${to},.*đích hợp lệ`),
          }),
        ).toBeVisible();
        await tapSquare(side, to);
      }
      await expect(ui.locator(".move-entry")).toHaveCount(5);
      await expect(ui.getByRole("group", { name: "Quân đã ăn" })).toBeVisible();
      for (const seat of await ui.locator(".hc-seat").all()) {
        const player = seat.locator(".player");
        const playerBox = (await player.boundingBox())!;
        const detail = seat.locator(".player-detail");
        await expect(detail).toHaveCount(1);
        const detailBox = (await detail.boundingBox())!;
        const clockBox = (await seat.locator(".clock").boundingBox())!;
        expect(detailBox.x).toBeCloseTo(playerBox.x, 0);
        expect(detailBox.width).toBeCloseTo(playerBox.width, 0);
        expect(detailBox.height).toBe(wide ? 32 : 22);
        expect(detailBox.y).toBeGreaterThanOrEqual(
          clockBox.y + clockBox.height - 1,
        );
        expect(detailBox.x + detailBox.width).toBeGreaterThanOrEqual(
          clockBox.x + clockBox.width,
        );
      }
      const captured = ui.locator(".hc-seat .captured-pieces").first();
      const seat = captured.locator(
        "xpath=ancestor::*[contains(@class,'hc-seat')]",
      );
      const seatName = seat.locator(".player-name");
      const capturedBox = (await captured.boundingBox())!;
      const seatBox = (await seat.boundingBox())!;
      expect(capturedBox.x).toBeGreaterThanOrEqual(seatBox.x);
      expect(capturedBox.x + capturedBox.width).toBeLessThanOrEqual(
        seatBox.x + seatBox.width,
      );
      expect(capturedBox.y).toBeGreaterThanOrEqual(
        (await seatName.boundingBox())!.y,
      );
      await expect(captured).toHaveCSS("flex-wrap", "nowrap");
      for (const item of await captured.locator('[role="img"]').all()) {
        const iconBox = (await item.locator("img").boundingBox())!;
        expect(iconBox.width).toBe(wide ? 26 : 20);
        expect(iconBox.height).toBe(wide ? 26 : 20);
        const count = item.locator("small");
        if ((await count.count()) > 0) {
          expect(
            await count.evaluate((node) =>
              parseFloat(getComputedStyle(node).fontSize),
            ),
          ).toBeGreaterThanOrEqual(12);
          const countBox = (await count.boundingBox())!;
          expect(countBox.x).toBeGreaterThanOrEqual(iconBox.x + iconBox.width);
        }
      }
      if (wide) {
        const sideBox = (await ui.locator(".game-side").boundingBox())!;
        expect(capturedBox.x).toBeGreaterThanOrEqual(sideBox.x);
      }

      const peer = game(other);
      const chatRole = wide ? "tab" : "button";
      await peer.getByRole(chatRole, { name: "Chat", exact: true }).click();
      await peer
        .getByRole("textbox", { name: "Tin nhắn" })
        .fill("Chúc bạn chơi vui!");
      await peer.getByRole("button", { name: "Gửi", exact: true }).click();
      await expect(
        ui.getByRole(chatRole, { name: /tin nhắn mới/ }),
      ).toBeVisible();
      await fit();
      await page.screenshot({
        path: info.outputPath(`maskchess-${width}x${height}.png`),
        scale: "css",
        animations: "disabled",
      });

      const boardBeforeChat = (await board.boundingBox())!;
      await ui.getByRole(chatRole, { name: /tin nhắn mới/ }).click();
      const chat = ui.getByRole("region", { name: "Trò chuyện" });
      await expect(chat.getByText(/Chúc bạn chơi vui!/)).toBeVisible();
      const chatBox = (await chat.boundingBox())!;
      const boardBox = (await board.boundingBox())!;
      expect(boardBox).toEqual(boardBeforeChat);
      if (wide) {
        expect(chatBox.x).toBeGreaterThanOrEqual(boardBox.x + boardBox.width);
      } else {
        expect(chatBox).toEqual({ x: 0, y: 0, width, height });
        const header = chat.locator("header");
        await expect(
          header.getByRole("heading", { name: "Chat", exact: true }),
        ).toBeVisible();
        const close = header.getByRole("button", {
          name: "Đóng chat",
          exact: true,
        });
        await expect(close).toBeVisible();
        await expect(close).toHaveText("");
        await expect(header.locator(".chat-clock")).toHaveCount(2);
        await expect(header.locator(".chat-clock")).toHaveText([
          /\d+:\d{2}/,
          /\d+:\d{2}/,
        ]);
        const emojiBox = (await chat.locator(".chat-emojis").boundingBox())!;
        const inputBox = (await chat.getByRole("textbox").boundingBox())!;
        const sendBox = (await chat
          .getByRole("button", { name: "Gửi", exact: true })
          .boundingBox())!;
        expect(emojiBox.y + emojiBox.height).toBeLessThanOrEqual(
          inputBox.y + 1,
        );
        expect(inputBox.y + inputBox.height).toBeLessThanOrEqual(height);
        expect(sendBox.y + sendBox.height).toBeLessThanOrEqual(height);
        const myColor = await ui
          .locator("#game-player .player")
          .getAttribute("data-color");
        const turn = chat.getByRole("button", { name: "Đến lượt bạn" });
        if (myColor === "b") {
          await expect(turn).toBeVisible();
          await turn.click();
          await expect(
            ui.getByRole("region", { name: "Trò chuyện" }),
          ).toHaveCount(0);
          await ui.getByRole(chatRole, { name: "Chat", exact: true }).click();
          await expect(
            ui.getByRole("region", { name: "Trò chuyện" }),
          ).toBeVisible();
        } else {
          await expect(turn).toHaveCount(0);
        }
      }
      await fit();
      await ui.getByRole("button", { name: "Đóng chat", exact: true }).click();

      await ui.getByRole("button", { name: "Cầu hòa" }).click();
      await ui.getByRole("button", { name: "Hủy", exact: true }).click();
      await expect(ui.getByRole("button", { name: "Rút đề nghị" })).toHaveCount(
        0,
      );
      await ui.getByRole("button", { name: "Cầu hòa" }).click();
      await expect(ui.locator(".move-confirm")).toBeVisible();
      await fit();
      await ui.getByRole("button", { name: "Xác nhận", exact: true }).click();
      await expect(
        ui.getByRole("button", { name: "Rút đề nghị" }),
      ).toBeVisible();
      await ui.getByRole("button", { name: "Rút đề nghị" }).click();
      await ui.getByRole("button", { name: "Đầu hàng" }).click();
      await ui.getByRole("button", { name: "Xác nhận", exact: true }).click();
      const result = ui.getByRole("region", { name: "Kết quả ván đấu" });
      await expect(result.getByRole("heading")).toHaveText("Bạn thua");
      const emblem = result.locator("img.result-emblem");
      await expect(emblem).toHaveAttribute("src", "/result/defeat.webp");
      await expect
        .poll(() =>
          emblem.evaluate((img: HTMLImageElement) => img.naturalWidth),
        )
        .toBeGreaterThan(0);
      await expect(result.locator(".result-status")).toHaveCSS(
        "animation-name",
        "result-enter",
      );
      const popup = ui.getByRole("dialog", { name: "Kết quả ván đấu" });
      await expect(popup).toBeVisible();
      expect(await popup.evaluate((node) => node.matches(":modal"))).toBe(true);
      await expect(result.locator("footer").getByRole("button")).toHaveText([
        "Đối thủ mới",
        "Tái đấu",
        "Xem lại",
      ]);
      await expect(ui.locator(".move-actions, .board .hc-result")).toHaveCount(
        0,
      );
      await fit();
      const popupBox = (await popup.boundingBox())!;
      expect(popupBox.width).toBeLessThan(width);
      expect(popupBox.x + popupBox.width / 2).toBeCloseTo(width / 2, 0);
      await expect
        .poll(async () => {
          const box = (await popup.boundingBox())!;
          return Math.abs(box.y + box.height / 2 - height / 2);
        })
        .toBeLessThan(1);
      const backdrop = await popup.evaluate(
        (node) => getComputedStyle(node, "::backdrop").backgroundColor,
      );
      const alpha = Number(/rgba?\([^)]*?([\d.]+)\)$/.exec(backdrop)?.[1] ?? 1);
      expect(alpha).toBeGreaterThan(0);
      expect(alpha).toBeLessThan(0.3);
      const close = popup.getByRole("button", { name: "Đóng kết quả" });
      const borderColor = () =>
        close.evaluate((node) => getComputedStyle(node).borderTopColor);
      expect(await borderColor()).toBe("rgba(0, 0, 0, 0)");
      await page.screenshot({
        path: info.outputPath(`maskchess-result-${width}x${height}.png`),
        scale: "css",
        animations: "disabled",
      });
      if (wide) {
        await page.keyboard.press("Tab");
        await expect(close).toBeFocused();
        await expect.poll(borderColor).toBe("rgb(201, 151, 255)");
      }
      await close.click({ timeout: 5000 });
      await expect(popup).toHaveCount(0);
      await expect(
        result.getByRole("button", { name: "Tái đấu" }),
      ).toBeVisible();

      const victory = peer.getByRole("region", { name: "Kết quả ván đấu" });
      await expect(victory.getByRole("heading")).toHaveText("Bạn thắng!");
      const trophy = victory.locator("img.result-emblem");
      await expect(trophy).toHaveAttribute("src", "/result/victory.webp");
      await expect
        .poll(() =>
          trophy.evaluate((img: HTMLImageElement) => img.naturalWidth),
        )
        .toBeGreaterThan(0);
      if (width === 375) {
        await other.screenshot({
          path: info.outputPath(`maskchess-win-${width}x${height}.png`),
          scale: "css",
          animations: "disabled",
        });
      }

      await result.getByRole("button", { name: "Xem lại" }).click();
      const review = ui.getByRole("region", { name: "Xem lại", exact: true });
      await expect(review).toBeVisible();
      await expect(
        review.getByRole("button", { name: "Đóng", exact: true }),
      ).toHaveCount(0);
      await expect(review.locator(".record-strip .record-nav")).toBeVisible();
      const current = review.locator('.move-entry[aria-current="step"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveCSS("background-color", "rgb(201, 151, 255)");
      const outcome = review.getByRole("region", { name: "Kết quả ván đấu" });
      await expect(outcome.locator("p")).toHaveText(
        /^Bạn thua · (1–0|0–1) · Đầu hàng$/,
      );
      await expect(outcome.getByRole("button")).toHaveText([
        "Đối thủ mới",
        "Tái đấu",
      ]);
      if (wide) {
        const historyBox = (await review.locator(".history").boundingBox())!;
        const navBox = (await review.locator(".record-nav").boundingBox())!;
        expect(navBox.y).toBeGreaterThanOrEqual(
          historyBox.y + historyBox.height - 1,
        );
        await expect(review.locator(".history")).toHaveCSS(
          "scrollbar-width",
          "thin",
        );
        await expect(review.locator(".history")).toHaveCSS(
          "scrollbar-color",
          "rgb(76, 78, 91) rgb(43, 44, 53)",
        );
      }
      const lastMove = await current.getAttribute("aria-label");
      await page.keyboard.press("ArrowLeft");
      await expect(current).toHaveCount(1);
      await expect
        .poll(() => current.getAttribute("aria-label"))
        .not.toBe(lastMove);
      await page.keyboard.press("ArrowRight");
      await expect
        .poll(() => current.getAttribute("aria-label"))
        .toBe(lastMove);
      await fit();
      await page.screenshot({
        path: info.outputPath(`maskchess-review-${width}x${height}.png`),
        scale: "css",
        animations: "disabled",
      });
      await ui.getByRole("link", { name: "Thoát xem lại" }).click();
      await expect(review).toHaveCount(0);
      await expect(
        result.getByRole("button", { name: "Đối thủ mới" }),
      ).toBeVisible();
      await expect(
        result.getByRole("button", { name: "Xem lại" }),
      ).toBeVisible();
    } finally {
      await other.close();
    }
  });
}
