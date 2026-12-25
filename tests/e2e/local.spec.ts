import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
const frame = (page: Page) => page.frameLocator('iframe[title="Ván cờ"]');
const home = (page: Page) =>
  page.frameLocator('iframe[title="Sảnh MaskChess"]');
const pick = (page: Page, name: string | RegExp) =>
  page
    .locator(".setup-choice")
    .filter({ has: page.getByRole("radio", { name }) })
    .click();

async function firstMove(page: Page) {
  await expect(
    frame(page).locator('[data-color="w"] .clock.active'),
  ).toBeVisible();
  await frame(page)
    .getByRole("button", { name: /^b1, quân úp/ })
    .click();
  await frame(page)
    .getByRole("button", { name: /^c3, ô trống, đích hợp lệ/ })
    .click();
}

async function observeQueenImpact(board: Locator) {
  await board.evaluate((element) => {
    element.addEventListener("animationstart", (event) => {
      if ((event as AnimationEvent).animationName === "queen-strike-flash")
        element.setAttribute("data-queen-impact", "yes");
    });
  });
}

test("Bàn cờ vừa màn hình desktop thấp và lăn chuột không cuộn trang", async ({
  page,
  hasTouch,
}, info) => {
  await page.setViewportSize({
    width: hasTouch ? 390 : 1100,
    height: hasTouch ? 844 : 590,
  });
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  const board = frame(page).locator(".board");
  await expect(board).toBeVisible();
  const geometry = () =>
    board.evaluate((element) => {
      const doc = element.ownerDocument;
      const win = doc.defaultView!;
      const bounds = element.getBoundingClientRect();
      return {
        top: bounds.top,
        bottom: bounds.bottom,
        height: win.innerHeight,
        scrollY: win.scrollY,
        scrollHeight: doc.scrollingElement!.scrollHeight,
        overscrollX: win.getComputedStyle(doc.documentElement)
          .overscrollBehaviorX,
      };
    });
  expect((await geometry()).overscrollX).toBe("none");
  if (!hasTouch) {
    const initial = await geometry();
    expect(initial.top).toBeGreaterThanOrEqual(0);
    expect(initial.bottom).toBeLessThanOrEqual(initial.height);
    expect(initial.scrollHeight).toBe(initial.height);
    await board.hover();
    await page.mouse.wheel(0, 700);
    await board.evaluate(
      (element) =>
        new Promise<void>((resolve) => {
          const win = element.ownerDocument.defaultView!;
          win.requestAnimationFrame(() =>
            win.requestAnimationFrame(() => resolve()),
          );
        }),
    );
    expect(await geometry()).toEqual(initial);
    await expect(frame(page).locator(".clock").last()).toBeInViewport();
  }
  await firstMove(page);
  await expect(
    frame(page).locator('[data-color="b"] .clock.active'),
  ).toBeVisible();
  const nav = frame(page).getByRole("navigation", {
    name: "Điều hướng ván cờ",
  });
  const controls = nav.locator(":scope > button");
  await expect(controls.locator("svg > path")).toHaveCount(4);
  await expect(controls).toHaveText(["", "", "", ""]);
  await expect(nav.getByLabel("Tùy chọn ván cờ")).toHaveCount(0);
  await expect(nav.getByRole("button", { name: "Nước trước" })).toBeEnabled();
  await expect(nav.getByRole("button", { name: "Nước sau" })).toBeDisabled();
  if (process.env.HC_EVIDENCE) {
    await page.screenshot({ path: info.outputPath("game-viewport.png") });
    await nav.screenshot({ path: info.outputPath("record-navigation.png") });
  }
});

test("Điện thoại đặt đồng hồ sát bàn và tua trong dải nước đi ngang", async ({
  page,
  hasTouch,
}, info) => {
  test.skip(!hasTouch, "Bố cục cảm ứng");
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).tap();
  const game = frame(page);
  const board = game.locator(".board");
  const box = async (element: Locator) => (await element.boundingBox())!;
  await expect(board).toBeVisible();
  const boardBox = await box(board);
  const top = await box(game.locator(".clock").first());
  const bottom = await box(game.locator(".clock").last());
  const topDetail = await box(game.locator("#game-opponent .player-detail"));
  const bottomDetail = await box(game.locator("#game-player .player-detail"));
  expect(topDetail.y).toBeCloseTo(top.y + top.height, 0);
  expect(topDetail.height).toBe(22);
  expect(topDetail.y + topDetail.height).toBeCloseTo(boardBox.y, 0);
  expect(bottom.y).toBeCloseTo(boardBox.y + boardBox.height, 0);
  expect(bottomDetail.y).toBeCloseTo(bottom.y + bottom.height, 0);
  expect(bottom.x + bottom.width).toBeCloseTo(boardBox.x + boardBox.width, 0);
  const coordinate = await board
    .locator(".square:has(img) .rank")
    .first()
    .evaluate((node) => {
      const view = node.ownerDocument.defaultView!;
      const label = node.getBoundingClientRect();
      const piece = node
        .parentElement!.querySelector("img")!
        .getBoundingClientRect();
      return {
        fontSize: view.getComputedStyle(node).fontSize,
        background: view.getComputedStyle(node).backgroundColor,
        color: view.getComputedStyle(node).color,
        oppositeColor: view.getComputedStyle(
          node.parentElement!.nextElementSibling!,
        ).backgroundColor,
        clearOfPiece: label.right <= piece.left,
        squareWidth: node.parentElement!.getBoundingClientRect().width,
      };
    });
  expect(coordinate).toEqual({
    fontSize: "10px",
    background: "rgba(0, 0, 0, 0)",
    color: coordinate.oppositeColor,
    oppositeColor: coordinate.oppositeColor,
    clearOfPiece: true,
    squareWidth: expect.any(Number),
  });
  expect(coordinate.squareWidth).toBeGreaterThanOrEqual(44);

  for (const [from, to] of [
    ["b1", "c3"],
    ["b8", "c6"],
    ["g1", "f3"],
    ["g8", "f6"],
    ["a2", "a3"],
    ["a7", "a6"],
    ["h2", "h3"],
    ["h7", "h6"],
  ]) {
    await game.getByRole("button", { name: new RegExp(`^${from},`) }).tap();
    if (from === "b1") {
      await expect(
        game.getByText("Đang đi như Mã", { exact: true }),
      ).toBeVisible();
      expect((await box(game.locator(".clock").last())).y).toBeCloseTo(
        bottom.y,
        0,
      );
    }
    await game
      .getByRole("button", { name: new RegExp(`^${to},.*đích hợp lệ`) })
      .tap();
  }
  const record = game.getByRole("list", { name: "Lịch sử nước đi" });
  const selected = record.locator('[aria-current="step"]');
  const draw = game.getByRole("button", { name: "Cầu hòa" });
  const previous = game.getByRole("button", { name: "Nước trước" });
  const next = game.getByRole("button", { name: "Nước sau" });
  const recordBox = await box(record);
  for (const control of [draw, previous, next, selected]) {
    const bounds = await box(control);
    expect(bounds.width).toBeGreaterThanOrEqual(44);
    expect(bounds.height).toBeGreaterThanOrEqual(44);
  }
  expect((await box(draw)).y).toBeGreaterThan(recordBox.y);
  await expect(game.getByLabel("Tùy chọn ván cờ")).toHaveCount(0);
  expect((await box(previous)).y).toBeCloseTo(recordBox.y, 0);
  expect((await box(previous)).x).toBeLessThan(recordBox.x);
  expect((await box(next)).x).toBeGreaterThan(recordBox.x);
  await expect(selected).toHaveText(/h6$/);
  await expect
    .poll(() => record.evaluate((node) => node.scrollLeft))
    .toBeGreaterThan(0);
  await expect(selected).toBeInViewport();
  await expect(record).toHaveAttribute("data-fade-start", "");
  await expect(record).not.toHaveAttribute("data-fade-end");
  await record.evaluate((list) => {
    list.scrollLeft = (list.scrollWidth - list.clientWidth) / 2;
  });
  await expect(record).toHaveAttribute("data-fade-start", "");
  await expect(record).toHaveAttribute("data-fade-end", "");
  await previous.tap();
  await expect(selected).toHaveText(/h3$/);
  await game.getByRole("button", { name: "Về đầu ván" }).tap();
  await expect.poll(() => record.evaluate((node) => node.scrollLeft)).toBe(0);
  await expect(record).not.toHaveAttribute("data-fade-start");
  await expect(record).toHaveAttribute("data-fade-end", "");
  await record.getByRole("button").first().tap();
  await expect(selected).toContainText("c3");
  await game.getByRole("button", { name: "Về cuối ván" }).tap();
  await expect(selected).toHaveText(/h6$/);
  await draw.tap();
  await game.getByRole("button", { name: "Xác nhận", exact: true }).tap();
  await expect(game.getByRole("button", { name: "Rút đề nghị" })).toBeVisible();
  await game.getByRole("button", { name: "Rút đề nghị" }).tap();
  expect(
    await board.evaluate(
      (node) => node.ownerDocument.documentElement.scrollHeight,
    ),
  ).toBe(667);
  if (process.env.HC_EVIDENCE)
    await page.screenshot({ path: info.outputPath("game-375x667.png") });

  await page.setViewportSize({ width: 320, height: 700 });
  expect(
    await board.evaluate(
      (node) => node.ownerDocument.documentElement.scrollWidth,
    ),
  ).toBe(320);
  await page.setViewportSize({ width: 390, height: 844 });
  if (process.env.HC_EVIDENCE)
    await page.screenshot({ path: info.outputPath("mobile-game-layout.png") });
});

