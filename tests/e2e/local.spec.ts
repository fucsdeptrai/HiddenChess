import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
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
    frame(page).getByText("Lượt Trắng", { exact: true }),
  ).toBeVisible();
  await frame(page)
    .getByRole("button", { name: /^b1, quân úp/ })
    .click();
  await frame(page)
    .getByRole("button", { name: /^c3, ô trống, đích hợp lệ/ })
    .click();
}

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
  await frame(page).locator("summary").click();
  const flip = frame(page).getByRole("button", { name: "Xoay bàn" });
  await expect(flip.locator("svg")).toBeVisible();
  await flip.click();
  await expect(frame(page).locator(".square").first()).toHaveAttribute(
    "data-square",
    "7",
  );
  await expect(
    frame(page).getByText("Lượt Trắng", { exact: true }),
  ).toBeVisible();
  await expect(
    frame(page).getByRole("button", { name: "Bắt đầu", exact: true }),
  ).toHaveCount(0);
  const clock = frame(page).locator(".clock").first();
  const clockSize = await clock.evaluate((el) => ({
    width: el.getBoundingClientRect().width,
    fontSize: getComputedStyle(el).fontSize,
  }));
  expect(clockSize.width).toBeGreaterThanOrEqual(120);
  expect(clockSize.fontSize).toBe("36px");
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
  await frame(page).getByText("Rút đề nghị").click();
  await frame(page).getByRole("button", { name: "Hoàn 1 nước" }).click();
  await frame(page).getByRole("button", { name: "Từ chối" }).click();
  await expect(row.locator(".move-entry")).toHaveCount(2);
  page.once("dialog", (dialog) => dialog.accept());
  await frame(page)
    .getByRole("button", { name: "Đầu hàng", exact: true })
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
  await card.getByRole("button", { name: "Đóng kết quả" }).click();
  await expect(card).toBeHidden();
  await frame(page).getByRole("button", { name: "Trắng tái đấu" }).click();
  await frame(page).getByRole("button", { name: "Đen tái đấu" }).click();
  await expect(frame(page).locator(".square").first()).toHaveAttribute(
    "data-square",
    "56",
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
    .getByRole("button", { name: "Tiếp tục ván", exact: true })
    .click();
  await page.reload();
  await expect(frame(page).getByText(/^Lượt Đen/)).toBeVisible();
  const other = await context.newPage();
  await other.goto("/game");
  await expect(other.getByRole("status")).toContainText("tab khác");
  await expect(other.getByRole("button", { name: "Vào bàn" })).toBeDisabled();
  await other.close();
  await frame(page).getByRole("button", { name: "Tặng Đen 15 giây" }).click();
  await expect(frame(page).locator("time").first()).toHaveText("5:15");
  await frame(page).locator("summary").click();
  const mute = frame(page).getByRole("button", { name: "Tắt âm" });
  await expect(mute.locator("svg")).toBeVisible();
  await mute.click();
  const publicMove = await frame(page)
    .getByRole("list", { name: "Lịch sử nước đi" })
    .textContent();
  await page.reload();
  await expect(
    frame(page).getByRole("list", { name: "Lịch sử nước đi" }),
  ).toHaveText(publicMove ?? "");
  await frame(page).locator("summary").click();
  const unmute = frame(page).getByRole("button", { name: "Bật âm" });
  await expect(unmute).toBeVisible();
  await expect(unmute.locator("svg")).toBeVisible();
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

test("B02 · worker đáp nước và hiện lịch sử", async ({ page }) => {
  await page.goto("/game");
  await pick(page, /Đấu máy/);
  await pick(page, "Đen");
  await expect(page.locator('iframe[title="Ván cờ"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await expect(
    frame(page)
      .getByRole("list", { name: "Lịch sử nước đi" })
      .locator(".move-entry"),
  ).toHaveCount(1);
  await expect(
    frame(page).getByText("Lượt Đen", { exact: true }),
  ).toBeVisible();
});

test("G10, U05 · reload khi chờ phong cấp giữ nguyên quân và đồng hồ", async ({
  page,
}) => {
  await page.goto("/game");
  await page.getByRole("button", { name: "Vào bàn" }).click();
  await expect(
    frame(page).getByText("Lượt Trắng", { exact: true }),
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
    frame(page).getByRole("button", { name: "Hoàn 1 nước" }),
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
  await frame(page).locator("summary").click();
  await frame(page).getByRole("button", { name: "Xoay bàn" }).click();
  const flippedSquare = await frame(page)
    .locator('[data-square="56"]')
    .boundingBox();
  const queen = await promote
    .getByRole("button", { name: "Hậu", exact: true })
    .boundingBox();
  expect(queen!.x).toBeCloseTo(flippedSquare!.x, 0);
  expect(queen!.y).toBeCloseTo(flippedSquare!.y, 0);
  await promote.getByRole("button", { name: "Hậu", exact: true }).click();
  await expect(promote).toHaveCount(0);
  await expect(
    frame(page).getByRole("button", { name: "a8, Hậu Trắng" }),
  ).toBeVisible();
  await expect(
    frame(page).getByRole("list", { name: "Lịch sử nước đi" }),
  ).toContainText("a8=♛");
});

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
  await expect(frame(page).getByText(/^Lượt Đen/)).toBeVisible();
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
    frame(page).getByText("Lượt Trắng", { exact: true }),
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
  await expect(
    home(page).getByRole("radio", { name: /^5 phút,/ }),
  ).toBeChecked();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await home(page)
    .getByRole("radio", { name: /^1 \+ 2,/ })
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
    "1 phút",
    "1 + 2",
    "2 + 1",
    "3 phút",
    "3 + 2",
    "5 phút",
    "10 phút",
    "10 + 15",
    "30 phút",
  ]);
  await expect(controls.locator("svg")).toHaveCount(0);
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
    frame(page).getByText("Lượt Trắng", { exact: true }),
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
      if (castle) add(7, "w", "R", "N", false);
      else {
        add(36, "w", "P");
        add(35, "b", "P");
      }
      const initial = {
        rulesVersion: "up-2",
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
    await expect(board.getByText("Lượt Trắng", { exact: true })).toBeVisible();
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
    ).toHaveAttribute("src", castle ? "/pieces/w-N.svg" : "/pieces/w-P.svg");
    await expect(
      board.locator(
        castle ? '[data-square="7"] img' : '[data-square="35"] img',
      ),
    ).toHaveCount(0);
    await history.screenshot({
      path: info.outputPath(castle ? "castling.png" : "en-passant.png"),
    });
    await board.getByRole("button", { name: "Hoàn 1 nước" }).click();
    await board.getByRole("button", { name: "Đồng ý" }).click();
    await expect(history).toHaveCount(0);
    await expect(
      board.locator(
        castle ? '[data-square="7"] img' : '[data-square="35"] img',
      ),
    ).toHaveCount(1);
  }
});