test("Reload hiển thị logo khi tải ứng dụng và sảnh", async ({
  page,
}, info) => {
  await page.goto("/");
  const icon = await page.locator('link[rel="icon"]').getAttribute("href");
  expect(icon).toBe("/pieces/w-A.svg");
  const favicon = await page.request.get(icon!);
  expect(favicon.ok()).toBe(true);
  expect(favicon.headers()["content-type"]).toContain("image/svg+xml");

  let loadApp!: () => void;
  let loadLobby!: () => void;
  const app = new Promise<void>((resolve) => (loadApp = resolve));
  const lobby = new Promise<void>((resolve) => (loadLobby = resolve));
  await page.route(/\/assets\/index-[^/]+\.js$/, async (route) => {
    await app;
    await route.continue();
  });
  await page.route(/\/assets\/home-[^/]+\.js$/, async (route) => {
    await lobby;
    await route.continue();
  });

  try {
    await page.reload({ waitUntil: "commit" });
    await expect(page.locator("#initial-loading-text")).toHaveText("Đang tải…");
    const loader = page.locator(".maskchess-loading");
    await expect(loader.getByRole("img", { name: "MaskChess" })).toBeVisible();
    loadApp();
    await expect(page.locator("#initial-loading-text")).toHaveCount(0);
    await expect(loader.getByRole("status")).toHaveText("Đang tải…");
    await expect(page.locator('iframe[data-screen="home"]')).toBeHidden();
    if (process.env.HC_EVIDENCE)
      await page.screenshot({
        path: info.outputPath("maskchess-loading.png"),
      });
    loadLobby();
    await expect(home(page).getByRole("heading", { level: 1 })).toBeVisible({
      timeout: 15000,
    });
    await expect(loader).toHaveCount(0);
  } finally {
    loadApp();
    loadLobby();
  }
});

test("Reload ván trên máy chờ đọc ván trước khi hiện bàn", async ({ page }) => {
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await firstMove(page);
  await expect(
    frame(page).locator('[data-color="b"] .clock.active'),
  ).toBeVisible();
  await page.addInitScript(() => {
    navigator.locks.request = new Proxy(navigator.locks.request, {
      apply(request, manager, args) {
        document.documentElement.dataset.restorePaused = "yes";
        return new Promise<void>((resolve) => {
          window.addEventListener(
            "test-restore-saved-match",
            () => {
              resolve();
            },
            { once: true },
          );
        }).then(() => Reflect.apply(request, manager, args));
      },
    });
  });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute(
    "data-restore-paused",
    "yes",
  );
  await expect(page.locator(".maskchess-loading")).toContainText("Đang tải");
  await expect(
    page.getByRole("heading", { name: "Thiết lập ván" }),
  ).toHaveCount(0);
  await page.evaluate(() =>
    window.dispatchEvent(new Event("test-restore-saved-match")),
  );
  await expect(
    frame(page).locator('[data-color="b"] .clock.active'),
  ).toBeVisible();
  await expect(page.locator(".maskchess-loading")).toHaveCount(0);
});

test("Xem lại ván đã kết thúc, tua nhật ký và thử nước cho cả hai bên", async ({
  page,
  hasTouch,
}, info) => {
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  const game = frame(page);
  const square = (name: string) =>
    game.getByRole("button", { name: new RegExp(`^${name},`) });
  const activate = (button: ReturnType<typeof square>) =>
    hasTouch ? button.tap() : button.click();
  for (const [from, to] of [
    ["b1", "c3"],
    ["b8", "c6"],
    ["g1", "f3"],
    ["g8", "f6"],
    ["a2", "a3"],
    ["a7", "a6"],
    ["h2", "h3"],
    ["h7", "h6"],
  ]) {
    await activate(square(from));
    await expect(square(to)).toHaveAccessibleName(/đích hợp lệ/);
    await activate(square(to));
  }
  await game.getByRole("button", { name: "Đầu hàng", exact: true }).click();
  await game.getByRole("button", { name: "Xác nhận", exact: true }).click();
  const record = game.getByRole("list", { name: "Lịch sử nước đi" });
  const result = game.getByRole("region", { name: "Kết quả ván đấu" });
  await expect(result).toBeVisible();
  await game
    .getByRole("dialog", { name: "Kết quả ván đấu" })
    .getByRole("button", { name: "Đóng kết quả" })
    .click();
  const collapsed = (await record.boundingBox())!.height;
  const boardBox = (await game.locator(".board").boundingBox())!;
  const resultBox = (await result.boundingBox())!;
  expect(
    resultBox.x >= boardBox.x + boardBox.width - 1 ||
      resultBox.y >= boardBox.y + boardBox.height - 1,
  ).toBe(true);
  const rematch = result.getByRole("button", { name: "Tái đấu" });
  await expect(rematch).toHaveText("Tái đấu");
  expect(
    await rematch.evaluate(
      (button) => getComputedStyle(button).backgroundColor,
    ),
  ).toBe("rgb(48, 49, 58)");
  const rematchBox = (await rematch.boundingBox())!;
  expect(rematchBox.y + rematchBox.height).toBeLessThanOrEqual(
    resultBox.y + resultBox.height + 1,
  );
  await expect(result.locator(".result-score")).toHaveText("0–1 · Đầu hàng");
  await activate(result.getByRole("button", { name: "Xem lại" }));
  const panel = game.getByRole("region", { name: "Xem lại", exact: true });
  await expect(panel).toBeVisible();
  await expect(panel.locator("footer")).toHaveCount(0);
  expect((await record.boundingBox())!.height).toBeGreaterThanOrEqual(
    Math.min(collapsed, 44),
  );
  await expect(record.locator(".move-entry")).toHaveCount(8);
  await activate(panel.getByRole("button", { name: "Về đầu ván" }));
  await expect(game.locator(".square img[src$='-A.svg']")).toHaveCount(30);
  await activate(panel.getByRole("button", { name: "Nước sau" }));
  await expect(record.locator('[aria-current="step"]')).toContainText("c3");
  await activate(panel.getByRole("button", { name: "Nước trước" }));
  await expect(square("c3")).toHaveAccessibleName(/ô trống/);
  await activate(square("b1"));
  await activate(square("c3"));
  await expect(record.locator('[aria-current="step"]')).toContainText("c3");
  await expect(panel.getByRole("button", { name: "Nước sau" })).toBeEnabled();
  await activate(panel.getByRole("button", { name: "Nước trước" }));
  await activate(square("b1"));
  await expect(square("b3")).not.toHaveAccessibleName(/đích hợp lệ/);
  await activate(square("a3"));
  await activate(square("b8"));
  await activate(square("a6"));
  await expect(square("a3")).toHaveAccessibleName(/Trắng/);
  await expect(square("a6")).toHaveAccessibleName(/Đen/);
  await expect(panel.getByRole("button", { name: "Nước sau" })).toBeDisabled();
  await expect(record.locator(".move-entry")).toHaveCount(8);
  await activate(
    panel.getByRole("button", { name: "Bỏ nước thử, về thế trong ván" }),
  );
  await expect(square("a3")).toHaveAccessibleName(/ô trống/);
  await activate(record.locator(".move-entry").nth(2));
  await expect(square("f3")).toHaveAccessibleName(/Trắng/);
  await activate(panel.getByRole("button", { name: "Về cuối ván" }));
  await expect(square("h6")).toHaveAccessibleName(/Đen/);
  await expect(record.locator('[aria-current="step"]')).toContainText("h6");
  await page.keyboard.press("ArrowLeft");
  await expect(record.locator('[aria-current="step"]')).toContainText("h3");
  await page.keyboard.press("ArrowRight");
  await expect(record.locator('[aria-current="step"]')).toContainText("h6");
  await activate(square("d2"));
  await expect(square("d3")).toHaveAccessibleName(/đích hợp lệ/);
  await activate(square("d3"));
  await expect(square("d3")).toHaveAccessibleName(/Trắng/);
  await activate(
    panel.getByRole("button", { name: "Bỏ nước thử, về thế trong ván" }),
  );
  if (process.env.HC_EVIDENCE && info.project.name !== "webkit") {
    const capture = hasTouch ? panel : game.locator("#game-main");
    await capture.screenshot({
      path: `docs/evidence/game-analysis-${info.project.name}.png`,
    });
  }
  await activate(game.getByRole("link", { name: "Thoát xem lại" }));
  await expect(panel).toHaveCount(0);
  await expect(game.getByRole("status")).toContainText("Đen thắng");
  await expect(square("h6")).toHaveAccessibleName(/Đen/);
  await expect(record.locator(".move-entry")).toHaveCount(8);
});

test("Tải trước quân có thể lật của cả hai màu khi vào bàn", async ({
  page,
}) => {
  const loaded = new Set<string>();
  page.on("response", (response) => {
    const path = new URL(response.url()).pathname;
    if (response.ok() && path.startsWith("/pieces/")) loaded.add(path);
  });
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  const expected = ["w", "b"].flatMap((color) =>
    ["P", "R", "N", "Bishop", "Q"].map(
      (kind) => `/pieces/${color}-${kind}.svg`,
    ),
  );
  await expect
    .poll(() => expected.every((path) => loaded.has(path)))
    .toBe(true);
  const board = frame(page).locator(".board");
  await board.evaluate((el) => {
    const proto = el.ownerDocument.defaultView!.Element.prototype;
    const animate = proto.animate;
    proto.animate = function (frames, options) {
      if (this.closest(".square") && JSON.stringify(frames).includes("rotateY"))
        el.setAttribute("data-flipped", "yes");
      return animate.call(this, frames, options);
    };
  });
  await firstMove(page);
  await expect(board).toHaveAttribute("data-flipped", "yes");
  await expect(frame(page).locator('[aria-label^="c3,"] img')).toHaveJSProperty(
    "complete",
    true,
  );
});

test("Quân đã mở di chuyển trong 60 ms hoặc ít hơn", async ({
  page,
  hasTouch,
}, info) => {
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  const game = frame(page);
  const board = game.locator(".board");
  const destination = game.locator('[data-square="12"]');
  await destination.evaluate((cell) => {
    const prototype = cell.ownerDocument.defaultView!.Element.prototype;
    const animate = prototype.animate;
    prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options);
      if (
        this.parentElement === cell &&
        this.getAttribute("src")?.endsWith("-K.svg")
      ) {
        cell.setAttribute(
          "data-travel-ms",
          String(animation.effect?.getTiming().duration),
        );
      }
      return animation;
    };
  });
  for (const index of [12, 28, 62, 45, 4, 12]) {
    const square = board.locator(`[data-square="${index}"]`);
    if (hasTouch) await square.tap();
    else await square.click();
  }
  await expect(destination.locator('img[src$="-K.svg"]')).toBeVisible();
  const duration = Number(await destination.getAttribute("data-travel-ms"));
  expect(duration).toBeGreaterThan(0);
  expect(duration).toBeLessThanOrEqual(60);
  await info.attach("Thời gian di chuyển của quân đã mở", {
    body: JSON.stringify({ duration }),
    contentType: "application/json",
  });
});

test("Bàn cờ chặn vùng chọn văn bản khi kéo quân từ góc tọa độ", async ({
  page,
}, info) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  const game = frame(page);
  const board = game.locator(".board");
  const source = board.locator('[data-square="1"] .file');
  const destination = board.locator('[data-square="18"]');
  await expect(game.locator('[data-color="w"] .clock.active')).toBeVisible();
  const settings = await source.evaluate((label) => {
    const view = label.ownerDocument.defaultView!;
    const style = view.getComputedStyle(label);
    const header = label.ownerDocument.querySelector(".game-header")!;
    return {
      userSelect:
        style.getPropertyValue("user-select") ||
        style.getPropertyValue("-webkit-user-select"),
      touchCallout: style.getPropertyValue("-webkit-touch-callout"),
      supportsTouchCallout: view.CSS.supports("-webkit-touch-callout", "none"),
      headerUserSelect: view
        .getComputedStyle(header)
        .getPropertyValue("user-select"),
    };
  });
  expect(settings.userSelect).toBe("none");
  if (settings.supportsTouchCallout) expect(settings.touchCallout).toBe("none");
  expect(settings.headerUserSelect).not.toBe("none");

  const pointer = {
    pointerId: 1,
    pointerType: "touch",
    isPrimary: true,
    button: 0,
  };
  const point = async (locator: Locator) =>
    locator.evaluate((el) => {
      const bounds = el.getBoundingClientRect();
      return {
        clientX: bounds.left + bounds.width / 2,
        clientY: bounds.top + bounds.height / 2,
      };
    });
  await source.dispatchEvent("pointerdown", {
    ...pointer,
    ...(await point(source)),
    buttons: 1,
  });
  const end = await point(destination);
  await destination.dispatchEvent("pointermove", {
    ...pointer,
    ...end,
    buttons: 1,
  });
  await expect(game.locator(".drag-piece")).toBeVisible();
  await destination.dispatchEvent("pointerup", {
    ...pointer,
    ...end,
    buttons: 0,
  });
  await expect(game.locator(".drag-piece")).toHaveCount(0);
  await expect(game.locator(".move-entry")).toHaveCount(1);
  await expect(destination.locator("img")).toHaveCount(1);
  await info.attach("Quy tắc chọn văn bản trên bàn", {
    body: JSON.stringify(settings),
    contentType: "application/json",
  });
});

test("U01–U04 · ván chung máy, kích thước bàn, bàn phím, kéo và tái đấu", async ({
  page,
  hasTouch,
}) => {
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await expect(page.locator('iframe[title="Ván cờ"]')).toBeVisible();
  await expect(frame(page).locator(".square img[src$='-A.svg']")).toHaveCount(
    30,
  );
  await expect(frame(page).locator(".square img[src$='-K.svg']")).toHaveCount(
    2,
  );
  for (const width of [320, 390, 768, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    const box = await frame(page).locator(".board").boundingBox();
    expect(box!.width).toBeCloseTo(box!.height, 0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await expect(frame(page).locator(".square").first()).toHaveAttribute(
    "data-square",
    "56",
  );
  await expect(
    frame(page).locator('[data-color="w"] .clock.active'),
  ).toBeVisible();
  await expect(
    frame(page).getByRole("button", { name: "Bắt đầu", exact: true }),
  ).toHaveCount(0);
  const clock = frame(page).locator(".clock").first();
  const clockSize = await clock.evaluate((el) => ({
    width: el.getBoundingClientRect().width,
    fontSize: getComputedStyle(el).fontSize,
  }));
  expect(clockSize.width).toBeGreaterThanOrEqual(96);
  expect(clockSize.fontSize).toBe("30px");
  const b1 = frame(page).getByRole("button", {
    name: /^b1, quân úp, đi như Mã Trắng/,
  });
  await b1.focus();
  await b1.press("Enter");
  await expect(
    frame(page).getByText("Đang đi như Mã", { exact: true }),
  ).toBeVisible();
  await b1.press("Escape");
  await expect(
    frame(page).getByText("Đang đi như Mã", { exact: true }),
  ).toHaveCount(0);
  await b1.click();
  await frame(page)
    .getByRole("button", { name: /^b3, ô trống$/ })
    .click();
  await expect(
    frame(page).getByRole("list", { name: "Lịch sử nước đi" }),
  ).toHaveCount(0);
  await b1.click();
  await frame(page)
    .getByRole("button", { name: /^c3, ô trống, đích hợp lệ/ })
    .press("Enter");
  await expect(
    frame(page).getByRole("list", { name: "Lịch sử nước đi" }),
  ).toContainText("c3");
  // Tương tác con trỏ qua biên ô, cùng luồng được dùng cho cảm ứng.
  await frame(page).locator(".board").scrollIntoViewIfNeeded();
  const pawn = await frame(page).locator('[data-square="52"]').boundingBox();
  const destination = await frame(page)
    .locator('[data-square="36"]')
    .boundingBox();
  await page.mouse.move(pawn!.x + pawn!.width / 2, pawn!.y + pawn!.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    destination!.x + destination!.width / 2,
    destination!.y + destination!.height / 2,
    { steps: 5 },
  );
  await expect(frame(page).locator(".drag-piece")).toBeVisible();
  const dragOrigin = frame(page).locator('[data-square="52"].dragging');
  await expect(dragOrigin).toBeVisible();
  await expect(dragOrigin.locator("img")).toHaveCount(0);
  await page.mouse.up();
  await expect(frame(page).locator(".drag-piece")).toHaveCount(0);
  await expect(
    frame(page).getByRole("list", { name: "Lịch sử nước đi" }),
  ).toContainText("e5");
  const row = frame(page)
    .getByRole("list", { name: "Lịch sử nước đi" })
    .getByRole("listitem");
  await expect(row).toHaveCount(1);
  await expect(row.locator(".move-entry")).toHaveCount(2);
  await expect(frame(page).locator(".move-actions button")).toHaveCount(3);
  await frame(page).getByLabel("Nước trước", { exact: true }).click();
  await expect(row.locator('[aria-current="step"]')).toContainText("c3");
  await frame(page).getByLabel("Nước sau", { exact: true }).click();
  await frame(page).getByRole("button", { name: "Cầu hòa" }).click();
  await frame(page)
    .getByRole("button", { name: "Xác nhận", exact: true })
    .click();
  await frame(page).getByText("Rút đề nghị").click();
  await frame(page).getByRole("button", { name: "Xin đi lại" }).click();
  await frame(page).getByRole("button", { name: "Từ chối" }).click();
  await expect(row.locator(".move-entry")).toHaveCount(2);
  await frame(page)
    .getByRole("button", { name: "Đầu hàng", exact: true })
    .click();
  await frame(page)
    .getByRole("button", { name: "Xác nhận", exact: true })
    .click();
  await expect(frame(page).getByRole("status")).toContainText("Đen thắng");
  const card = frame(page).getByRole("region", { name: "Kết quả ván đấu" });
  await expect(card).toContainText("Đen thắng");
  if (process.env.HC_EVIDENCE)
    await frame(page)
      .locator(".board")
      .screenshot({
        animations: "disabled",
        path: `docs/evidence/motion-${hasTouch ? "mobile" : "desktop"}.png`,
      });
  const rematch = card.getByRole("button", { name: "Tái đấu" });
  await rematch.click();
  await rematch.click();
  await expect(card).toBeHidden();
  await expect(frame(page).locator(".square").first()).toHaveAttribute(
    "data-square",
    "7",
  );
  await expect(frame(page).locator(".square img[src$='-A.svg']")).toHaveCount(
    30,
  );
});

test("U05–U06 · lưu qua reload, chặn tab thứ hai và đồng hồ tặng đúng bên", async ({
  page,
  context,
}) => {
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await firstMove(page);
  await frame(page)
    .getByRole("link", { name: "Quay lại sảnh", exact: true })
    .click();
  await expect(home(page).getByText("Ván trên máy")).toHaveCount(0);
  await home(page)
    .getByRole("button", { name: "Quay lại ván", exact: true })
    .click();
  await page.reload();
  await expect(
    frame(page).locator('[data-color="b"] .clock.active'),
  ).toBeVisible();
  const other = await context.newPage();
  await other.goto("/game");
  await expect(other.getByRole("status")).toContainText("tab khác");
  await expect(other.getByRole("button", { name: "Vào bàn" })).toBeDisabled();
  await other.close();
  await frame(page).getByRole("button", { name: "Tặng Đen 15 giây" }).click();
  await expect(frame(page).locator("time").first()).toHaveText("5:15");
  const publicMove = await frame(page)
    .getByRole("list", { name: "Lịch sử nước đi" })
    .textContent();
  await page.reload();
  await expect(
    frame(page).getByRole("list", { name: "Lịch sử nước đi" }),
  ).toHaveText(publicMove ?? "");
  expect(await frame(page).locator(".board").innerHTML()).not.toContain(
    "actual",
  );
});

test("Thiết lập ván chọn biểu tượng và thời gian cộng giây", async ({
  page,
}) => {
  await page.goto("/game");
  await expect(page.getByRole("radio", { name: /^Chơi chung/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /^5 \+ 0/ })).toBeChecked();
  await pick(page, /Đấu máy/);
  await expect(
    page.getByRole("radio", { name: "Trắng", exact: true }),
  ).toBeChecked();
  await pick(page, /^Chơi chung/);
  await pick(page, /^3 \+ 2/);
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await firstMove(page);
  expect(await frame(page).locator("time").allTextContents()).toContain("3:02");
});

for (const [time, depth] of [
  ["1", 2],
  ["5", 3],
  ["10", 4],
] as const) {
  test(`B02 · Deep Scout Q dùng độ sâu ${depth} ở ván ${time} phút`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const post = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (data) {
        if (typeof data?.depth === "number") {
          document.documentElement.dataset.botDepth = String(data.depth);
          document.documentElement.dataset.botTurnAt = String(
            data.view.clock.anchorMs,
          );
        }
        if (data?.deepScoutQ === true)
          document.documentElement.dataset.botEngine = "deep-scout-q";
        post.call(this, data);
      };
    });
    await page.goto("/game");
    await pick(page, /Đấu máy/);
    await pick(page, "Đen");
    await pick(page, new RegExp(`^${time} \\+ 0`));
    await expect(page.locator('iframe[title="Ván cờ"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Vào bàn" }).click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-bot-engine",
      "deep-scout-q",
    );
    await expect(page.locator("html")).toHaveAttribute(
      "data-bot-depth",
      String(depth),
    );
    await expect(
      frame(page)
        .getByRole("list", { name: "Lịch sử nước đi" })
        .locator(".move-entry"),
    ).toHaveCount(1);
    await expect(
      frame(page).locator('[data-color="b"] .clock.active'),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            new Promise<number>((resolve, reject) => {
              const open = indexedDB.open("hidden-chess", 1);
              open.onerror = () => reject(open.error);
              open.onsuccess = () => {
                const db = open.result;
                const read = db
                  .transaction("active")
                  .objectStore("active")
                  .get("local");
                read.onerror = () => reject(read.error);
                read.onsuccess = () => {
                  db.close();
                  resolve(
                    read.result?.match.game.history.length === 1
                      ? read.result.match.clock.anchorMs -
                          Number(document.documentElement.dataset.botTurnAt)
                      : 0,
                  );
                };
              };
            }),
        ),
      )
      .toBeGreaterThanOrEqual(1000);
  });
}