for (const touch of [false, true]) {
  test(`Bảng ván cờ và xác nhận hòa · ${touch ? "cảm ứng" : "desktop"}`, async ({
    browser,
    baseURL,
  }) => {
    const page = await browser.newPage({
      baseURL,
      hasTouch: touch,
      viewport: { width: touch ? 390 : 1366, height: 844 },
    });
    await page.goto("/game");
    await page.getByRole("button", { name: "Vào bàn" }).click();
    await firstMove(page);
    const game = frame(page);
    const panel = game.locator("aside.hc-live");
    await expect(panel.locator(".clock")).toHaveCount(touch ? 0 : 2);
    const mode = touch ? "touch" : "desktop";
    await panel.screenshot({ path: `docs/evidence/status-${mode}.png` });
    const draw = game.getByRole("button", { name: "Cầu hòa" });
    if (touch) await draw.tap();
    else await draw.click();
    await game.getByRole("button", { name: "Đồng ý" }).click();
    await expect(game.getByRole("status")).toContainText("Hòa");
    await panel.screenshot({ path: `docs/evidence/status-result-${mode}.png` });
    await page.close();
  });
}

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
        preview.getByRole("button", { name: "Locked" }),
      ).toBeDisabled();
    } else {
      await expect(preview).toContainText("Equipped");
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