test("G10, U05 · reload khi chờ phong cấp giữ nguyên quân và đồng hồ", async ({
  page,
  hasTouch,
}) => {
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await expect(
    frame(page).locator('[data-color="w"] .clock.active'),
  ).toBeVisible();
  await page.evaluate(async () => {
    const pieces = Array(64).fill(null);
    pieces[4] = {
      id: "e1",
      color: "w",
      home: 4,
      role: "K",
      actual: "K",
      revealed: true,
    };
    pieces[60] = {
      id: "e8",
      color: "b",
      home: 60,
      role: "K",
      actual: "K",
      revealed: true,
    };
    pieces[56] = {
      id: "a1",
      color: "w",
      home: 0,
      role: "R",
      actual: "P",
      revealed: true,
    };
    const clock = {
      remaining: { w: 180000, b: 180000 },
      active: "w",
      anchorMs: Date.now(),
    };
    const position = { rulesVersion: "up-1", board: pieces, sideToMove: "w" };
    const match = {
      gameId: "promotion-local",
      mode: "local",
      players: { w: "Trắng", b: "Đen" },
      initialMs: 180000,
      clock,
      revision: 0,
      game: {
        ...position,
        history: [],
        pendingPromotion: { from: 0, to: 56, color: "w", revealed: "P" },
        result: null,
        check: false,
        quietPly: 0,
        repetitionCounts: {},
      },
      result: null,
      offer: null,
      undo: null,
      lastMover: null,
      drawAfter: {},
      lastGift: {},
      rematch: [],
      processed: [],
      journal: [],
    };
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("hidden-chess", 1);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const transaction = db.transaction("active", "readwrite");
        transaction.objectStore("active").put({ version: 1, match }, "local");
        transaction.oncomplete = () => {
          db.close();
          resolve();
        };
        transaction.onabort = () => {
          db.close();
          reject(transaction.error);
        };
      };
    });
  });
  await page.reload();
  await expect(
    frame(page).getByText("Trắng chọn phong cấp", { exact: true }),
  ).toBeVisible();
  await expect(
    frame(page).getByRole("button", { name: "a8, Tốt Trắng" }),
  ).toBeVisible();
  await expect(
    frame(page).getByRole("button", { name: "Xin đi lại" }),
  ).toBeDisabled();
  const promote = frame(page)
    .getByLabel("Bàn cờ")
    .getByRole("group", { name: "Chọn phong cấp" });
  await expect(promote.getByRole("button")).toHaveCount(4);
  const menu = await promote.boundingBox();
  const square = await frame(page).locator('[data-square="56"]').boundingBox();
  expect(menu!.x).toBeCloseTo(square!.x, 0);
  expect(menu!.y).toBeCloseTo(square!.y, 0);
  await expect(
    frame(page)
      .getByRole("button", { name: "Tượng", exact: true })
      .locator("img"),
  ).toHaveAttribute("src", "/pieces/w-Bishop.svg");
  const board = frame(page).locator(".board");
  await observeQueenImpact(board);
  const choice = promote.getByRole("button", { name: "Hậu", exact: true });
  if (hasTouch) await choice.tap();
  else await choice.click();
  await expect(promote).toHaveCount(0);
  await expect(
    frame(page).getByRole("button", { name: "a8, Hậu Trắng" }),
  ).toBeVisible();
  await expect(
    frame(page).getByRole("list", { name: "Lịch sử nước đi" }),
  ).toContainText("♜a8 (♛)+");
  await expect(board).toHaveAttribute("data-queen-impact", "yes");
  await expect(board.locator(".queen-strike")).toHaveCount(0);
});

test("Chiếu tướng không làm bàn cờ co hoặc giật trên điện thoại", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await expect(
    frame(page).locator('[data-color="w"] .clock.active'),
  ).toBeVisible();
  await page.evaluate(async () => {
    const pieces = Array(64).fill(null);
    for (const [square, id, color, kind] of [
      [4, "e1", "w", "K"],
      [48, "a7", "w", "R"],
      [60, "e8", "b", "K"],
    ] as const) {
      pieces[square] = {
        id,
        color,
        home: square,
        role: kind,
        actual: kind,
        revealed: true,
      };
    }
    const match = {
      gameId: "check-local",
      mode: "local",
      players: { w: "Trắng", b: "Đen" },
      initialMs: 180000,
      clock: {
        remaining: { w: 180000, b: 180000 },
        active: "w",
        anchorMs: Date.now(),
      },
      revision: 0,
      game: {
        rulesVersion: "up-1",
        board: pieces,
        sideToMove: "w",
        history: [],
        pendingPromotion: null,
        result: null,
        check: false,
        quietPly: 0,
        repetitionCounts: {},
      },
      result: null,
      offer: null,
      undo: null,
      lastMover: null,
      drawAfter: {},
      lastGift: {},
      rematch: [],
      processed: [],
      journal: [],
    };
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("hidden-chess", 1);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const transaction = db.transaction("active", "readwrite");
        transaction.objectStore("active").put({ version: 1, match }, "local");
        transaction.oncomplete = () => {
          db.close();
          resolve();
        };
        transaction.onabort = () => {
          db.close();
          reject(transaction.error);
        };
      };
    });
  });
  await page.reload();
  const game = frame(page);
  await expect(game.locator('[data-color="w"] .clock.active')).toBeVisible();
  const board = game.locator(".board");
  const opponentDetail = game.locator("#game-opponent .player-detail");
  const playerDetail = game.locator("#game-player .player-detail");
  const before = {
    board: await board.boundingBox(),
    opponent: await opponentDetail.boundingBox(),
    player: await playerDetail.boundingBox(),
  };
  await game.locator('[data-square="48"]').click();
  await expect(
    game.getByRole("button", { name: /^a8, ô trống, đích hợp lệ/ }),
  ).toBeVisible();
  await game.locator('[data-square="56"]').click();
  await expect(game.locator('[data-color="b"] .clock.active')).toBeVisible();
  await expect(game.getByText("Đang bị chiếu", { exact: true })).toBeVisible();
  expect({
    board: await board.boundingBox(),
    opponent: await opponentDetail.boundingBox(),
    player: await playerDetail.boundingBox(),
  }).toEqual(before);
  expect(before.board!.width).toBe(375);
});

for (const mode of ["bật âm", "tắt âm", "giảm chuyển động"] as const) {
  test(`Queen Strike khi lật Hậu · ${mode}`, async ({
    page,
    hasTouch,
  }, info) => {
    const reduced = mode === "giảm chuyển động";
    const muted = mode === "tắt âm";
    await page.emulateMedia({
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    await page.addInitScript((muted) => {
      if (muted) localStorage.setItem("hidden-chess-muted", "true");
      const random = crypto.getRandomValues.bind(crypto);
      let draws = 0;
      crypto.getRandomValues = (array) => {
        if (array instanceof Uint32Array && array.length === 1) {
          // Keep the bag in order until the last swap, putting the Queen on b1.
          const index = 14 - (draws++ % 14);
          array[0] = index === 1 ? 0 : index;
          return array;
        }
        return random(array);
      };
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (when) {
        start.call(this, when);
        if (this.type === "triangle") {
          const body = document.body;
          body.dataset.queenSounds = String(
            Number(body.dataset.queenSounds ?? 0) + 1,
          );
        }
      };
    }, muted);
    await page.goto("/game");
    await page.getByRole("button", { name: "Vào bàn" }).click();
    const game = frame(page);
    const board = game.locator(".board");
    const activate = (label: RegExp) => {
      const square = game.getByRole("button", { name: label });
      return hasTouch ? square.tap() : square.click();
    };
    await expect(game.locator('[data-color="w"] .clock.active')).toBeVisible();
    await observeQueenImpact(board);
    await activate(/^b1, quân úp/);
    await activate(/^c3, ô trống, đích hợp lệ/);
    const queen = game.getByRole("button", { name: "c3, Hậu Trắng" });
    await expect(queen).toBeVisible();
    await expect(game.locator('[data-color="b"] .clock.active')).toBeVisible();
    if (!reduced) {
      await expect(board).toHaveAttribute("data-queen-impact", "yes");
      const duration = await queen
        .locator("img")
        .evaluate((image) =>
          parseFloat(
            image.ownerDocument.defaultView!.getComputedStyle(image)
              .animationDuration,
          ),
        );
      expect(duration).toBeGreaterThan(0);
      expect(duration).toBeLessThanOrEqual(0.35);
      if (!muted && process.env.HC_EVIDENCE) {
        await board.evaluate((element) => {
          for (const animation of element.getAnimations({ subtree: true })) {
            animation.pause();
            animation.currentTime = 141;
          }
        });
        await board.screenshot({ path: info.outputPath("queen-strike.png") });
        await board.evaluate((element) => {
          for (const animation of element.getAnimations({ subtree: true }))
            animation.play();
        });
      }
    } else {
      await expect(board).not.toHaveAttribute("data-queen-impact", "yes");
    }
    if (muted) {
      await expect(page.locator("body")).not.toHaveAttribute(
        "data-queen-sounds",
        /.+/,
      );
    } else {
      await expect(page.locator("body")).toHaveAttribute(
        "data-queen-sounds",
        "1",
      );
    }
    await activate(/^g8, quân úp/);
    await activate(/^f6, ô trống, đích hợp lệ/);
    await expect(game.locator('[data-color="w"] .clock.active')).toBeVisible();
    await expect(board.locator(".queen-strike")).toHaveCount(0);
  });
}

test("U05 · lỗi IndexedDB có thông báo và vẫn chơi được trong tab", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(IDBFactory.prototype, "open", {
      value: () => {
        throw new DOMException("Fixture", "SecurityError");
      },
    });
  });
  await page.goto("/game");
  await expect(page.getByText(/Không đọc được ván/)).toBeVisible();
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await firstMove(page);
  await expect(
    frame(page).locator('[data-color="b"] .clock.active'),
  ).toBeVisible();
  await expect(
    frame(page).getByText("Không lưu được ván.", { exact: false }),
  ).toBeVisible();
});

test("U06 · âm đi nước chỉ phát một lần và reload không phát lại", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    let count = 0;
    Object.defineProperty(window, "testAudioCount", { get: () => count });
    const original = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      count++;
      return original.call(this);
    };
  });
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await expect(
    frame(page).locator('[data-color="w"] .clock.active'),
  ).toBeVisible();
  await frame(page)
    .getByRole("button", { name: /^b1, quân úp/ })
    .click();
  await frame(page)
    .getByRole("button", { name: /^c3, ô trống, đích hợp lệ/ })
    .click();
  await expect(
    frame(page).getByRole("list", { name: "Lịch sử nước đi" }),
  ).toContainText("c3");
  expect(await page.evaluate(() => Reflect.get(window, "testAudioCount"))).toBe(
    1,
  );
  await page.reload();
  await expect(
    frame(page).getByRole("list", { name: "Lịch sử nước đi" }),
  ).toContainText("c3");
  expect(await page.evaluate(() => Reflect.get(window, "testAudioCount"))).toBe(
    0,
  );
});

test("Sảnh Stitch mở chế độ chơi và giữ giao diện trong khung điện thoại", async ({
  page,
  hasTouch,
}) => {
  // A pending font request must not hold up the controls in either frame.
  await page.route("https://fonts.googleapis.com/**", () => {});
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    home(page).getByRole("heading", { name: "Chơi cờ" }),
  ).toBeVisible();
  await expect(home(page).getByRole("radio", { name: /^5\+0,/ })).toBeChecked();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await home(page)
    .getByRole("radio", { name: /^1\+2,/ })
    .click();
  const bot = home(page).getByRole("button", { name: /Đấu với máy/ });
  if (hasTouch) await bot.tap();
  else await bot.click();
  await expect(page.getByRole("radio", { name: /Đấu máy/ })).toBeChecked();
  await expect(page.locator('iframe[title="Ván cờ"]')).toHaveCount(0);
  await expect(page.getByRole("radio", { name: /^1 \+ 2/ })).toBeChecked();
  await pick(page, /^3 \+ 0/);
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await expect(frame(page).locator(".clock")).toHaveText(["3:00", "3:00"]);
  await expect(frame(page).getByRole("combobox")).toHaveCount(0);
  await firstMove(page);
  await expect(frame(page).locator(".move-entry")).toHaveCount(2);
  await frame(page)
    .getByRole("link", { name: "Quay lại sảnh", exact: true })
    .click();
  page.once("dialog", (dialog) => dialog.accept());
  await bot.click();
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await expect(frame(page).getByText("Chưa có nước đi")).toBeVisible();
  await firstMove(page);
  await expect(frame(page).locator(".move-entry")).toHaveCount(2);
});

test("Sảnh MaskChess dùng biểu tượng thời gian và không dư đáy trang", async ({
  page,
}, info) => {
  if (info.project.name !== "mobile")
    await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveTitle("MaskChess");
  const lobby = home(page);
  const controls = lobby
    .getByRole("radiogroup", { name: "Thời gian" })
    .getByRole("radio");
  await expect(controls).toHaveText([
    "1+0",
    "1+2",
    "2+1",
    "3+0",
    "3+2",
    "5+0",
    "10+0",
    "10+15",
    "30+0",
  ]);
  await expect(controls.locator("svg")).toHaveCount(0);
  await expect(
    lobby.getByText("1+2 = 1 phút, cộng 2 giây mỗi nước", { exact: true }),
  ).toBeVisible();
  await expect(lobby.locator("[data-time-hint]")).toHaveCSS(
    "margin-top",
    "8px",
  );
  await expect(lobby.locator("[data-time-hint]")).toHaveCSS(
    "margin-bottom",
    "8px",
  );
  await expect(
    lobby.getByText("Luyện tập với bot", { exact: true }),
  ).toBeVisible();
  const titles = lobby.locator(".hc-time-title");
  await expect(titles).toHaveText(["Siêu chớp", "Chớp", "Nhanh"]);
  await expect(titles.locator("svg")).toHaveCount(3);
  if (info.project.name === "chromium") {
    const nav = lobby.getByRole("navigation", { name: "Điều hướng chính" });
    await nav.hover();
    await expect(nav.getByText("MaskChess")).toHaveCSS("opacity", "1");
    await expect(nav).toHaveCSS("width", "208px");
  }
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/maskchess-${info.project.name}.png`,
    });
  if (info.project.name === "mobile") return;
  const spare = await page.evaluate(() => {
    const frame = document.querySelector(
      'iframe[title="Sảnh MaskChess"]',
    ) as HTMLIFrameElement;
    const doc = frame.contentDocument!;
    return doc.documentElement.scrollHeight - frame.contentWindow!.innerHeight;
  });
  expect(spare).toBe(0);
});

test("G14–G15 · nhập thành lật quân góc và hiện đích bắt qua đường", async ({
  page,
}, info) => {
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await expect(
    frame(page).locator('[data-color="w"] .clock.active'),
  ).toBeVisible();
  for (const castle of [true, false]) {
    await page.evaluate(async (castle) => {
      const board = Array(64).fill(null);
      const add = (
        home: number,
        color: string,
        role: string,
        actual = role,
        revealed = true,
      ) => {
        board[home] = { id: String(home), home, color, role, actual, revealed };
      };
      add(4, "w", "K");
      add(60, "b", "K");
      if (castle) {
        add(7, "w", "R", "P", false);
        add(20, "b", "P");
      } else {
        add(36, "w", "P");
        add(35, "b", "P");
      }
      const initial = {
        rulesVersion: castle ? "up-3" : "up-2",
        board,
        sideToMove: "w",
        enPassant: castle ? undefined : { to: 43, captureSquare: 35 },
      };
      const match = {
        initial,
        gameId: String(castle),
        mode: "local",
        players: { w: "Trắng", b: "Đen" },
        initialMs: 180000,
        clock: {
          remaining: { w: 180000, b: 180000 },
          active: "w",
          anchorMs: Date.now(),
        },
        revision: 0,
        game: {
          ...initial,
          history: [],
          pendingPromotion: null,
          result: null,
          check: false,
          quietPly: 0,
          repetitionCounts: {},
        },
        result: null,
        offer: null,
        undo: null,
        lastMover: null,
        drawAfter: {},
        lastGift: {},
        rematch: [],
        processed: [],
        journal: [],
      };
      await new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("hidden-chess", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const transaction = db.transaction("active", "readwrite");
          transaction.objectStore("active").put({ version: 1, match }, "local");
          transaction.oncomplete = () => {
            db.close();
            resolve();
          };
          transaction.onabort = () => {
            db.close();
            reject(transaction.error);
          };
        };
      });
    }, castle);
    await page.reload();
    const board = frame(page);
    await expect(board.locator('[data-color="w"] .clock.active')).toBeVisible();
    await board
      .locator(castle ? '[data-square="4"]' : '[data-square="36"]')
      .click();
    const target = board.locator(
      castle ? '[data-square="6"]' : '[data-square="43"]',
    );
    if (!castle) await expect(target.locator(".capture")).toBeVisible();
    await target.click();
    const history = board.getByRole("list", { name: "Lịch sử nước đi" });
    await expect(history).toContainText(castle ? "O-O" : "exd6 e.p.");
    await expect(
      board.locator(
        castle ? '[data-square="5"] img' : '[data-square="43"] img',
      ),
    ).toHaveAttribute("src", "/pieces/w-P.svg");
    await expect(
      board.locator(
        castle ? '[data-square="7"] img' : '[data-square="35"] img',
      ),
    ).toHaveCount(0);
    await history.screenshot({
      path: info.outputPath(castle ? "castling.png" : "en-passant.png"),
    });
    await board.getByRole("button", { name: "Xin đi lại" }).click();
    await board.getByRole("button", { name: "Đồng ý" }).click();
    await expect(history).toHaveCount(0);
    await expect(
      board.locator(
        castle ? '[data-square="7"] img' : '[data-square="35"] img',
      ),
    ).toHaveCount(1);
    if (castle) {
      for (const [from, to] of [
        ["e1", "g1"],
        ["e8", "d8"],
        ["f1", "f3"],
        ["e3", "f2"],
      ]) {
        await board
          .getByRole("button", { name: new RegExp(`^${from},`) })
          .click();
        await board
          .getByRole("button", { name: new RegExp(`^${to},.*đích hợp lệ`) })
          .click();
      }
      await expect(history).toContainText("exf2+ e.p.");
      await expect(
        board.getByRole("button", { name: /^f3, ô trống/ }),
      ).toBeVisible();
      await board
        .getByRole("button", { name: "Đầu hàng", exact: true })
        .click();
      await board
        .getByRole("button", { name: "Xác nhận", exact: true })
        .click();
      await board
        .locator(".hc-result")
        .getByRole("button", { name: "Xem lại", exact: true })
        .click();
      await board.getByRole("button", { name: "Nước trước" }).click();
      const capturer = board.getByRole("button", { name: /^e3, Tốt Đen/ });
      await capturer.click();
      await expect(
        board.getByRole("button", { name: /^f2, ô trống, đích hợp lệ/ }),
      ).toBeVisible();
    }
  }
});

for (const touch of [false, true]) {
  test(`Bảng ván cờ và xác nhận hòa · ${touch ? "cảm ứng" : "desktop"}`, async ({
    browser,
    baseURL,
  }, info) => {
    const page = await browser.newPage({
      baseURL,
      hasTouch: touch,
      viewport: touch
        ? { width: 375, height: 667 }
        : { width: 1366, height: 844 },
    });
    await page.goto("/game");
    await page.getByRole("button", { name: "Vào bàn" }).click();
    await firstMove(page);
    const game = frame(page);
    const panel = game.locator(".game-controls");
    await expect(game.locator(".clock")).toHaveCount(2);
    await panel.screenshot({ path: info.outputPath("status.png") });
    const draw = game.getByRole("button", { name: "Cầu hòa" });
    if (touch) await draw.tap();
    else await draw.click();
    await game.getByRole("button", { name: "Xác nhận", exact: true }).click();
    await game.getByRole("button", { name: "Đồng ý" }).click();
    await expect(game.getByRole("status")).toContainText("Hòa");
    const result = game.getByRole("region", { name: "Kết quả ván đấu" });
    await expect(result.getByRole("heading")).toHaveText("Hòa");
    await expect(result.locator(".result-score")).toHaveText(
      "½–½ · Đồng ý hòa",
    );
    await expect(result.locator(".result-elo-line")).toHaveCount(0);
    if (touch) {
      expect(
        await result.evaluate(
          (node) => node.ownerDocument.documentElement.scrollHeight,
        ),
      ).toBe(667);
    }
    await panel.screenshot({ path: info.outputPath("status-result.png") });
    await page.close();
  });
}

test.describe("Ngôn ngữ mặc định", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("Mở sảnh lần đầu bằng tiếng Anh và giữ tiếng Việt khi đã chọn", async ({
    page,
  }) => {
    const lobby = (title: string) =>
      page.frameLocator(`iframe[title="${title}"]`);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(lobby("MaskChess lobby").getByLabel("Language")).toHaveValue(
      "en",
    );
    await lobby("MaskChess lobby").getByLabel("Language").selectOption("vi");
    await expect(home(page).getByLabel("Ngôn ngữ")).toHaveValue("vi");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(home(page).getByLabel("Ngôn ngữ")).toHaveValue("vi");
    await page.goto("/?lang=en");
    await expect(lobby("MaskChess lobby").getByLabel("Language")).toHaveValue(
      "en",
    );
    await page.goto("/");
    await expect(home(page).getByLabel("Ngôn ngữ")).toHaveValue("vi");
  });
});

test("Đổi ngôn ngữ sảnh và giữ English sau tải lại", async ({ page }, info) => {
  await page.goto("/");
  await home(page).getByLabel("Ngôn ngữ").selectOption("en");
  const lobby = page.frameLocator('iframe[title="MaskChess lobby"]');
  await expect(
    lobby.getByRole("heading", { name: "Play chess" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(lobby.getByLabel("Language")).toHaveValue("en");
  await expect(
    lobby.getByRole("button", { name: "Quick match" }),
  ).toBeVisible();
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/language-${info.project.name}.png`,
    });
  await lobby.getByRole("radio", { name: "Ranked" }).click();
  await lobby.getByRole("button", { name: "Quick match" }).click();
  await expect(page.getByText("Sign in to play ranked matches.")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await lobby.getByRole("button", { name: "Collection", exact: true }).click();
  const gallery = page.frameLocator('iframe[title="Collection"]');
  await expect(
    gallery.getByRole("heading", { name: "Collection" }),
  ).toBeVisible();
  await expect(gallery.locator("html")).toHaveAttribute("lang", "en");
  await expect(gallery.locator("title")).toHaveJSProperty(
    "textContent",
    "Collection — MaskChess",
  );
  await expect(
    gallery.getByRole("region", { name: "Piece sets" }),
  ).toBeVisible();
  await expect(gallery.locator("[data-collection-count]")).toHaveText(
    "1/6 unlocked",
  );
  await expect(gallery.locator("[data-unlock-hint]")).toHaveText(
    "Play more ranked games to unlock new piece sets.",
  );
  await expect(gallery.locator("main header [role=progressbar]")).toHaveCount(
    0,
  );
  const preview = gallery.locator(
    "#desktop-preview-panel:visible, #mobile-preview-content:visible",
  );
  for (const [skin, description, target] of [
    ["joker", "Classic three-point jester hat", 0],
    ["shadow", "A mysterious hood", 5],
    ["phantom", "A pale ghost", 10],
    ["hybrid", "A warhorse", 15],
    ["masquerade", "A pawn wearing an elegant masquerade mask", 20],
    ["mystery", "A solid stone block", 25],
  ] as const) {
    await gallery.locator(`[data-skin-card="${skin}"]`).click();
    await expect(preview).toContainText(description);
    await expect(preview).toContainText("4×4 board preview");
    if (target) {
      await expect(preview).toContainText(`Complete ${target} ranked games`);
      await expect(preview).toContainText("Ranked games");
      await expect(preview).toContainText(`0 / ${target} games`);
      await expect(
        preview.getByRole("button", { name: "Use this set", exact: true }),
      ).toBeDisabled();
    } else {
      await expect(
        gallery.locator('[data-skin-card="joker"] [data-equipped-badge]'),
      ).toContainText("Equipped");
      await expect(preview).not.toContainText("Equipped");
      await expect(preview).not.toContainText("Unlocked");
    }
    if (skin === "mystery" && process.env.HC_EVIDENCE)
      await preview.screenshot({
        path: `docs/evidence/collection-english-${info.project.name}.png`,
      });
    const close = gallery.getByRole("button", { name: "Close preview" });
    if (await close.isVisible()) await close.click();
  }
  await expect(gallery.locator("body")).not.toContainText(
    /[ăâđêôơưà-ãè-éì-íò-õù-úỳỹ]|[ạ-ỵ]/i,
    { useInnerText: true },
  );
  const labels = await gallery
    .locator("[aria-label], [title], img[alt]")
    .evaluateAll((elements) =>
      elements.flatMap((el) => [
        el.getAttribute("aria-label"),
        el.getAttribute("title"),
        el.getAttribute("alt"),
      ]),
    );
  expect(labels.join(" ")).not.toMatch(/[ăâđêôơưà-ãè-éì-íò-õù-úỳỹ]|[ạ-ỵ]/i);
  await gallery.getByRole("button", { name: "Profile", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
  await page.getByRole("button", { name: "Lobby", exact: true }).click();
  await lobby.getByRole("button", { name: /Pass and play/ }).click();
  await page.getByRole("button", { name: "Start game" }).click();
  const game = page.frameLocator('iframe[title="Chess game"]');
  await expect(
    game.getByRole("button", { name: /^b1, hidden piece/ }),
  ).toBeVisible();
  await page.goto("/");
  await lobby.getByLabel("Language").selectOption("vi");
  await expect(
    home(page).getByRole("heading", { name: "Chơi cờ" }),
  ).toBeVisible();
  await home(page)
    .getByRole("button", { name: "Bộ sưu tập", exact: true })
    .click();
  const vietnamese = page.frameLocator('iframe[title="Bộ sưu tập"]');
  await expect(vietnamese.locator("title")).toHaveJSProperty(
    "textContent",
    "Bộ sưu tập — MaskChess",
  );
  await vietnamese.locator('[data-skin-card="shadow"]').click();
  await expect(
    vietnamese.locator(
      "#desktop-preview-panel:visible, #mobile-preview-content:visible",
    ),
  ).toContainText("Hoàn tất 5 ván xếp hạng");
});

test("Bộ sưu tập hiện % tiến độ, nhãn Đang dùng rõ và cân bố cục rộng", async ({
  page,
  hasTouch,
}) => {
  const profile = {
    guest: false,
    display_name: "An",
    avatar_id: "fox",
    background_id: "charcoal",
    skin_id: "A",
    rating: 1200,
    peak_rating: 1200,
    bullet_rating: 1200,
    bullet_peak_rating: 1200,
    rapid_rating: 1200,
    rapid_peak_rating: 1200,
    games_count: 4,
    history_count: 4,
    ranked_games_count: 4,
    wins: 1,
    unlocked: ["A"],
  };
  await page.route("**/api/me", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ json: profile })
      : route.fallback(),
  );
  if (!hasTouch) await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto("/");
  await home(page)
    .getByRole("button", { name: "Bộ sưu tập", exact: true })
    .click();
  const gallery = page.frameLocator('iframe[title="Bộ sưu tập"]');
  await expect(gallery.locator("[data-collection-count]")).toHaveText(
    "1/6 đã mở",
  );
  await expect(gallery.locator("[data-unlock-hint]")).toHaveText(
    "Chơi thêm ván xếp hạng để mở khóa bộ quân mới.",
  );
  await expect(gallery.locator("main header [role=progressbar]")).toHaveCount(
    0,
  );
  const shadow = gallery.locator('[data-skin-card="shadow"]');
  const mystery = gallery.locator('[data-skin-card="mystery"]');
  await expect(shadow).toContainText("4 / 5 ván");
  await expect(shadow.locator("[data-progress-remaining]")).toHaveText(
    "Còn 1 ván",
  );
  await expect(shadow).not.toContainText("80%");
  await expect(mystery).toContainText("4 / 25 ván");
  await expect(mystery.locator("[data-progress-remaining]")).toHaveText(
    "Còn 21 ván",
  );
  await expect(mystery).not.toContainText("16%");
  await expect(shadow.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "80",
  );
  await expect(shadow.getByRole("progressbar")).toHaveAttribute(
    "title",
    "4 / 5 ván · Còn 1 ván",
  );
  await expect(mystery.getByRole("progressbar")).toHaveAttribute(
    "title",
    "4 / 25 ván · Còn 21 ván",
  );
  const cardStyles = await gallery
    .locator("[data-skin-card]")
    .evaluateAll((cards) =>
      cards.map((card) => {
        const style = getComputedStyle(card);
        const image = card.firstElementChild!;
        const info = card.children[1]!;
        return {
          id: card.getAttribute("data-skin-card"),
          borderWidth: style.borderTopWidth,
          borderColor: style.borderTopColor,
          background: style.backgroundColor,
          height: card.getBoundingClientRect().height,
          imageGap:
            info.getBoundingClientRect().top -
            image.getBoundingClientRect().bottom,
        };
      }),
    );
  for (const card of cardStyles) {
    expect(card.borderWidth).toBe("2px");
    expect(card.background).toBe("rgb(37, 38, 44)");
    expect(card.imageGap).toBeCloseTo(12, 0);
  }
  expect(cardStyles.find((card) => card.id === "joker")?.borderColor).toBe(
    "rgb(201, 151, 255)",
  );
  expect(cardStyles.find((card) => card.id === "shadow")?.borderColor).toBe(
    "rgb(52, 54, 62)",
  );
  if (hasTouch) {
    expect(cardStyles.find((card) => card.id === "joker")!.height).toBeLessThan(
      256,
    );
    const bottomClearance = await gallery
      .locator("#skin-gallery")
      .evaluate((list) => {
        const doc = list.ownerDocument;
        const win = doc.defaultView!;
        win.scrollTo(0, doc.documentElement.scrollHeight);
        const cards = [...doc.querySelectorAll("[data-skin-card]")];
        const last = cards[cards.length - 1].getBoundingClientRect();
        const nav = doc.querySelector(".chess-nav")!.getBoundingClientRect();
        return {
          paddingBottom: Number.parseFloat(
            win.getComputedStyle(list).paddingBottom,
          ),
          gap: nav.top - last.bottom,
        };
      });
    expect(bottomClearance.paddingBottom).toBeGreaterThan(0);
    expect(bottomClearance.gap).toBeGreaterThanOrEqual(0);
  }
  const preview = gallery.locator(
    "#desktop-preview-panel:visible, #mobile-preview-content:visible",
  );
  const close = gallery.getByRole("button", { name: "Đóng xem trước" });
  await shadow.click();
  if (hasTouch)
    await expect(gallery.locator("#preview-sheet-backdrop")).toBeVisible();
  await expect(preview).toContainText("Shadow");
  await expect(preview).toContainText(
    "Áo choàng trùm đầu bí ẩn với ánh mắt tím sắc lạnh.",
  );
  await expect(preview).toContainText("Chỉ thay đổi hình dáng quân úp");
  await expect(
    preview.getByRole("button", { name: "Dùng bộ này", exact: true }),
  ).toBeDisabled();
  await expect(preview).toContainText("4 / 5 ván · Còn 1 ván");
  await expect(preview.getByRole("progressbar")).toHaveAttribute(
    "title",
    "4 / 5 ván · Còn 1 ván",
  );
  if (await close.isVisible()) await close.click();
  await gallery.locator('[data-skin-card="joker"]').click();
  await expect(
    gallery.locator('[data-skin-card="joker"] [data-equipped-badge]'),
  ).toContainText("Đang dùng");
  await expect(preview).not.toContainText("Đang dùng");
  await expect(preview).not.toContainText("Đã mở khóa");
  await expect(preview.locator(".hc-equipped-status")).toHaveCount(0);
  await expect(preview.locator("[data-reset-default]")).toHaveCount(0);
  if (!hasTouch) {
    const layout = await gallery
      .locator(".collection-layout")
      .evaluate((element) => {
        const box = element.getBoundingClientRect();
        const win = element.ownerDocument.defaultView!;
        return {
          left: box.left,
          right: box.right,
          width: box.width,
          viewport: win.innerWidth,
        };
      });
    expect(layout.width).toBeGreaterThanOrEqual(1300);
    expect(
      Math.abs(layout.viewport - layout.right - (layout.left - 72)),
    ).toBeLessThanOrEqual(2);
  }
});

test("Google đăng nhập từ sảnh và thử lại từ hồ sơ", async ({ page }, info) => {
  await page.route("**/api/auth/options", (route) =>
    route.fulfill({ json: { google: true, testAccounts: [] } }),
  );
  await page.route("**/api/auth/sign-in/social", (route) =>
    route.fulfill({ json: { url: "/?view=account&loginFailed=1" } }),
  );
  await page.goto("/");
  const login = home(page).getByRole("button", {
    name: "Đăng nhập bằng Google",
  });
  await expect(login).toBeVisible();
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/google-${info.project.name}.png`,
    });
  const request = page.waitForRequest("**/api/auth/sign-in/social");
  await login.click();
  expect((await request).postDataJSON()).toEqual({
    provider: "google",
    callbackURL: "/",
    errorCallbackURL: "/?view=account&loginFailed=1",
  });
  await expect(page.getByRole("alert")).toContainText("chưa hoàn tất");
  await expect(
    page.getByRole("button", { name: "Đăng nhập bằng Google" }),
  ).toBeEnabled();
});

test("Đấu máy dev chọn được một trong 10 mức Elo thử nghiệm", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (data) {
      if (typeof data?.botRating === "number")
        document.documentElement.dataset.botRating = String(data.botRating);
      post.call(this, data);
    };
  });
  await page.goto("/game");
  await pick(page, /Đấu máy/);
  const strength = page.getByRole("slider", { name: "Sức chơi của máy" });
  await expect(strength).toHaveValue("2000");
  await expect(strength).toHaveAttribute("step", "200");
  await strength.press("Home");
  await expect(strength).toHaveValue("200");
  await expect(page.getByText("200 Elo", { exact: true })).toBeVisible();
  await pick(page, "Đen");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-bot-rating", "200");
  await expect(
    frame(page).locator('[data-color="b"] .clock.active'),
  ).toBeVisible();
});

test("Sảnh ưu tiên Ghép trận nhanh, tóm tắt cấu hình và đặt ngôn ngữ ở hồ sơ", async ({
  page,
}, info) => {
  await page.goto("/");
  const lobby = home(page);
  const quick = lobby.getByRole("button", {
    name: "Ghép trận nhanh",
    exact: true,
  });
  const create = lobby.getByRole("link", { name: "Tạo bàn", exact: true });
  await expect(quick).toBeVisible();
  await expect(create).toBeVisible();
  await expect(lobby.locator(".hc-lobby-art")).toHaveCount(0);
  await expect(lobby.locator(".hc-board-watermark")).toHaveCount(0);
  const summaryStyles = await lobby
    .locator("[data-config-summary]")
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        background: style.backgroundColor,
        borderWidth: style.borderTopWidth,
        color: style.color,
        fontSize: style.fontSize,
      };
    });
  expect(summaryStyles).toEqual({
    background: "rgba(0, 0, 0, 0)",
    borderWidth: "0px",
    color: "rgb(194, 196, 207)",
    fontSize: "12px",
  });
  const actionStyles = await quick.evaluate((element) => {
    const quickStyle = getComputedStyle(element);
    const createElement = element
      .closest('[data-component-id="card-action"]')!
      .querySelector("[data-create-room]")!;
    const createStyle = getComputedStyle(createElement);
    const summaryElement = element.parentElement!.querySelector(
      "[data-config-summary]",
    )!;
    const quickBox = element.getBoundingClientRect();
    const summaryBox = summaryElement.getBoundingClientRect();
    return {
      quickBackground: quickStyle.backgroundColor,
      quickHeight: quickBox.height,
      createBackground: createStyle.backgroundColor,
      createBorderWidth: createStyle.borderTopWidth,
      createHeight: createElement.getBoundingClientRect().height,
      summaryGap: summaryBox.top - quickBox.bottom,
      summaryInQuickGroup: element.parentElement!.contains(summaryElement),
    };
  });
  expect(actionStyles.quickBackground).toBe("rgb(201, 151, 255)");
  expect(actionStyles.quickHeight).toBeGreaterThan(actionStyles.createHeight);
  expect(actionStyles.createBackground).not.toBe(actionStyles.quickBackground);
  expect(actionStyles.createBorderWidth).toBe("1px");
  expect(actionStyles.summaryInQuickGroup).toBe(true);
  expect(actionStyles.summaryGap).toBeGreaterThanOrEqual(0);
  expect(actionStyles.summaryGap).toBeLessThanOrEqual(12);
  const selectedModeColors = await lobby
    .locator('[data-mode-btn][aria-checked="true"]')
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        background: style.backgroundColor,
        border: style.borderTopColor,
      };
    });
  expect(selectedModeColors).toEqual({
    background: "rgb(53, 41, 65)",
    border: "rgba(0, 0, 0, 0)",
  });
  const selectedTimeColors = await lobby
    .locator('[data-time-btn][aria-checked="true"]')
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        background: style.backgroundColor,
        border: style.borderTopColor,
      };
    });
  expect(selectedTimeColors).toEqual({
    background: "rgba(201, 151, 255, 0.18)",
    border: "rgb(201, 151, 255)",
  });
  const summary = lobby.locator("[data-config-summary]");
  await expect(summary).toHaveText("Giao hữu · Chớp 5+0 · ~5 giây tìm trận");
  await lobby.locator('[data-time-btn="6"]').click();
  await expect(summary).toHaveText("Giao hữu · Nhanh 10+0 · ~5 giây tìm trận");
  await expect(
    lobby.locator('[data-time-btn][aria-checked="true"]'),
  ).toHaveText("10+0");
  await expect(lobby.locator('[data-time-btn="6"]')).toHaveCSS(
    "border-top-width",
    "1px",
  );
  await lobby.getByRole("radio", { name: "Xếp hạng", exact: true }).click();
  await expect(summary).toHaveText("Xếp hạng · Nhanh 10+0 · ~5 giây tìm trận");
  await expect(
    lobby.locator('[data-mode-btn][aria-checked="true"]'),
  ).toContainText("Xếp hạng");
  await expect(lobby.locator('[data-mode-btn][aria-checked="true"]')).toHaveCSS(
    "border-top-color",
    "rgba(0, 0, 0, 0)",
  );
  await expect(lobby.locator('[data-mode-btn="giao-huu"]')).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
  await expect(lobby.locator('[data-time-btn="6"]')).toHaveCSS(
    "border-top-color",
    "rgb(201, 151, 255)",
  );
  await expect(lobby.locator('[data-time-btn="6"]')).toHaveCSS(
    "border-top-width",
    "1px",
  );
  await page.waitForTimeout(300);
  const language = lobby.getByLabel("Ngôn ngữ");
  await expect(language).toBeVisible();
  const placement = await language.evaluate((select) => {
    const label = select.closest("label")!;
    return {
      inHeader: !!label.closest("header"),
      inProfileCard: !!label.closest('[data-component-id="card-elevated"]'),
    };
  });
  expect(placement).toEqual({ inHeader: false, inProfileCard: true });
  await expect(
    lobby.locator("header").getByRole("link", {
      name: "Cách chơi",
      exact: true,
    }),
  ).toBeVisible();
  const secondaryColor = await lobby
    .getByText("Chế độ chơi", { exact: true })
    .evaluate((element) => getComputedStyle(element).color);
  expect(secondaryColor).toBe("rgb(213, 214, 224)");
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/lobby-actions-${info.project.name}.png`,
    });
});

test("Cách chơi mở từ sảnh và có hướng dẫn tiếng Việt lẫn tiếng Anh", async ({
  page,
}) => {
  await page.goto("/");
  await home(page)
    .getByRole("link", { name: "Cách chơi", exact: true })
    .click();
  const guide = page.getByRole("article");
  await expect(
    guide.getByRole("heading", { level: 1, name: "Cách chơi" }),
  ).toBeVisible();
  await expect(guide.getByRole("heading", { level: 2 })).toHaveText([
    "1. Bắt đầu ván",
    "2. Đi và lật quân",
    "3. Các nước đặc biệt",
    "4. Thắng, thua và hòa",
  ]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  await page.goto("/");
  await home(page).getByLabel("Ngôn ngữ").selectOption("en");
  const lobby = page.frameLocator('iframe[title="MaskChess lobby"]');
  await lobby.getByRole("link", { name: "How to play", exact: true }).click();
  await expect(
    guide.getByRole("heading", { level: 1, name: "How to play" }),
  ).toBeVisible();
  await expect(guide.getByText("En passant.", { exact: true })).toBeVisible();
});

test("Sảnh giữ riêng ván chơi chung và đấu máy", async ({ page, hasTouch }) => {
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await firstMove(page);
  await frame(page).locator('[data-square="48"]').click();
  await frame(page).locator('[data-square="40"]').click();
  await expect(frame(page).locator(".move-entry")).toHaveCount(2);
  const lobby = () =>
    frame(page).getByRole("link", { name: "Quay lại sảnh", exact: true });
  await lobby().click();
  await home(page)
    .getByRole("button", { name: /^Đấu với máy/ })
    .click();
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await firstMove(page);
  await lobby().click();
  const cards = home(page).locator(".hc-resume-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("Đấu máy");
  await expect(cards.last()).toContainText("Chơi chung");
  const scroller = home(page).getByRole("region", {
    name: "Chọn ván đang chơi",
  });
  expect(await scroller.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
    true,
  );
  if (hasTouch) {
    await home(page).getByRole("button", { name: "Ván tiếp theo" }).tap();
  } else {
    const board = await cards.first().locator(".hc-resume-board").boundingBox();
    expect(board).not.toBeNull();
    await page.mouse.move(
      board!.x + board!.width * 0.8,
      board!.y + board!.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      board!.x + board!.width * 0.15,
      board!.y + board!.height / 2,
      { steps: 8 },
    );
    await page.mouse.up();
  }
  await expect
    .poll(() => scroller.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  if (process.env.HC_EVIDENCE) {
    const area = home(page).locator("[data-online-resume]");
    if (hasTouch)
      await cards
        .last()
        .getByRole("button", { name: "Quay lại ván" })
        .evaluate((button) =>
          button.scrollIntoView({ block: "center", inline: "nearest" }),
        );
    await area.screenshot({
      path: `docs/evidence/active-games-${hasTouch ? "mobile" : "desktop"}.png`,
    });
  }
  await cards.last().getByRole("button", { name: "Quay lại ván" }).click();
  await expect(frame(page).locator('[data-square="40"] img')).toHaveCount(1);
  await page.reload();
  await expect(frame(page).locator('[data-square="40"] img')).toHaveCount(1);
  await lobby().click();
  await cards.first().getByRole("button", { name: "Quay lại ván" }).click();
  await expect(frame(page).locator(".move-entry")).toHaveCount(2);
});

test("Giới hạn 20 ván lưu offline và bỏ qua ván đã hết giờ", async ({
  page,
}) => {
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await firstMove(page);
  await expect(frame(page).locator(".move-entry")).toHaveCount(1);
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("hidden-chess", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("active", "readwrite");
          const store = tx.objectStore("active");
          const read = store.get("local");
          read.onsuccess = () => {
            const original = read.result;
            for (let index = 0; index < 20; index++) {
              const gameId = `fixture-${index}`;
              const record = structuredClone(original);
              record.match.gameId = gameId;
              record.match.clock.opening = {};
              record.match.clock.anchorMs =
                Date.now() - (index === 19 ? 600000 : 0);
              store.put(record, gameId);
            }
            store.delete("local");
            store.delete(original.match.gameId);
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
  );
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await firstMove(page);
  await expect(frame(page).locator(".move-entry")).toHaveCount(1);
  await page.goto("/");
  const games = home(page).locator(".hc-resume-card");
  await expect(games).toHaveCount(20);
  await home(page)
    .getByRole("button", { name: /Chơi chung/ })
    .click();
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await expect(page.getByRole("status")).toContainText("tối đa 20 ván");
});
