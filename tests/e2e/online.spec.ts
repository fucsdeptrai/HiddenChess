import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { Snapshot } from "../../apps/web/src/remote";
import { createGame } from "../../packages/engine/src/index";
import { createMatch, matchView } from "../../packages/match/src/index";

const home = (page: Page) =>
  page.frameLocator('iframe[title="Sảnh MaskChess"]');
const gameFrame = (page: Page) => page.frameLocator('iframe[title="Ván cờ"]');
const chatButton = (frame: ReturnType<typeof gameFrame>, unread = false) =>
  frame.getByLabel(unread ? "Chat · tin nhắn mới" : "Chat", { exact: true });
const collection = (page: Page) =>
  page.frameLocator('iframe[title="Bộ sưu tập"]');
async function online(page: Page) {
  await page.goto("/");
}
async function create(page: Page) {
  await home(page).getByRole("link", { name: "Tạo bàn", exact: true }).click();
}
async function codeOf(page: Page) {
  return home(page).locator(".hc-invite strong").innerText();
}

test("Mã bàn thay nút tạo và sao chép được tại sảnh", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text;
        },
      },
    });
  });
  await online(page);
  await create(page);
  const code = await codeOf(page);
  expect(code).toMatch(/^[A-Z0-9]{6}$/);
  await expect(
    home(page).getByRole("link", { name: "Tạo bàn", exact: true }),
  ).toBeHidden();
  await home(page).getByRole("button", { name: "Sao chép" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-copied", code);
  await expect(home(page).getByText("Đã sao chép")).toBeVisible();
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/invite-${info.project.name}.png`,
    });
  await home(page).getByRole("button", { name: "Rời bàn" }).click();
  await expect(
    home(page).getByRole("link", { name: "Tạo bàn", exact: true }),
  ).toBeVisible();
});

async function join(page: Page, code: string) {
  await online(page);
  await home(page)
    .getByRole("textbox", { name: "Nhập mã bàn" })
    .fill(code.toLowerCase());
  await home(page).getByRole("link", { name: "Vào bàn", exact: true }).click();
}
async function profile(page: Page, name: string) {
  await page.goto("/?view=account");
  await page.getByRole("button", { name: `Thử với ${name}` }).click();
  await expect(page.locator(".profile-ratings dd strong")).toHaveCount(3);
}

test("Ghép nhanh tách 1+0 và 1+2, từ chối 1+15", async ({
  page,
  browser,
  baseURL,
}) => {
  const other = await browser.newContext({ baseURL });
  try {
    const headers = { origin: new URL(baseURL!).origin };
    const first = page.request;
    const second = other.request;
    for (const client of [first, second])
      expect(
        (await client.post("/api/guest", { headers, data: {} })).ok(),
      ).toBe(true);
    const pair = (client: typeof first, increment: number) =>
      client.post("/api/quick-match", {
        headers,
        data: { minutes: 1, increment },
      });
    expect((await pair(first, 15)).status()).toBe(400);
    const a = await (await pair(first, 0)).json();
    const b = await (await pair(second, 2)).json();
    expect(a.lobby.increment).toBe(0);
    expect(b.lobby.increment).toBe(2);
    expect(a.lobby.id).not.toBe(b.lobby.id);
  } finally {
    await other.close();
  }
});

test("Ghép xếp hạng nhận chênh 100 Elo và giữ hàng chờ khi lệch 101 Elo", async ({
  browser,
}) => {
  const contexts = await Promise.all(
    ["linh", "minh", "an"].map(() => browser.newContext()),
  );
  const clients = contexts.map((context) => context.request);
  const headers = { origin: "http://127.0.0.1:8788" };
  let matchedRoom: string | undefined;
  let distantRoom: string | undefined;
  async function rating(index: number, value: number) {
    expect(
      (
        await clients[index].post("/__fixture/bullet-rating", {
          headers,
          data: { rating: value },
        })
      ).status(),
    ).toBe(204);
  }
  async function queue(index: number) {
    const response = await clients[index].post("/api/quick-match", {
      headers,
      data: { minutes: 1, increment: 2, mode: "ranked" },
    });
    expect(response.ok()).toBe(true);
    return response.json();
  }
  const originals: number[] = [];
  try {
    for (const [index, id] of ["linh", "minh", "an"].entries()) {
      expect(
        (
          await clients[index].post("/api/auth/test", { headers, data: { id } })
        ).ok(),
      ).toBe(true);
      originals.push(
        (await (await clients[index].get("/api/me")).json()).bullet_rating,
      );
    }
    await Promise.all([rating(0, 1000), rating(1, 1101), rating(2, 900)]);
    const first = await queue(0);
    const distant = await queue(1);
    distantRoom = distant.lobby.id;
    expect(distantRoom).not.toBe(first.lobby.id);
    expect(distant.game).toBeNull();
    const paired = await queue(2);
    matchedRoom = paired.lobby.id;
    expect(matchedRoom).toBe(first.lobby.id);
    expect(paired.game?.mode).toBe("ranked");
    expect(paired.chatEnabled).toBe(false);
    expect(paired.chat).toEqual([]);
  } finally {
    if (matchedRoom)
      await clients[0].post(`/__fixture/rooms/${matchedRoom}/expire-clock`);
    if (distantRoom)
      await clients[1].post("/api/quick-match/cancel", {
        headers,
        data: { roomId: distantRoom },
      });
    await Promise.all(originals.map((value, index) => rating(index, value)));
    await Promise.all(contexts.map((context) => context.close()));
  }
});

test("Ghép nhanh ưu tiên người cùng thời lượng và vào chung một ván", async ({
  page,
  browser,
}) => {
  const other = await browser.newContext();
  try {
    const second = await other.newPage();
    await Promise.all([online(page), online(second)]);
    for (const player of [page, second])
      await home(player)
        .getByRole("radio", { name: /^2\+1,/ })
        .click();
    const find = (player: Page) =>
      home(player).getByRole("button", { name: "Ghép trận nhanh" });
    await Promise.all([find(page).click(), find(second).click()]);
    for (const player of [page, second]) {
      await expect(
        gameFrame(player).getByRole("heading", { name: "Ghép nhanh · 2+1" }),
      ).toBeVisible();
      await expect(gameFrame(player).locator(".clock")).toHaveText([
        "2:00",
        "2:00",
      ]);
      await expect(
        gameFrame(player).locator(".player strong").first(),
      ).toHaveText("Khách");
      await expect(chatButton(gameFrame(player))).toBeEnabled();
    }
    const roomId = (player: Page) =>
      player.evaluate(() => sessionStorage.getItem("hidden-chess-room"));
    expect(await roomId(page)).toBeTruthy();
    expect(await roomId(page)).toBe(await roomId(second));
  } finally {
    await other.close();
  }
});

test("Ghép xếp hạng báo khi không có đối thủ trong 100 Elo", async ({
  page,
  hasTouch,
}) => {
  await profile(page, "Linh");
  const { bullet_rating: initial } = await (
    await page.request.get("/api/me")
  ).json();
  async function rating(value: number) {
    expect(
      (
        await page.request.post("/__fixture/bullet-rating", {
          data: { rating: value },
        })
      ).status(),
    ).toBe(204);
  }
  try {
    await rating(1);
    await page.goto("/");
    await home(page)
      .getByRole("radio", { name: /^Xếp hạng$/ })
      .click();
    await home(page)
      .getByRole("radio", { name: /^1\+0,/ })
      .click();
    const quick = home(page).getByRole("button", { name: "Ghép trận nhanh" });
    if (hasTouch) await quick.tap();
    else await quick.click();
    const dialog = page.getByRole("dialog", { name: "Ghép trận nhanh" });
    await expect(dialog.getByRole("status")).toHaveText(
      "Chưa có đối thủ trong phạm vi 100 Elo.",
      { timeout: 15000 },
    );
    await expect(page.locator('iframe[title="Ván cờ"]')).toHaveCount(0);
    await dialog.getByRole("button", { name: "Đóng" }).click();
    await expect(dialog).toHaveCount(0);
  } finally {
    await rating(initial);
  }
});

test("Ghép nhanh chờ 5 giây, ghép bot và bot đáp nước", async ({
  page,
  hasTouch,
}) => {
  const updates: { type: string; revision: number; ply: number; at: number }[] =
    [];
  page.on("websocket", (socket) => {
    socket.on("framereceived", ({ payload }) => {
      const message = JSON.parse(String(payload));
      const game =
        message.type === "snapshot" ? message.game : message.snapshot?.game;
      if (game)
        updates.push({
          type: message.type,
          revision: game.revision,
          ply: game.history.length,
          at: game.clock.anchorMs,
        });
    });
  });
  await online(page);
  await home(page)
    .getByRole("radio", { name: /^10\+0,/ })
    .click();
  const started = Date.now();
  await home(page).getByRole("button", { name: "Ghép trận nhanh" }).click();
  await expect(
    page.getByRole("button", { name: "Hủy ghép trận" }),
  ).toBeVisible();
  const game = gameFrame(page);
  await expect(
    game.getByRole("heading", { name: "Ghép nhanh · 10+0" }),
  ).toBeVisible({ timeout: 12000 });
  expect(Date.now() - started).toBeGreaterThanOrEqual(5000);
  await expect(game.locator(".player strong").first()).toHaveText(
    /^[A-Za-z]+(?: \d+)?$/,
  );
  const opponent = await game.locator(".player strong").first().innerText();
  const history = game.getByRole("list", { name: "Lịch sử nước đi" });
  const black = game
    .getByLabel("Bàn cờ")
    .getByRole("button", { name: /^b8, quân úp/ });
  const white = game
    .getByLabel("Bàn cờ")
    .getByRole("button", { name: /^b1, quân úp/ });
  const isBlack = await game
    .getByRole("button", { name: /^a1,/ })
    .evaluate(
      (square) =>
        Array.from(square.parentElement!.children).indexOf(square) === 7,
    );
  if (isBlack) await expect(history.locator(".move-entry")).toHaveCount(1);
  await expect(
    game.locator(`[data-color="${isBlack ? "b" : "w"}"] .clock.active`),
  ).toBeVisible();
  const activate = (square: typeof white) =>
    hasTouch ? square.tap() : square.click();
  await activate(isBlack ? black : white);
  await activate(
    game.getByRole("button", {
      name: isBlack ? /^c6,.*đích hợp lệ/ : /^c3,.*đích hợp lệ/,
    }),
  );
  await expect(history.locator(".move-entry")).toHaveCount(isBlack ? 3 : 2);
  await activate(chatButton(game));
  const chat = game.getByRole("region", { name: "Trò chuyện" });
  await chat.getByRole("textbox").fill("Chúc ván hay!");
  await activate(chat.getByRole("button", { name: "Gửi", exact: true }));
  await expect(chat.getByText(/Chúc ván hay!/)).toBeVisible();
  await activate(chat.getByRole("button", { name: "Đóng chat" }));
  const human = updates.find(
    (update) => update.type === "ack" && update.ply === (isBlack ? 2 : 1),
  )!;
  const reply = updates.find((update) => update.ply === human.ply + 1)!;
  expect(reply.at - human.at).toBeGreaterThanOrEqual(1000);
  expect(
    updates.filter((update) => update.revision === human.revision),
  ).toEqual([human]);
  await page.reload();
  await expect(
    game.getByRole("heading", { name: "Ghép nhanh · 10+0" }),
  ).toBeVisible();
  await game.getByRole("link", { name: "Quay lại sảnh" }).click();
  const card = home(page).locator(".hc-resume-card").first();
  await expect(card.locator(".hc-resume-title")).toHaveText(
    `Giao hữu · ${opponent}`,
  );
  await expect(card).not.toContainText("Đấu máy");
});

test("Reload bàn online hiện logo trong lúc chờ kết nối", async ({ page }) => {
  const roomId = "loading-room";
  const players = { w: "Linh", b: "An" };
  await page.addInitScript((id) => {
    sessionStorage.setItem("hidden-chess-room", id);
  }, roomId);
  let reconnect = false;
  let resume!: () => void;
  const held = new Promise<void>((resolve) => (resume = resolve));
  await page.routeWebSocket(/\/ws\/rooms\//, async (socket) => {
    if (reconnect) await held;
    const now = Date.now();
    const snapshot: Snapshot = {
      v: 1,
      type: "snapshot",
      serverNow: now,
      side: "w",
      lobby: {
        id: roomId,
        code: "ABC123",
        owner: players.w,
        guest: players.b,
        ownerReady: true,
        guestReady: true,
        isOwner: true,
        minutes: 5,
        increment: 0,
        mode: "friendly",
        revision: 0,
        closed: false,
        quick: false,
        bot: false,
        rankedAvailable: false,
      },
      game: matchView(
        createMatch(
          {
            gameId: "loading-game",
            mode: "friendly",
            players,
            initialMs: 300000,
          },
          createGame((max) => max - 1),
          now,
        ),
      ),
      chat: [],
      chatEnabled: false,
      ratingPending: false,
      ratingBlocked: false,
    };
    socket.send(JSON.stringify(snapshot));
  });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const board = gameFrame(page).locator(".board");
    await expect(board).toBeVisible();
    reconnect = true;
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".maskchess-loading")).toContainText(
      "Đang vào bàn…",
    );
    await expect(
      page.getByRole("heading", { name: "Tạo bàn mời" }),
    ).toHaveCount(0);
    resume();
    await expect(board).toBeVisible();
    await expect(page.locator(".maskchess-loading")).toHaveCount(0);
  } finally {
    resume();
  }
});

test("Quay lại đúng ván từ nút dưới thẻ hồ sơ sau khi đóng tab", async ({
  page,
  browser,
  hasTouch,
}, info) => {
  const opponent = await browser.newContext();
  const context = page.context();
  try {
    const guest = await opponent.newPage();
    await online(page);
    await create(page);
    await guest.goto(`/join?code=${await codeOf(page)}`);
    const game = gameFrame(page);
    await expect(game.locator(".board")).toBeVisible();
    const seat = await game
      .locator(".player")
      .last()
      .getAttribute("data-color");
    const white = gameFrame(seat === "w" ? page : guest);
    await white.locator('[data-square="1"]').click();
    await white.locator('[data-square="18"]').click();
    await expect(
      game.getByRole("list", { name: "Lịch sử nước đi" }),
    ).toContainText("c3");
    const room = await page.evaluate(() =>
      sessionStorage.getItem("hidden-chess-room"),
    );
    const back = game.getByRole("link", { name: "Quay lại sảnh", exact: true });
    if (hasTouch) await back.tap();
    else await back.click();
    const card = (tab: Page) => home(tab).locator("[data-online-resume]");
    await expect(
      card(page).getByRole("button", { name: "Quay lại ván" }),
    ).toBeVisible();
    await page.close();
    const reopened = await context.newPage();
    await reopened.goto("/");
    const resume = card(reopened).getByRole("button", { name: "Quay lại ván" });
    await expect(resume).toBeVisible();
    const preview = card(reopened).getByRole("img", {
      name: "Thế cờ hiện tại",
    });
    await expect(preview.locator("[data-square]")).toHaveCount(64);
    await expect(preview.locator("[data-square]").first()).toHaveAttribute(
      "data-square",
      seat === "w" ? "56" : "7",
    );
    await expect(preview.locator('[data-square="1"] img')).toHaveCount(0);
    await expect(preview.locator('[data-square="18"].last img')).toHaveCount(1);
    await expect(preview.locator('[data-square="8"] img')).toHaveAttribute(
      "src",
      /\/pieces\/w-A\.svg$/,
    );
    if (process.env.HC_EVIDENCE) {
      await card(reopened)
        .locator("..")
        .screenshot({
          path: info.outputPath("resume-online.png"),
        });
    }
    if (hasTouch) await resume.tap();
    else await resume.click();
    await expect(gameFrame(reopened).locator(".board")).toBeVisible();
    expect(
      await reopened.evaluate(() =>
        sessionStorage.getItem("hidden-chess-room"),
      ),
    ).toBe(room);
    await reopened.request.post(`/__fixture/rooms/${room}/expire-clock`);
    await expect(
      gameFrame(reopened).getByRole("heading", { name: "Ván đã hủy" }),
    ).toBeVisible();
    await reopened.goto("/?view=account");
    await reopened.evaluate(() =>
      sessionStorage.removeItem("hidden-chess-room"),
    );
    await reopened.goto("/");
    await expect(
      card(reopened).getByRole("button", { name: "Quay lại ván" }),
    ).toHaveCount(0);
    await expect(preview).toHaveCount(0);
  } finally {
    await opponent.close();
  }
});

test("Ghép nhanh có thể hủy và tìm lại", async ({ page }) => {
  await online(page);
  await home(page)
    .getByRole("radio", { name: /^3\+2,/ })
    .click();
  await home(page).getByRole("button", { name: "Ghép trận nhanh" }).click();
  const cancel = page.getByRole("button", { name: "Hủy ghép trận" });
  await expect(
    page.getByRole("status").filter({ hasText: "Đang ghép trận…" }),
  ).toBeVisible();
  const readRoom = () =>
    page.evaluate(() => sessionStorage.getItem("hidden-chess-room"));
  await expect(page.locator('iframe[title="Sảnh MaskChess"]')).toBeVisible();
  await expect(page.getByText("Tạo bàn mời")).toHaveCount(0);
  await expect(cancel).toBeEnabled();
  const first = await readRoom();
  expect(first).toBeTruthy();
  await cancel.click();
  await expect(cancel).toHaveCount(0);
  await expect(
    home(page).getByRole("radio", { name: /^3\+2,/ }),
  ).toHaveAttribute("aria-checked", "true");
  await home(page).getByRole("button", { name: "Ghép trận nhanh" }).click();
  await expect(cancel).toBeEnabled();
  await expect.poll(readRoom).not.toBe(first);
});

test("N02–N11 · hai phiên có ghế riêng, 10 nửa nước, chat, nối lại và tái đấu", async ({
  browser,
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text;
        },
      },
    });
  });
  const second = await browser.newContext();
  const third = await browser.newContext();
  const other = await second.newPage();
  try {
    await online(page);
    await home(page)
      .getByRole("radio", { name: /^10\+15,/ })
      .click();
    await create(page);
    const code = await codeOf(page);
    await expect(page.locator('iframe[title="Sảnh MaskChess"]')).toBeVisible();
    await expect(gameFrame(page).locator(".square")).toHaveCount(0);
    await join(other, code);
    for (const player of [page, other]) {
      await expect(gameFrame(player).locator(".square")).toHaveCount(64);
      await expect(gameFrame(player).locator(".clock").first()).toHaveText(
        "10:00",
      );
      await expect(
        gameFrame(player).getByRole("button", { name: "Sẵn sàng" }),
      ).toHaveCount(0);
    }
    if (process.env.HC_EVIDENCE)
      await gameFrame(other)
        .locator(".board")
        .screenshot({
          path: `docs/evidence/invite-auto-start-${testInfo.project.name}.png`,
        });
    const spectator = await third.newPage();
    await join(spectator, code);
    await expect(spectator.getByRole("status")).toContainText("đủ hai người");
    for (let ply = 0; ply < 10; ply++) {
      const color = ply % 2 === 0 ? "w" : "b";
      const candidate = await gameFrame(page)
        .locator(".player")
        .last()
        .getAttribute("data-color");
      const actor = candidate === color ? page : other;
      const board = gameFrame(actor).locator(".board");
      const role = ply % 2 === 0 ? "Trắng" : "Đen";
      const from = (ply % 2 === 0 ? 8 : 48) + Math.floor(ply / 2);
      await board.locator(`[data-square="${from}"]`).click();
      const targets = board.getByRole("button", { name: /đích hợp lệ/ });
      if ((await targets.count()) === 0) {
        for (const option of await board
          .getByRole("button", { name: new RegExp(role + "$") })
          .all()) {
          await option.click();
          if (await targets.count()) break;
        }
      }
      await targets.first().click();
      if (ply === 0)
        await expect(gameFrame(actor).locator(".clock").last()).toHaveText(
          "10:15",
        );
      for (const client of [page, other])
        await expect(
          gameFrame(client)
            .getByRole("list", { name: "Lịch sử nước đi" })
            .locator(".move-entry"),
        ).toHaveCount(ply + 1);
      const pieces = (client: Page) =>
        gameFrame(client)
          .locator(".square")
          .evaluateAll((nodes) =>
            nodes
              .map((node) => ({
                square: node.getAttribute("data-square"),
                sprite: node.querySelector("img")?.getAttribute("src"),
              }))
              .sort((a, b) => Number(a.square) - Number(b.square)),
          );
      expect(await pieces(page)).toEqual(await pieces(other));
    }
    const record = gameFrame(page).locator(".move-record");
    await expect(record.locator(".move-row")).toHaveCount(5);
    await expect(gameFrame(page).locator(".move-actions button")).toHaveCount(
      3,
    );
    const panel = gameFrame(page);
    await panel.getByRole("button", { name: "Về đầu ván" }).click();
    await expect(panel.locator(".square img[src$='-A.svg']")).toHaveCount(30);
    await panel.getByRole("button", { name: "Về cuối ván" }).click();
    await expect(record.locator('[aria-current="step"]')).toHaveCount(1);
    await panel.getByRole("button", { name: "Sao chép link" }).click();
    await expect(
      panel.getByRole("status").filter({ hasText: "Đã sao chép liên kết." }),
    ).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute(
      "data-copied",
      new RegExp(`code=${code}$`),
    );
    const startingSquares = await Promise.all(
      [page, other].map((player) =>
        gameFrame(player)
          .locator(".square")
          .first()
          .getAttribute("data-square"),
      ),
    );
    expect(startingSquares.sort()).toEqual(["56", "7"]);
    await record.screenshot({ path: testInfo.outputPath("move-record.png") });
    await chatButton(gameFrame(page)).click();
    const chat = panel.getByRole("region", { name: "Trò chuyện" });
    await expect(chat).toBeVisible();
    const placement = await chat.evaluate((element) => ({
      position:
        element.ownerDocument.defaultView!.getComputedStyle(element).position,
      wide: element.ownerDocument.defaultView!.innerWidth >= 1024,
      viewportHeight: element.ownerDocument.defaultView!.innerHeight,
    }));
    expect(placement.position).toBe(placement.wide ? "static" : "fixed");
    if (!placement.wide) {
      const offset = await chat.evaluate((element) => {
        const outer = element.ownerDocument.defaultView!.parent;
        const viewport = outer.visualViewport!;
        Object.defineProperty(viewport, "height", {
          configurable: true,
          value: outer.innerHeight - viewport.offsetTop - 220,
        });
        try {
          viewport.dispatchEvent(new Event("resize"));
          return {
            value:
              element.ownerDocument.documentElement.style.getPropertyValue(
                "--chat-keyboard",
              ),
            height: element.getBoundingClientRect().height,
          };
        } finally {
          Reflect.deleteProperty(viewport, "height");
          viewport.dispatchEvent(new Event("resize"));
        }
      });
      expect(offset.value).toBe("220px");
      expect(offset.height).toBeCloseTo(placement.viewportHeight - 220, 0);
    }
    await expect(chat.getByRole("textbox")).not.toBeFocused();
    await chat.getByRole("textbox").fill("a".repeat(201));
    await expect(chat.getByRole("button", { name: "Gửi" })).toBeDisabled();
    await gameFrame(page)
      .getByRole("textbox", { name: "Tin nhắn" })
      .fill("<b>Xin chào</b>");
    await gameFrame(page)
      .getByRole("button", { name: "Gửi", exact: true })
      .click();
    await chatButton(gameFrame(other), true).click();
    await expect(gameFrame(other).getByText(/<b>Xin chào<\/b>/)).toBeVisible();
    expect(await gameFrame(other).locator("li b").count()).toBe(0);
    const otherChat = gameFrame(other).getByRole("region", {
      name: "Trò chuyện",
    });
    await expect(otherChat.getByText(/Xin chào/)).toBeVisible();
    await expect(chat.locator(".chat-emojis button")).toHaveCount(40);
    await expect(
      chat.locator(".chat-emojis").getByRole("button", { name: "🎉" }),
    ).toBeAttached();
    await chat.getByRole("button", { name: "😎", exact: true }).click();
    await expect(otherChat.locator("li").filter({ hasText: "😎" })).toHaveCount(
      1,
    );
    await expect(
      otherChat.getByRole("button", { name: "Ẩn tin nhắn" }),
    ).toHaveCount(0);
    await expect(
      otherChat.getByRole("button", { name: "Đóng chat" }),
    ).toHaveText("");
    const white =
      (await gameFrame(page)
        .locator("#game-player .player")
        .getAttribute("data-color")) === "w"
        ? page
        : other;
    const black = white === page ? other : page;
    const whiteChat = gameFrame(white).getByRole("region", {
      name: "Trò chuyện",
    });
    const blackChat = gameFrame(black).getByRole("region", {
      name: "Trò chuyện",
    });
    await expect(
      whiteChat.getByRole("button", { name: "Đến lượt bạn" }),
    ).toBeVisible();
    await expect(
      blackChat.getByRole("button", { name: "Đến lượt bạn" }),
    ).toHaveCount(0);
    await whiteChat.getByRole("button", { name: "Đến lượt bạn" }).click();
    await expect(
      gameFrame(white).getByRole("region", { name: "Trò chuyện" }),
    ).toHaveCount(0);
    await expect(
      placement.wide
        ? gameFrame(white).getByRole("tab", { name: "Nước đi" })
        : chatButton(gameFrame(white)),
    ).toBeFocused();
    await chatButton(gameFrame(white)).click();
    await expect(
      gameFrame(white).getByRole("region", { name: "Trò chuyện" }),
    ).toBeVisible();
    await otherChat.getByRole("button", { name: "Đóng chat" }).click();
    await expect(
      placement.wide
        ? gameFrame(other).getByRole("tab", { name: "Nước đi" })
        : chatButton(gameFrame(other)),
    ).toBeFocused();
    await chat.screenshot({ path: testInfo.outputPath("match-chat.png") });
    await chat.getByRole("button", { name: "Đóng chat" }).click();
    await other.reload();
    await expect(
      gameFrame(other)
        .getByRole("list", { name: "Lịch sử nước đi" })
        .locator(".move-entry"),
    ).toHaveCount(10);
    await gameFrame(other).getByLabel(/^Chat/).click();
    await expect(otherChat.getByText(/Xin chào/)).toBeVisible();
    await otherChat
      .getByRole("button", { name: "🙂", exact: true })
      .evaluate((button) => {
        for (let count = 0; count < 6; count++)
          (button as HTMLButtonElement).click();
      });
    await expect(otherChat.locator("li").filter({ hasText: "🙂" })).toHaveCount(
      5,
    );
    await expect(otherChat.getByRole("alert")).toBeVisible();
    await expect(otherChat.getByRole("alert")).toContainText(
      "Bạn gửi tin quá nhanh.",
    );
    await expect(gameFrame(other).getByRole("alert")).toHaveCount(1);
    const history = otherChat.locator(".history");
    await expect
      .poll(() =>
        history.evaluate(
          (node) => node.scrollHeight - node.scrollTop - node.clientHeight,
        ),
      )
      .toBeLessThanOrEqual(2);
    await gameFrame(page)
      .getByRole("button", { name: "Tặng đối thủ 15 giây" })
      .click();
    await gameFrame(page)
      .getByRole("button", { name: "Đầu hàng", exact: true })
      .click();
    await gameFrame(page)
      .getByRole("button", { name: "Xác nhận", exact: true })
      .click();
    await expect(
      gameFrame(other).getByRole("region", { name: "Trò chuyện" }),
    ).toHaveCount(0);
    await expect(
      gameFrame(other).getByRole("dialog", { name: "Kết quả ván đấu" }),
    ).toBeVisible();
    await expect(
      gameFrame(other).getByRole("button", { name: "Tái đấu" }),
    ).toBeVisible();
    await panel
      .locator(".hc-result")
      .getByRole("button", { name: "Xem lại", exact: true })
      .click();
    const analysis = panel.getByRole("region", {
      name: "Xem lại",
      exact: true,
    });
    await expect(analysis.locator("footer")).toHaveCount(0);
    await analysis.getByRole("button", { name: "Về đầu ván" }).click();
    await panel.locator('[data-square="1"]').click();
    await panel
      .getByRole("button", { name: /^c3, ô trống, đích hợp lệ/ })
      .click();
    await expect(panel.locator('[data-square="18"]')).toHaveAccessibleName(
      /Trắng/,
    );
    await expect(analysis.locator(".move-entry")).toHaveCount(10);
    await expect(gameFrame(other).locator(".move-entry")).toHaveCount(10);
    await gameFrame(page).getByRole("link", { name: "Thoát xem lại" }).click();
    await expect(analysis).toHaveCount(0);
    await gameFrame(page).getByRole("button", { name: "Tái đấu" }).click();
    await expect(
      gameFrame(page).getByRole("button", { name: "Tái đấu" }),
    ).toBeDisabled();
    await gameFrame(other).getByRole("button", { name: "Tái đấu" }).click();
    await expect(
      gameFrame(page).locator(".square img[src$='-A.svg']"),
    ).toHaveCount(30);
    await chatButton(panel).click();
    await expect(chat.getByText(/Xin chào/)).toHaveCount(0);
    await chat.getByRole("button", { name: "Đóng chat" }).click();
    await expect(
      gameFrame(page).getByRole("list", { name: "Lịch sử nước đi" }),
    ).toHaveCount(0);
    await expect(gameFrame(page).getByText(/<b>Xin chào<\/b>/)).toHaveCount(0);
    await gameFrame(other).getByRole("link", { name: "Quay lại sảnh" }).click();
    await expect(gameFrame(page).locator(".board")).toBeVisible();
  } finally {
    await second.close();
    await third.close();
  }
});

test("Nước đi online giữ vị trí quân khi xác nhận đến giữa hoạt ảnh", async ({
  page,
  browser,
  hasTouch,
}, info) => {
  const other = await browser.newContext();
  const guest = await other.newPage();
  let release!: () => void;
  const hold = new Promise<void>((resolve) => (release = resolve));
  try {
    for (const player of [page, guest])
      await player.routeWebSocket(/\/ws\/rooms\//, (socket) => {
        const server = socket.connectToServer();
        server.onMessage(async (message) => {
          if (typeof message === "string" && JSON.parse(message).type === "ack")
            await hold;
          socket.send(message);
        });
      });
    await online(page);
    await create(page);
    await join(guest, await codeOf(page));
    const owner = gameFrame(page);
    const ownerIsWhite =
      (await owner.locator(".player").last().getAttribute("data-color")) ===
      "w";
    const white = ownerIsWhite ? owner : gameFrame(guest);
    const black = ownerIsWhite ? gameFrame(guest) : owner;
    const square = (index: number) => white.locator(`[data-square="${index}"]`);
    const destination = square(18);
    await destination.evaluate((element) => {
      const animate =
        element.ownerDocument.defaultView!.Element.prototype.animate;
      element.ownerDocument.defaultView!.Element.prototype.animate = function (
        frames,
        options,
      ) {
        const animation = animate.call(this, frames, options);
        if (this.parentElement === element) {
          if (
            this.tagName === "IMG" &&
            this.getAttribute("src")?.endsWith("-A.svg")
          ) {
            animation.pause();
            animation.currentTime = 40;
          } else if (this.tagName === "SPAN" && Array.isArray(frames)) {
            element.setAttribute(
              "data-reveal-start",
              String(frames[0].transform),
            );
          }
        }
        return animation;
      };
    });
    for (const cell of [square(1), destination]) {
      if (hasTouch) await cell.tap();
      else await cell.click();
    }
    await expect(destination.locator("img")).toHaveAttribute("src", /-A\.svg$/);
    await expect(black.locator(".move-entry")).toHaveCount(1);
    await expect(white.locator(".move-entry")).toHaveCount(0);
    const position = await destination.locator("img").evaluate((image) => {
      return image.ownerDocument.defaultView!.getComputedStyle(image).transform;
    });
    expect(position).toMatch(/^matrix/);
    release();
    await expect(white.locator(".move-entry")).toHaveCount(1);
    await expect(destination).toHaveAttribute("data-reveal-start", position);
    await info.attach("Vị trí trước và sau xác nhận", {
      body: JSON.stringify({
        before: position,
        reveal: await destination.getAttribute("data-reveal-start"),
      }),
      contentType: "application/json",
    });
  } finally {
    release();
    await other.close();
  }
});

test("Hủy nước đi trước và xem quân đã ăn theo từng bên", async ({
  page,
  browser,
  hasTouch,
}, info) => {
  const second = await browser.newContext();
  try {
    const other = await second.newPage();
    const longName = "Nguyễn Phúc Hoàng Minh Quang An";
    for (const player of [page, other]) {
      if (hasTouch) {
        await player.setViewportSize({ width: 375, height: 667 });
        await player.routeWebSocket(/\/ws\/rooms\//, (socket) => {
          const server = socket.connectToServer();
          server.onMessage((message) => {
            if (typeof message !== "string") return socket.send(message);
            const packet = JSON.parse(message);
            const snapshot = (
              packet.type === "snapshot" ? packet : packet.snapshot
            ) as Snapshot | undefined;
            if (snapshot?.game) snapshot.game.players.w = longName;
            socket.send(JSON.stringify(packet));
          });
        });
      }
      await player.route("**/api/me", async (route) => {
        const response = await route.fetch();
        if (!response.ok()) return route.fulfill({ response });
        const profile = await response.json();
        await route.fulfill({ response, json: { ...profile, skin_id: "B" } });
      });
    }
    await online(page);
    await create(page);
    await other.goto(`/join?code=${await codeOf(page)}`);
    const room = await page.evaluate(() =>
      sessionStorage.getItem("hidden-chess-room"),
    );
    await expect(gameFrame(page).locator(".board")).toBeVisible();
    expect(
      (await page.request.post(`/__fixture/rooms/${room}/captures`)).ok(),
    ).toBe(true);
    await Promise.all([page.reload(), other.reload()]);

    const owner = gameFrame(page);
    const guest = gameFrame(other);
    await expect(owner.locator(".player").last()).toBeVisible();
    const whitePage =
      (await owner.locator(".player").last().getAttribute("data-color")) === "w"
        ? page
        : other;
    const blackPage = whitePage === page ? other : page;
    const white = whitePage === page ? owner : guest;
    const black = whitePage === page ? guest : owner;
    const activate = (control: ReturnType<typeof owner.locator>) =>
      hasTouch ? control.tap() : control.click();
    const square = (game: typeof owner, index: number) =>
      game.locator(`[data-square="${index}"]`);
    const play = async (game: typeof owner, from: number, to: number) => {
      await activate(square(game, from));
      await expect(square(game, to)).toHaveAccessibleName(
        /đích (hợp lệ|nước đi trước)/,
      );
      await activate(square(game, to));
    };

    if (hasTouch) await play(black, 57, 42);
    else await square(black, 57).dragTo(square(black, 42));
    await expect(black.locator(".premove-to")).toHaveCount(1);
    if (hasTouch) {
      await activate(black.getByRole("button", { name: "Bỏ nước đi trước" }));
    } else {
      await square(black, 40).click({ button: "right" });
    }
    await expect(black.locator(".premove-to")).toHaveCount(0);

    await play(black, 57, 42);
    await expect(black.locator(".premove-to")).toHaveCount(1);
    await activate(square(black, 57));
    await expect(black.locator(".premove-to")).toHaveCount(0);
    await expect(square(black, 57)).toHaveAttribute("aria-pressed", "false");

    if (process.env.HC_PREMOVE_EVIDENCE)
      await blackPage.screenshot({
        path: info.outputPath("premove-cancelled.png"),
      });

    await play(white, 1, 18);
    await expect(black.locator(".move-entry")).toHaveCount(1);
    await play(black, 48, 40);
    await expect(white.locator(".move-entry")).toHaveCount(2);
    await play(white, 18, 50);

    const captured = (game: typeof owner) =>
      game.getByRole("group", { name: "Quân đã ăn" });
    await expect(
      captured(white).getByRole("img", { name: "Tốt" }),
    ).toBeVisible();
    await expect(
      captured(black).getByRole("img", { name: "Quân úp" }),
    ).toBeVisible();
    await expect(
      black.getByRole("button", { name: /c3×c7.*bắt quân úp/ }),
    ).toBeVisible();

    await play(black, 40, 32);
    await expect(white.locator(".move-entry")).toHaveCount(4);
    await play(white, 50, 51);
    const pawn = captured(white).getByRole("img", { name: "Tốt ×2" });
    await expect(pawn).toHaveText("×2");
    await expect(pawn.locator("img")).toHaveAttribute("src", /b-P\.svg$/);
    const masks = captured(black).getByRole("img", { name: "Quân úp ×2" });
    await expect(masks).toHaveText("×2");
    await expect(masks.locator("img")).toHaveAttribute("src", /b-B\.svg$/);
    const maskBox = (await masks.locator("img").boundingBox())!;
    expect(maskBox.width).toBe(hasTouch ? 20 : 26);
    expect(maskBox.height).toBe(hasTouch ? 20 : 26);
    const countStyle = await masks.locator("small").evaluate((count) => ({
      fontSize: parseFloat(getComputedStyle(count).fontSize),
      position: getComputedStyle(count).position,
    }));
    expect(countStyle.fontSize).toBeGreaterThanOrEqual(12);
    expect(countStyle.position).not.toBe("absolute");
    const countBox = (await masks.locator("small").boundingBox())!;
    expect(countBox.x).toBeGreaterThanOrEqual(maskBox.x + maskBox.width);
    await expect(captured(white)).toHaveCSS("flex-wrap", "nowrap");
    if (hasTouch) {
      const name = black.getByText(longName, { exact: true });
      await expect(name).toBeVisible();
      const metrics = await name.evaluate((node) => ({
        fits: node.scrollWidth <= node.clientWidth,
        overflow: getComputedStyle(node).overflow,
        pageHeight: node.ownerDocument.documentElement.scrollHeight,
      }));
      expect(metrics).toEqual({
        fits: true,
        overflow: "visible",
        pageHeight: 667,
      });
    }

    await activate(white.getByRole("button", { name: "Nước trước" }));
    await expect(
      captured(white).getByRole("img", { name: "Tốt", exact: true }),
    ).toBeVisible();
    await activate(white.getByRole("button", { name: "Về cuối ván" }));
    await expect(pawn).toBeVisible();

    if (!hasTouch) {
      const seat = white.locator("#game-player");
      const seatBox = (await seat.boundingBox())!;
      const clockBox = (await seat.locator(".clock").boundingBox())!;
      const detail = seat.locator(".player-detail");
      const detailBox = (await detail.boundingBox())!;
      const tray = (await captured(white).boundingBox())!;
      expect(detailBox.x).toBeCloseTo(seatBox.x, 0);
      expect(detailBox.width).toBeCloseTo(seatBox.width, 0);
      expect(detailBox.y).toBeGreaterThanOrEqual(
        clockBox.y + clockBox.height - 1,
      );
      expect(detailBox.x + detailBox.width).toBeGreaterThanOrEqual(
        clockBox.x + clockBox.width,
      );
      expect(tray.x).toBeGreaterThanOrEqual(detailBox.x);
      expect(tray.x + tray.width).toBeLessThanOrEqual(
        detailBox.x + detailBox.width,
      );
    }

    if (process.env.HC_EVIDENCE) {
      await black.locator(".board").evaluate((board) => {
        board.ownerDocument.defaultView?.scrollTo({
          top: 0,
          behavior: "instant",
        });
      });
      await blackPage.screenshot({
        path: info.outputPath("grouped-captures.png"),
      });
    }

    await activate(
      black.getByRole("button", { name: "Đầu hàng", exact: true }),
    );
    await activate(
      black.getByRole("button", { name: "Xác nhận", exact: true }),
    );
    const list = async () =>
      (await whitePage.request.get("/api/me/games")).json();
    await expect.poll(async () => (await list())[0]?.id).toBeTruthy();
    const [{ id }] = await list();
    for (const [player, kind] of [
      [whitePage, "P"],
      [blackPage, null],
    ] as const) {
      const record = await (
        await player.request.get(`/api/games/${id}`)
      ).json();
      expect(
        JSON.parse(record.public_replay).history.at(-1).captured.kind,
      ).toBe(kind);
    }
  } finally {
    await second.close();
  }
});

test("P07 · nước đi trước tự chạy khi tới lượt", async ({ page, browser }) => {
  const second = await browser.newContext();
  const other = await second.newPage();
  try {
    await online(page);
    await create(page);
    const code = await codeOf(page);
    await other.goto(`/join?code=${code}`);
    for (const player of [page, other])
      await expect(gameFrame(player).locator(".square")).toHaveCount(64);
    const isWhite = async (player: Page) =>
      (await gameFrame(player)
        .locator(".player")
        .last()
        .getAttribute("data-color")) === "w";
    const white = (await isWhite(page)) ? page : other;
    const black = white === page ? other : page;
    await gameFrame(black).locator('[data-square="57"]').click();
    await gameFrame(black)
      .getByRole("button", { name: /^c6, ô trống, đích nước đi trước/ })
      .click();
    await expect(gameFrame(black).locator(".square.premove-from")).toHaveCount(
      1,
    );
    await expect(gameFrame(black).locator(".square.premove-to")).toHaveCount(1);
    await expect(gameFrame(black).locator(".square-note")).toHaveText(
      "Nước đi trước: b8 → c6",
    );
    // Simulate a slow connection without delaying the local move preview.
    await white.evaluate(() => {
      const send = WebSocket.prototype.send;
      let rejectFirst = true;
      WebSocket.prototype.send = function (data) {
        if (typeof data === "string" && JSON.parse(data).type === "move") {
          const move = JSON.parse(data);
          if (rejectFirst) move.expectedRev += 1;
          const delay = rejectFirst ? 100 : 500;
          rejectFirst = false;
          setTimeout(() => send.call(this, JSON.stringify(move)), delay);
        } else send.call(this, data);
      };
    });
    await gameFrame(white).locator('[data-square="1"]').click();
    await gameFrame(white).locator('[data-square="18"]').click();
    await expect(gameFrame(white).getByRole("alert")).toBeVisible();
    await expect(gameFrame(white).locator('[data-square="1"] img')).toHaveCount(
      1,
    );
    await expect(
      gameFrame(white).locator('[data-square="18"] img'),
    ).toHaveCount(0);
    const whiteBoard = gameFrame(white).locator(".board");
    await whiteBoard.evaluate((board) => {
      const { Element } = board.ownerDocument.defaultView!;
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (frames, options) {
        if (
          this.matches('[data-square="18"] img') &&
          JSON.stringify(frames).includes("rotateY")
        )
          board.setAttribute(
            "data-reveal-delay",
            String((options as KeyframeAnimationOptions).delay),
          );
        return animate.call(this, frames, options);
      };
      board.addEventListener("animationstart", (event) => {
        const animation = event as AnimationEvent;
        if (animation.animationName === "queen-strike-land")
          board.setAttribute(
            "data-reveal-delay",
            String(Math.round(-animation.elapsedTime * 1000)),
          );
      });
    });
    await gameFrame(white).locator('[data-square="1"]').click();
    await gameFrame(white)
      .getByRole("button", { name: /^c3, ô trống, đích hợp lệ/ })
      .click();
    await expect(
      gameFrame(white).locator('[data-square="18"] img'),
    ).toHaveAttribute("src", /-A.svg$/, { timeout: 350 });
    await expect(gameFrame(white).locator(".move-entry")).toHaveCount(0);
    for (const player of [page, other])
      await expect(
        gameFrame(player)
          .getByRole("list", { name: "Lịch sử nước đi" })
          .locator(".move-entry"),
      ).toHaveCount(2);
    await expect(gameFrame(black).locator(".square.premove-from")).toHaveCount(
      0,
    );
    await expect(whiteBoard).toHaveAttribute("data-reveal-delay", /^(40|-70)$/);
  } finally {
    await second.close();
  }
});

test("N02–N03, R01 · tài khoản test, hồ sơ và chốt Elo hai bên", async ({
  page,
  browser,
}, info) => {
  const context = await browser.newContext();
  const other = await context.newPage();
  try {
    await page.route(
      "**/api/me/ratings",
      (route) => route.fulfill({ json: [] }),
      {
        times: 1,
      },
    );
    await profile(page, "Linh");
    const chart = page.locator(".rating-chart");
    await expect(chart.locator("footer")).toHaveCount(0);
    await expect(chart.locator("polyline")).toHaveCount(3);
    await chart.getByRole("button", { name: "30 ngày" }).click();
    await expect(chart.locator("footer")).toHaveCount(0);
    await profile(other, "Minh");
    const bad = await page.request.patch("/api/me", {
      data: { rating: 2000 },
      headers: { origin: new URL(page.url()).origin },
    });
    expect(bad.status()).toBe(400);
    const beforeW = (await (await page.request.get("/api/me")).json())
      .rating as number;
    const beforeB = (await (await other.request.get("/api/me")).json())
      .rating as number;
    await expect(page.locator("#profile-settings")).toHaveCount(0);
    await page.getByRole("link", { name: "Chỉnh sửa hồ sơ" }).click();
    await expect(page).toHaveURL(/\?view=edit-profile$/);
    expect(page.context().pages()).toHaveLength(1);
    await expect(
      page.getByRole("heading", { name: "Chỉnh sửa hồ sơ" }),
    ).toBeVisible();
    await page
      .getByRole("combobox", { name: "Nền", exact: true })
      .selectOption("midnight");
    await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
    await expect(page.getByText("Đã lưu hồ sơ.")).toBeVisible();
    if (process.env.HC_EVIDENCE)
      await page.screenshot({
        path: `docs/evidence/profile-editor-${info.project.name}.png`,
        fullPage: true,
      });
    await page.getByRole("link", { name: "Về hồ sơ" }).click();
    await expect(page).toHaveURL(/\?view=account$/);
    await expect(page.locator(".shell")).toHaveAttribute(
      "data-background",
      "midnight",
    );
    await online(page);
    await home(page)
      .getByRole("radio", { name: /^3\+2,/ })
      .click();
    await home(page)
      .getByRole("radio", { name: /Xếp hạng/i })
      .click();
    await create(page);
    const code = await codeOf(page);
    await join(other, code);
    await expect(gameFrame(page).locator(".square")).toHaveCount(64);
    await gameFrame(page)
      .getByRole("button", { name: "Đầu hàng", exact: true })
      .click();
    await gameFrame(page)
      .getByRole("button", { name: "Xác nhận", exact: true })
      .click();
    await expect
      .poll(
        async () => (await (await page.request.get("/api/me")).json()).rating,
      )
      .toBeLessThan(beforeW);
    const afterW = (await (await page.request.get("/api/me")).json())
      .rating as number;
    const afterB = (await (await other.request.get("/api/me")).json())
      .rating as number;
    expect(afterW + afterB).toBe(beforeW + beforeB);
    await page.goto("/?view=account");
    const row = page.locator(".past-game").first();
    await expect(row).toContainText("Minh");
    await expect(row.locator(".past-duration")).toHaveText("3+2");
    await expect(row.locator(".past-result")).toHaveAttribute(
      "data-result",
      "loss",
    );
    await expect(row.locator(".past-result-label")).toHaveText("Thua");
    await expect(row.locator(".past-result-label")).toBeVisible();
    await expect(row.locator(".past-result small")).toHaveText(
      `${afterW - beforeW} Elo`,
    );
    const opponentRow = row.locator(".past-player");
    await expect(opponentRow).toHaveCount(1);
    await expect(opponentRow).toContainText("Minh");
    await expect(row).not.toContainText("Linh");
    await expect(opponentRow.locator("i")).toHaveAttribute(
      "aria-label",
      /^(Trắng|Đen)$/,
    );
    await expect(opponentRow.locator("i")).toHaveAttribute(
      "title",
      /^(Trắng|Đen)$/,
    );
    await expect(chart.getByRole("img")).toHaveAccessibleName(
      new RegExp(`Chớp ${afterW} Elo`),
    );
    await expect(chart.getByText("điểm trong kỳ")).toHaveCount(0);
    await page.getByRole("button", { name: "30 ngày" }).click();
    await expect(chart.getByRole("img")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (process.env.HC_EVIDENCE)
      await page.screenshot({
        path: `docs/evidence/history-time-control-${info.project.name}.png`,
        fullPage: true,
      });
    await page.route(
      "**/api/me/games",
      async (route) => {
        const response = await route.fetch();
        const games = await response.json();
        games[0].initial_ms = null;
        games[0].increment_ms = null;
        await route.fulfill({ response, json: games });
      },
      { times: 1 },
    );
    await page.reload();
    await expect(row).toContainText("Minh");
    await expect(row.locator(".past-duration")).toHaveCount(0);
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect
      .poll(async () => (await page.request.get("/api/me")).status())
      .toBe(401);
  } finally {
    await context.close();
  }
});

test("Thanh điều hướng chung từ Hồ sơ qua Sảnh và Bộ sưu tập", async ({
  page,
}, info) => {
  await profile(page, "Linh");
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  const labels = ["Sảnh", "Xếp hạng", "Bộ sưu tập", "Hồ sơ"];
  await expect(nav.getByRole("button")).toHaveText(labels);
  await expect(nav.locator("[aria-current]")).toHaveText("Hồ sơ");
  await expect(page.getByRole("button", { name: "30 ngày" })).toBeVisible();
  if (info.project.name !== "mobile") {
    const content = page.locator(".studio-content");
    const label = nav.getByRole("button", { name: "Sảnh" }).locator("span");
    await expect(nav).toHaveCSS("width", "72px");
    await expect(label).toHaveCSS("opacity", "0");
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const before = await content.boundingBox();
    await nav.hover();
    await expect(nav).toHaveCSS("width", "208px");
    await expect(label).toHaveCSS("opacity", "1");
    expect(await content.boundingBox()).toEqual(before);
    if (process.env.HC_EVIDENCE)
      await page.screenshot({
        path: `docs/evidence/nav-hover-${info.project.name}.png`,
      });
    await page.mouse.move(500, 200);
    await expect(nav).toHaveCSS("width", "72px");
    expect(await content.boundingBox()).toEqual(before);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/nav-rest-${info.project.name}.png`,
    });
  const back = nav.getByRole("button", { name: "Sảnh" });
  if (info.project.name === "mobile") await back.tap();
  else await back.click();
  await expect(page.locator('iframe[title="Sảnh MaskChess"]')).toBeVisible();
  const lobbyNav = home(page).getByRole("navigation", {
    name: "Điều hướng chính",
  });
  await expect(lobbyNav.getByRole("button")).toHaveText(labels);
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/nav-rest-lobby-${info.project.name}.png`,
    });
  await lobbyNav.getByRole("button", { name: "Bộ sưu tập" }).click();
  const galleryNav = collection(page).getByRole("navigation", {
    name: "Điều hướng chính",
  });
  await expect(galleryNav.getByRole("button")).toHaveText(labels);
  await expect(galleryNav.locator("[aria-current]")).toHaveText("Bộ sưu tập");
  await galleryNav.getByRole("button", { name: "Hồ sơ" }).click();
  await expect(nav).toBeVisible();
});

test("R06 · skin đã mở giữ qua đăng nhập ở phiên khác", async ({
  page,
  browser,
}) => {
  const context = await browser.newContext();
  const other = await context.newPage();
  try {
    await profile(page, "An");
    expect(
      (
        await page.request.patch("/api/me", {
          data: { skinId: "A" },
          headers: { origin: new URL(page.url()).origin },
        })
      ).ok(),
    ).toBe(true);
    expect((await page.request.post("/__fixture/skin")).status()).toBe(204);
    await page.getByRole("button", { name: "Bộ sưu tập" }).click();
    const gallery = collection(page);
    for (const [skin, target] of [
      ["phantom", 10],
      ["hybrid", 15],
      ["masquerade", 20],
      ["mystery", 25],
    ] as const) {
      await expect(gallery.locator(`[data-skin-card="${skin}"]`)).toContainText(
        `/ ${target} ván`,
      );
    }
    const shadowImages = gallery.locator('[data-skin-card="shadow"] img');
    await expect(shadowImages).toHaveCount(2);
    await expect(shadowImages.first()).toHaveAttribute(
      "src",
      "/pieces/w-B.svg",
    );
    await expect(shadowImages.last()).toHaveAttribute("src", "/pieces/b-B.svg");
    await gallery.locator('[data-skin-card="shadow"]').click();
    await gallery.locator('[data-equip-btn="shadow"]:visible').click();
    await expect
      .poll(
        async () => (await (await page.request.get("/api/me")).json()).skin_id,
      )
      .toBe("B");
    await profile(other, "An");
    await other.getByRole("button", { name: "Sảnh" }).click();
    await home(other)
      .getByRole("button", { name: /Chơi chung máy/ })
      .click();
    await other.getByRole("button", { name: "Vào bàn" }).click();
    await expect(
      gameFrame(other).locator(".square img[src$='-B.svg']"),
    ).toHaveCount(30);
    await expect(
      gameFrame(other).locator('[data-color="w"] .clock.active'),
    ).toBeVisible();
    await gameFrame(other)
      .getByRole("button", { name: /^b1, quân úp/ })
      .click();
    await expect(
      gameFrame(other)
        .locator(".board")
        .getByRole("button", { name: /đích hợp lệ/ }),
    ).toHaveCount(2);
  } finally {
    await context.close();
  }
});

test("Đặt lại mặc định trả bộ quân về Joker", async ({ page }) => {
  await profile(page, "Minh");
  const headers = { origin: new URL(page.url()).origin };
  expect(
    (await page.request.post("/__fixture/skin", { headers })).status(),
  ).toBe(204);
  expect(
    (
      await page.request.patch("/api/me", { data: { skinId: "B" }, headers })
    ).ok(),
  ).toBe(true);
  await page.getByRole("button", { name: "Bộ sưu tập" }).click();
  const gallery = collection(page);
  const preview = gallery.locator(
    "#desktop-preview-panel:visible, #mobile-preview-content:visible",
  );
  await expect(
    gallery.locator('[data-skin-card="shadow"] [data-equipped-badge]'),
  ).toBeVisible();
  await gallery.locator('[data-skin-card="joker"]').click();
  await expect(
    preview.getByRole("button", { name: "Dùng bộ này", exact: true }),
  ).toBeVisible();
  await expect(gallery.locator("[data-reset-default]:visible")).toHaveCount(0);
  const close = gallery.getByRole("button", { name: "Đóng xem trước" });
  if (await close.isVisible()) await close.click();
  await gallery.locator('[data-skin-card="shadow"]').click();
  const reset = gallery.locator("[data-reset-default]:visible");
  await expect(reset).toHaveCount(1);
  await expect(reset).toBeEnabled();
  await reset.click();
  await expect
    .poll(
      async () => (await (await page.request.get("/api/me")).json()).skin_id,
    )
    .toBe("A");
  await expect(
    gallery.locator('[data-skin-card="joker"] [data-equipped-badge]'),
  ).toBeVisible();
  await expect(gallery.locator('[data-skin-card="joker"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(gallery.locator("[data-reset-default]:visible")).toHaveCount(0);
});

test("Hủy ván khi Đen chưa đi nước đầu sau 10 giây", async ({
  page,
  browser,
}, testInfo) => {
  const other = await browser.newContext();
  try {
    const second = await other.newPage();
    await Promise.all([online(page), online(second)]);
    await Promise.all(
      [page, second].map((player) =>
        home(player).getByRole("button", { name: "Ghép trận nhanh" }).click(),
      ),
    );
    const board = gameFrame(page);
    await expect(
      board.getByRole("heading", { name: "Ghép nhanh · 5+0" }),
    ).toBeVisible({ timeout: 12000 });
    await expect(
      board.locator('.player[data-color="w"] .player-detail .opening-clock'),
    ).toHaveText(/^Nước đầu: \d+s$/);
    await expect(board.locator(".player-timer .opening-clock")).toHaveCount(0);
    await expect(board.locator(".clock")).toHaveText(["5:00", "5:00"]);
    const isWhite = await board
      .getByRole("button", { name: /^a1,/ })
      .evaluate(
        (square) =>
          Array.from(square.parentElement!.children).indexOf(square) === 56,
      );
    const white = gameFrame(isWhite ? page : second);
    await white.getByRole("button", { name: /^b1, quân úp/ }).click();
    await white.getByRole("button", { name: /^c3,.*đích hợp lệ/ }).click();
    await expect(board.locator('[data-color="b"] .clock.active')).toBeVisible();
    const firstMove = Date.now();
    await expect(board.locator(".clock")).toHaveText(["5:00", "5:00"]);
    await expect(
      board.locator('.player[data-color="b"] .player-detail .opening-clock'),
    ).toHaveText(/^Nước đầu: \d+s$/);
    await expect(
      board.locator('.player[data-color="w"] .opening-clock'),
    ).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath("opening-countdown.png"),
    });
    const canceled = "Hủy ván vì quá 10 giây chưa đi nước đầu.";
    await expect(
      board.getByRole("status").filter({ hasText: canceled }),
    ).toBeVisible({ timeout: 15000 });
    expect(Date.now() - firstMove).toBeGreaterThanOrEqual(9000);
    await expect(
      gameFrame(second).getByRole("status").filter({ hasText: canceled }),
    ).toBeVisible();
    await expect(board.locator(".clock")).toHaveText(["5:00", "5:00"]);
    await page.reload();
    await expect(
      board.getByRole("status").filter({ hasText: canceled }),
    ).toBeVisible();
  } finally {
    await other.close();
  }
});

test("Ghép nhanh xếp hạng với bot cập nhật D1", async ({ page }, info) => {
  await profile(page, "An");
  const before = await (await page.request.get("/api/me")).json();
  await page.goto("/");
  await home(page)
    .getByRole("radio", { name: /Xếp hạng/i })
    .click();
  await home(page).getByRole("button", { name: "Ghép trận nhanh" }).click();
  const game = gameFrame(page);
  await expect(
    game.getByRole("heading", { name: "Ghép nhanh · 5+0" }),
  ).toBeVisible({ timeout: 12000 });
  await expect(game.locator(".player strong").first()).toHaveText(
    /^[A-Za-z]+(?: \d+)?$/,
  );
  const opponent = await game.locator(".player strong").first().innerText();
  const { entries } = (await (
    await page.request.get("/api/leaderboard?category=blitz")
  ).json()) as {
    entries: { user_id: string; display_name: string; rating: number }[];
  };
  const opponentRating = entries.find(
    (entry) =>
      entry.user_id.startsWith("virtual:") && entry.display_name === opponent,
  )?.rating;
  expect(opponentRating).toBeDefined();
  expect(Math.abs(opponentRating! - before.rating)).toBeLessThanOrEqual(100);
  await expect(game.locator(".player-rating").first()).toHaveText(
    String(opponentRating),
  );
  const ratingAfterLoss = (rating: number) =>
    rating + Math.round(-32 / (1 + 10 ** ((opponentRating! - rating) / 400)));
  await expect(game.locator(".player .clock").last()).toHaveClass(
    "clock active",
  );
  await game.getByRole("button", { name: "Đầu hàng", exact: true }).click();
  await game.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(game.locator(".result-elo-line")).toBeAttached();
  const after = (await (await page.request.get("/api/me")).json()).rating;
  expect(after).toBe(ratingAfterLoss(before.rating));
  await expect(game.locator(".player-rating").last()).toHaveText(String(after));
  await game.getByRole("button", { name: "Tái đấu" }).click();
  await expect(game.locator(".result-elo-line")).toHaveCount(0);
  await expect(game.locator(".player-rating").last()).toHaveText(String(after));
  await expect(game.locator(".player .clock").last()).toHaveClass(
    "clock active",
  );
  await game.getByRole("button", { name: "Đầu hàng", exact: true }).click();
  await game.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(game.locator(".result-elo-line")).toBeAttached();
  const updated = await (await page.request.get("/api/me")).json();
  expect(updated.rating).toBe(ratingAfterLoss(after));
  expect(updated.history_count).toBe(before.history_count + 2);
  expect(updated.ranked_games_count).toBe(before.ranked_games_count + 2);
  expect(updated.games_count).toBe(updated.history_count);
  expect(updated.wins).toBe(before.wins);
  await page.goto("/?view=account");
  const row = page.locator(".past-game").first();
  await expect(row.locator(".past-mode time")).toHaveAttribute(
    "datetime",
    /^\d{4}-/,
  );
  await expect(row.locator(".past-duration")).toHaveText("5+0");
  await expect(row.getByText(opponent, { exact: true })).toBeVisible();
  if (process.env.HC_EVIDENCE) {
    await row.evaluate((element) =>
      element.scrollIntoView({ block: "center" }),
    );
    await row.screenshot({
      path: `docs/evidence/history-time-control-no-increment-${info.project.name}.png`,
    });
  }
  await page.getByRole("button", { name: "Sảnh" }).click();
  await home(page)
    .getByRole("radio", { name: /Giao hữu/i })
    .click();
  await home(page).getByRole("button", { name: "Ghép trận nhanh" }).click();
  await expect(
    game.getByRole("heading", { name: "Ghép nhanh · 5+0", exact: true }),
  ).toBeVisible({ timeout: 12000 });
  await expect(game.locator(".player .clock").last()).toHaveClass(
    "clock active",
  );
  await game.getByRole("button", { name: "Đầu hàng", exact: true }).click();
  await game.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/me")).json()).history_count,
    )
    .toBe(updated.history_count + 1);
  const total = await (await page.request.get("/api/me")).json();
  expect(total.games_count).toBe(total.history_count);
  expect(total.wins).toBe(updated.wins);
  await page.goto("/?view=account");
  await expect(page.locator(".past-games h3 span")).toHaveText(
    `(${updated.history_count + 1})`,
  );
  await expect(page.locator(".profile-stats")).toContainText(
    `Tổng số ván${total.history_count}`,
  );
  await page.getByRole("button", { name: "Sảnh" }).click();
  const stats = home(page).locator("aside article h2 + div");
  await expect(stats.locator(".hc-profile-meta")).toHaveText(
    `Chớp · Elo ${updated.rating}`,
  );
  await expect(stats.locator(".hc-profile-games")).toHaveText(
    `${updated.history_count + 1} ván đã chơi`,
  );
  await expect(home(page).getByText("Ván trên máy")).toHaveCount(0);
  if (process.env.HC_EVIDENCE)
    await home(page)
      .locator("aside article")
      .screenshot({
        path: `docs/evidence/lobby-history-count-${info.project.name}.png`,
      });
  await home(page)
    .getByRole("navigation", { name: "Điều hướng chính" })
    .getByRole("button", { name: "Bộ sưu tập" })
    .click();
  await expect(
    collection(page).locator('[data-skin-card="mystery"]'),
  ).toContainText(`${updated.ranked_games_count} / 25 ván`);
});

test("Ghép nhanh xếp hạng từ chối khách và chốt Elo hai tài khoản", async ({
  page,
  browser,
  hasTouch,
}, info) => {
  const other = await browser.newPage();
  try {
    await Promise.all(
      [page, other].map((player) =>
        player.emulateMedia({ reducedMotion: "reduce" }),
      ),
    );
    if (hasTouch) {
      await Promise.all(
        [page, other].map((player) =>
          player.setViewportSize({ width: 375, height: 667 }),
        ),
      );
    }
    const find = async (player: Page) => {
      await player.goto("/");
      await home(player)
        .getByRole("radio", { name: /Xếp hạng/i })
        .click();
      await home(player)
        .getByRole("button", { name: "Ghép trận nhanh" })
        .click();
    };
    await find(page);
    await expect(
      page.getByText("Đăng nhập để ghép trận xếp hạng."),
    ).toBeVisible();
    await profile(page, "Linh");
    await profile(other, "Minh");
    await Promise.all([find(page), find(other)]);
    for (const [player, names] of [
      [page, ["Minh", "Linh"]],
      [other, ["Linh", "Minh"]],
    ] as const)
      await expect(gameFrame(player).locator(".player strong")).toHaveText(
        names,
      );
    for (const player of [page, other]) {
      await expect(gameFrame(player).locator(".player-avatar")).toHaveCount(2);
      await expect(gameFrame(player).locator(".player-rating")).toHaveCount(2);
    }
    if (process.env.HC_EVIDENCE)
      await gameFrame(page)
        .locator(".player-identity")
        .last()
        .screenshot({
          path: `docs/evidence/player-identity-${info.project.name}.png`,
        });
    const isWhite = await gameFrame(page)
      .getByRole("button", { name: /^a1,/ })
      .evaluate(
        (square) =>
          Array.from(square.parentElement!.children).indexOf(square) === 56,
      );
    const white = gameFrame(isWhite ? page : other);
    const black = gameFrame(isWhite ? other : page);
    await white.locator('[data-square="1"]').click();
    await white.locator('[data-square="18"]').click();
    await expect(black.locator(".move-entry")).toHaveCount(1);
    await black.locator('[data-square="57"]').click();
    await black.locator('[data-square="42"]').click();
    await expect(white.locator(".move-entry")).toHaveCount(2);
    await gameFrame(page)
      .getByRole("button", { name: "Đầu hàng", exact: true })
      .click();
    await gameFrame(page)
      .getByRole("button", { name: "Xác nhận", exact: true })
      .click();
    for (const [player, change] of [
      [page, "loss"],
      [other, "gain"],
    ] as const) {
      const game = gameFrame(player);
      await expect(game.locator(".result-elo-line")).toBeAttached();
      const headline = change === "gain" ? "Bạn thắng!" : "Bạn thua";
      await expect(game.locator(".result-status")).toContainText(headline);
      const result = game.getByRole("region", { name: "Kết quả ván đấu" });
      await expect(result.getByRole("heading")).toHaveText(headline);
      await expect(result.locator(".result-elo-line")).toBeVisible();
      const rematch = result.getByRole("button", {
        name: "Tái đấu",
      });
      await expect(rematch).toBeVisible();
      expect(
        await rematch.evaluate(
          (button) => getComputedStyle(button).backgroundColor,
        ),
      ).toBe("rgb(48, 49, 58)");
      const popup = game.getByRole("dialog", { name: "Kết quả ván đấu" });
      await expect(popup).toBeVisible();
      await popup.getByRole("button", { name: "Đóng kết quả" }).click();
      const boardBox = (await game.locator(".board").boundingBox())!;
      const resultBox = (await result.boundingBox())!;
      expect(
        resultBox.x >= boardBox.x + boardBox.width - 1 ||
          resultBox.y >= boardBox.y + boardBox.height - 1,
      ).toBe(true);
      const nextOpponent = result.getByRole("button", { name: "Đối thủ mới" });
      const review = result.getByRole("button", { name: "Xem lại" });
      const nextBox = (await nextOpponent.boundingBox())!;
      const rematchBox = (await rematch.boundingBox())!;
      const reviewBox = (await review.boundingBox())!;
      expect(nextBox.y + nextBox.height + 8).toBeCloseTo(rematchBox.y, 0);
      expect(rematchBox.y).toBeCloseTo(reviewBox.y, 0);
      expect(rematchBox.x + rematchBox.width + 8).toBeCloseTo(reviewBox.x, 0);
      for (const { width, height } of [nextBox, rematchBox, reviewBox]) {
        expect(width).toBeGreaterThanOrEqual(44);
        expect(height).toBeGreaterThanOrEqual(44);
      }
      expect(
        await nextOpponent.evaluate(
          (button) => getComputedStyle(button).backgroundColor,
        ),
      ).toBe("rgb(201, 151, 255)");
      await expect(result.locator(".result-elo-line")).toHaveText(
        change === "loss" ? /Elo −\d+/ : /Elo \+\d+/,
      );
      await expect(result).toHaveAttribute(
        "data-outcome",
        change === "loss" ? "defeat" : "victory",
      );
      await expect(game.locator(".move-actions")).toHaveCount(0);
      if (hasTouch)
        expect(
          await result.evaluate(
            (node) => node.ownerDocument.documentElement.scrollHeight,
          ),
        ).toBe(667);
      if (process.env.HC_RESULT_EVIDENCE)
        await player.screenshot({
          animations: "disabled",
          path: info.outputPath(`result-${change}.png`),
        });
    }
    const request = other.waitForRequest(
      (r) =>
        new URL(r.url()).pathname === "/api/quick-match" &&
        r.method() === "POST",
    );
    await gameFrame(other)
      .getByRole("region", { name: "Kết quả ván đấu" })
      .getByRole("button", { name: "Đối thủ mới" })
      .click();
    expect((await request).postDataJSON()).toEqual({
      mode: "ranked",
      minutes: 5,
      increment: 0,
    });
    const cancel = other.getByRole("button", { name: "Hủy ghép trận" });
    await expect(cancel).toBeVisible();
    await cancel.click();
    await expect(
      home(other).getByRole("button", { name: "Ghép trận nhanh" }),
    ).toBeVisible();
  } finally {
    await other.close();
  }
});

test("Ba Elo độc lập trên ván đấu, hồ sơ và bảng xếp hạng", async ({
  page,
  browser,
}, info) => {
  const context = await browser.newContext();
  const other = await context.newPage();
  try {
    await profile(page, "Linh");
    await profile(other, "Minh");
    const read = async () =>
      (await (await page.request.get("/api/me")).json()) as Record<
        string,
        number
      >;
    const initial = await read();
    await online(page);
    for (const [name, time, column] of [
      ["Siêu chớp", /^1\+2,/, "bullet_rating"],
      ["Chớp", /^3\+2,/, "rating"],
      ["Nhanh", /^10\+15,/, "rapid_rating"],
    ] as const) {
      await home(page).getByRole("radio", { name: time }).click();
      await expect(
        home(page).locator("aside article h2 + div .hc-profile-meta"),
      ).toHaveText(`${name} · Elo ${initial[column]}`);
      await home(page)
        .getByRole("radio", { name: /Xếp hạng/i })
        .click();
      await create(page);
      await other.goto(`/join?code=${await codeOf(page)}`);
      const game = gameFrame(page);
      await expect(game.locator(".player-rating").last()).toHaveText(
        String(initial[column]),
      );
      const losingPage = column === "rapid_rating" ? other : page;
      await gameFrame(losingPage)
        .getByRole("button", { name: "Đầu hàng", exact: true })
        .click();
      await gameFrame(losingPage)
        .getByRole("button", { name: "Xác nhận", exact: true })
        .click();
      await expect(game.locator(".result-elo-line")).toBeAttached();
      if (column === "rapid_rating")
        expect((await read())[column]).toBeGreaterThan(initial[column]);
      else expect((await read())[column]).toBeLessThan(initial[column]);
      await game.getByRole("link", { name: "Quay lại sảnh" }).click();
    }
    const ratings = await read();
    const history = await (await page.request.get("/api/me/ratings")).json();
    expect(
      new Set(history.map((event: { category: string }) => event.category)),
    ).toEqual(new Set(["bullet", "blitz", "rapid"]));
    expect(
      (await page.request.get("/api/leaderboard?category=unknown")).status(),
    ).toBe(400);
    await page.goto("/?view=account");
    const chart = page.locator(".rating-chart");
    await expect(chart.locator("polyline")).toHaveCount(3);
    await expect(page.locator(".profile-ratings dd strong")).toHaveText(
      [ratings.bullet_rating, ratings.rating, ratings.rapid_rating].map(String),
    );
    await chart.getByRole("button", { name: "30 ngày" }).click();
    await expect(chart.locator(".rating-label")).toHaveCount(3);
    await expect(
      chart.locator(".rating-label[data-rating-mode=rapid]"),
    ).toHaveText(`Nhanh ${ratings.rapid_rating}`);
    await chart.getByRole("button", { name: "Tất cả" }).click();
    if (process.env.HC_EVIDENCE)
      await page.screenshot({
        path: `docs/evidence/rating-categories-${info.project.name}.png`,
      });
    await page.goto("/leaderboard");
    for (const [name, column] of [
      ["Siêu chớp", "bullet_rating"],
      ["Chớp", "rating"],
      ["Nhanh", "rapid_rating"],
    ] as const) {
      const filter = page.getByRole("button", { name, exact: true });
      await filter.click();
      await expect(filter).toHaveAttribute("aria-pressed", "true");
      const row = page
        .getByRole("row")
        .filter({ has: page.getByRole("cell", { name: "Linh", exact: true }) });
      await expect(row.locator(".leaderboard-rating")).toHaveText(
        String(ratings[column]),
      );
      const rank = (await row.locator(".leaderboard-rank").innerText()).trim();
      if (rank.startsWith("#")) {
        await expect(
          page.locator(".leaderboard-table tfoot tr.leaderboard-pinned"),
        ).toContainText(rank);
      } else {
        await expect(
          page
            .locator(".leaderboard-table tfoot tr.leaderboard-pinned")
            .locator(".leaderboard-rank"),
        ).toHaveText(`#${rank}`);
      }
    }
    if (process.env.HC_EVIDENCE)
      await page.screenshot({
        path: `docs/evidence/leaderboard-categories-${info.project.name}.png`,
      });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await context.close();
  }
});

test("Biểu đồ Elo vẽ theo thứ tự ván, có chấm tooltip và mốc tròn", async ({
  page,
}, info) => {
  const now = Date.UTC(2026, 11, 19, 12);
  const hour = 3600000;
  await page.route("**/api/me/ratings", (route) =>
    route.fulfill({
      json: [
        {
          category: "blitz",
          started_at: now - 3 * hour,
          ended_at: now,
          before_rating: 1200,
          after_rating: 1184,
        },
        {
          category: "blitz",
          started_at: now - hour,
          ended_at: now,
          before_rating: 1184,
          after_rating: 1201,
        },
      ],
    }),
  );
  await profile(page, "An");
  const chart = page.locator(".rating-chart");
  const line = chart.locator('polyline[data-rating-mode="blitz"]');
  const points = (await line.getAttribute("points"))!
    .split(" ")
    .map((point) => point.split(",").map(Number));
  expect(points).toHaveLength(2);
  expect(points.map(([x]) => x)).toEqual([4, 96]);
  expect(points[0][1]).toBeGreaterThan(points[1][1]);
  await expect(chart.locator(".rating-tick")).toHaveText([
    "1180",
    "1200",
    "1220",
  ]);
  const dots = chart.locator(".rating-point");
  await expect(dots).toHaveCount(2);
  await expect(dots.nth(0)).toHaveAttribute(
    "aria-label",
    /Chớp.*1200 → 1184 \(-16 Elo\)/,
  );
  await expect(dots.nth(1)).toHaveAttribute(
    "aria-label",
    /Chớp.*1184 → 1201 \(\+17 Elo\)/,
  );
  await dots.nth(1).hover();
  await expect(dots.nth(1).locator(".rating-tooltip")).toBeVisible();
  await expect(dots.nth(1).locator(".rating-tooltip")).toContainText(
    "1184 → 1201 (+17 Elo)",
  );
  await expect(chart.getByRole("img")).toHaveAccessibleName(/Chớp 1201 Elo/);
  await expect(chart.locator("footer time")).toHaveCount(1);
  if (process.env.HC_EVIDENCE)
    await chart.screenshot({
      path: `docs/evidence/rating-line-${info.project.name}.png`,
    });
});

test("Hồ sơ có thống kê, kết quả màu rõ và điều khiển biểu đồ chung khung", async ({
  page,
}, info) => {
  await profile(page, "An");
  const current = await (await page.request.get("/api/me")).json();
  await page.route("**/api/me", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({
          json: { ...current, games_count: 8, wins: 5, history_count: 3 },
        })
      : route.fallback(),
  );
  const now = Date.now();
  const game = (overrides: Record<string, unknown>) => ({
    id: "game",
    started_at: now - 3600000,
    ended_at: now - 3000000,
    initial_ms: 180000,
    increment_ms: 0,
    total: 3,
    mode: "bot",
    side: "w",
    outcome: "w",
    opponent_name: "Máy",
    opponent_avatar: null,
    opponent_rating: null,
    my_rating: null,
    delta: null,
    ...overrides,
  });
  await page.route("**/api/me/games", (route) =>
    route.fulfill({
      json: [
        game({ id: "g1" }),
        game({
          id: "g2",
          mode: "ranked",
          outcome: "b",
          initial_ms: 300000,
          delta: -12,
        }),
        game({
          id: "g3",
          mode: "ranked",
          outcome: "draw",
          initial_ms: 600000,
          increment_ms: 15000,
          delta: null,
        }),
      ],
    }),
  );
  const settled = Date.now();
  await page.route("**/api/me/ratings", (route) =>
    route.fulfill({
      json: [
        {
          category: "blitz",
          started_at: settled - 3600000,
          ended_at: settled,
          before_rating: 1200,
          after_rating: 1184,
        },
        {
          category: "blitz",
          started_at: settled - 1800000,
          ended_at: settled,
          before_rating: 1184,
          after_rating: 1201,
        },
      ],
    }),
  );
  await page.goto("/?view=account");
  const stats = page.locator(".profile-stats");
  await expect(stats).toContainText("Tổng số ván8");
  await expect(stats).toContainText("Tỉ lệ thắng63%");
  const rows = page.locator(".past-game");
  await expect(rows).toHaveCount(3);
  const first = rows.nth(0);
  await expect(first.locator(".past-mode")).toContainText("Ghép nhanh");
  await expect(first.locator(".past-duration")).toHaveText("3+0");
  await expect(first.locator(".past-result-label")).toHaveText("Thắng");
  await expect(first.locator(".past-result small")).toHaveCount(0);
  await expect(first.locator(".past-player")).toContainText("Máy");
  await expect(first.locator(".past-player i")).toHaveAttribute(
    "title",
    "Trắng",
  );
  await expect(first.locator(".past-mode")).toContainText("Chớp");
  await expect(first.locator(".past-mode time")).toHaveAttribute(
    "datetime",
    /^\d{4}-/,
  );
  await expect(first.locator(".past-game-button")).toHaveAttribute(
    "aria-haspopup",
    "dialog",
  );
  const second = rows.nth(1);
  await expect(second.locator(".past-player i")).toHaveAttribute(
    "title",
    "Trắng",
  );
  await expect(second.locator(".past-duration")).toHaveText("5+0");
  await expect(second.locator(".past-result-label")).toHaveText("Thua");
  await expect(second.locator(".past-result small")).toHaveText("-12 Elo");
  const third = rows.nth(2);
  await expect(third.locator(".past-duration")).toHaveText("10+15");
  await expect(third.locator(".past-result-label")).toHaveText("Hòa");
  await expect(third.locator(".past-result")).not.toContainText("—");
  const resultColors = await rows.evaluateAll((items) =>
    items.map((item) => {
      const result = item.querySelector(".past-result")!;
      return getComputedStyle(result).color;
    }),
  );
  expect(new Set(resultColors).size).toBe(3);
  const range = page.locator(".rating-range");
  await expect(range.locator("button")).toHaveCount(2);
  await expect(range.locator('button[aria-pressed="true"]')).toHaveText(
    "Tất cả",
  );
  const frame = await range.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      width: style.borderTopWidth,
      style: style.borderTopStyle,
      buttons: element.querySelectorAll("button").length,
    };
  });
  expect(frame).toEqual({ width: "1px", style: "solid", buttons: 2 });
  const chart = page.locator(".rating-chart");
  await expect(chart.locator(".rating-tick")).toHaveText([
    "1180",
    "1200",
    "1220",
  ]);
  const dots = chart.locator(".rating-point");
  await expect(dots).toHaveCount(2);
  const xs = await dots.evaluateAll((items) =>
    items.map((item) => parseFloat((item as HTMLElement).style.left)),
  );
  expect(xs[0]).not.toBe(xs[1]);
  await expect(dots.first().locator(".rating-tooltip")).toContainText(
    "1200 → 1184 (-16 Elo)",
  );
  await expect(range.getByRole("button", { name: "30 ngày" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await range.getByRole("button", { name: "30 ngày" }).click();
  await expect(
    page.getByRole("button", { name: "30 ngày" }).first(),
  ).toHaveAttribute("aria-pressed", "true");
  const rowLayout = await rows.evaluateAll((items) =>
    items.map((item) => {
      const player = item
        .querySelector(".past-player")!
        .getBoundingClientRect();
      const result = item
        .querySelector(".past-result")!
        .getBoundingClientRect();
      const mode = item.querySelector(".past-mode")!.getBoundingClientRect();
      return {
        players: item.querySelectorAll(".past-player").length,
        playerBottom: player.bottom,
        resultBottom: result.bottom,
        modeTop: mode.top,
      };
    }),
  );
  for (const row of rowLayout) {
    expect(row.players).toBe(1);
    expect(row.modeTop).toBeGreaterThanOrEqual(row.playerBottom - 1);
    expect(row.modeTop).toBeGreaterThanOrEqual(row.resultBottom - 1);
  }
  const mobile = (page.viewportSize()?.width ?? 0) <= 640;
  if (mobile) {
    await expect(chart.locator(".rating-label").first()).toBeHidden();
    await expect(chart.locator(".rating-connectors")).toBeHidden();
    const legend = chart.locator(".rating-legend");
    await expect(legend).toBeVisible();
    await expect(legend.locator("li")).toHaveCount(3);
    await expect(legend.locator('[data-rating-mode="blitz"]')).toContainText(
      /Chớp\s*1201/,
    );
    const edges = await chart.evaluate((element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      const plot = element
        .querySelector(".rating-plot")!
        .getBoundingClientRect();
      return {
        plotRight: plot.right,
        innerRight: box.right - parseFloat(style.paddingRight),
      };
    });
    expect(Math.abs(edges.plotRight - edges.innerRight)).toBeLessThanOrEqual(2);
  } else {
    await expect(chart.locator(".rating-label").first()).toBeVisible();
    await expect(chart.locator(".rating-label")).toHaveCount(3);
    await expect(chart.locator(".rating-legend")).toBeHidden();
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/profile-details-${info.project.name}.png`,
      fullPage: true,
    });
});

test("Bấm ván trong lịch sử mở lại bàn cờ và vá lại mốc nước đi", async ({
  page,
  browser,
}, info) => {
  const context = await browser.newContext();
  const other = await context.newPage();
  try {
    await profile(page, "Linh");
    await profile(other, "Minh");
    await online(page);
    await create(page);
    await join(other, await codeOf(page));
    const isWhite = await gameFrame(page)
      .getByRole("button", { name: /^a1,/ })
      .evaluate(
        (square) =>
          Array.from(square.parentElement!.children).indexOf(square) === 56,
      );
    const white = gameFrame(isWhite ? page : other);
    const black = gameFrame(isWhite ? other : page);
    await white.locator('[data-square="1"]').click();
    await white.locator('[data-square="18"]').click();
    await expect(black.locator(".move-entry")).toHaveCount(1);
    await black.locator('[data-square="57"]').click();
    await black.locator('[data-square="42"]').click();
    await expect(white.locator(".move-entry")).toHaveCount(2);
    await gameFrame(page)
      .getByRole("button", { name: "Đầu hàng", exact: true })
      .click();
    await gameFrame(page)
      .getByRole("button", { name: "Xác nhận", exact: true })
      .click();
    await expect(
      gameFrame(other).getByRole("button", { name: "Tái đấu" }),
    ).toBeVisible();
    await page.goto("/?view=account");
    const row = page.locator(".past-game").filter({ hasText: "Minh" }).first();
    await expect(row).toBeVisible();
    await row.locator(".past-game-button").click();
    const dialog = page.locator("dialog.game-review");
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: "Xem lại ván" }),
    ).toBeVisible();
    await expect(dialog.locator(".board [data-square]")).toHaveCount(64);
    await expect(dialog.locator(".move-entry")).toHaveCount(2);
    await expect(
      dialog.locator('.move-entry[aria-current="step"]'),
    ).toHaveCount(1);
    await dialog.getByRole("button", { name: "Về đầu ván" }).click();
    await expect(
      dialog.locator('.move-entry[aria-current="step"]'),
    ).toHaveCount(0);
    await dialog.getByRole("button", { name: "Nước sau" }).click();
    await expect(
      dialog.locator('.move-entry[aria-current="step"]'),
    ).toHaveCount(1);
    await dialog.getByRole("button", { name: "Về cuối ván" }).click();
    await expect(
      dialog.locator('.move-entry[aria-current="step"]'),
    ).toHaveCount(1);
    await expect(dialog.locator(".move-entry").last()).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (process.env.HC_EVIDENCE)
      await page.screenshot({
        path: `docs/evidence/profile-review-${info.project.name}.png`,
      });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await row.locator(".past-game-button").click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("Sảnh hiển thị và mở đúng một trong hai ván giao hữu", async ({
  page,
  browser,
  baseURL,
}) => {
  const headers = { origin: new URL(baseURL!).origin };
  const guests = await Promise.all([
    browser.newContext(),
    browser.newContext(),
  ]);
  try {
    await page.request.post("/api/guest", { headers, data: {} });
    const rooms = [];
    for (const guest of guests) {
      await guest.request.post("/api/guest", { headers, data: {} });
      const room: Snapshot = await (
        await page.request.post("/api/rooms", {
          headers,
          data: {
            minutes: 5,
            mode: "friendly",
            requestId: crypto.randomUUID(),
          },
        })
      ).json();
      expect(
        (
          await guest.request.post("/api/rooms/join", {
            headers,
            data: { code: room.lobby.code },
          })
        ).ok(),
      ).toBe(true);
      rooms.push(room.lobby.id);
    }
    await page.goto("/");
    const cards = home(page).locator(".hc-resume-card");
    await expect(cards).toHaveCount(2);
    await cards.first().getByRole("button", { name: "Quay lại ván" }).click();
    await expect(gameFrame(page).locator(".board")).toBeVisible();
    const opened = await page.evaluate(() =>
      sessionStorage.getItem("hidden-chess-room"),
    );
    expect(rooms).toContain(opened);
    await page.goto("/?view=account");
    await page.evaluate(() => sessionStorage.removeItem("hidden-chess-room"));
    await page.goto("/");
    await cards.last().getByRole("button", { name: "Quay lại ván" }).click();
    await expect(gameFrame(page).locator(".board")).toBeVisible();
    expect(
      await page.evaluate(() => sessionStorage.getItem("hidden-chess-room")),
    ).toBe(rooms.find((id) => id !== opened));
  } finally {
    await Promise.all(guests.map((guest) => guest.close()));
  }
});

test("Hai yêu cầu giao hữu đồng thời chỉ nhận một suất thứ 20", async ({
  page,
  browser,
  baseURL,
}) => {
  const headers = { origin: new URL(baseURL!).origin };
  const guests = await Promise.all([
    browser.newContext(),
    browser.newContext(),
  ]);
  try {
    await page.request.post("/api/guest", { headers, data: {} });
    expect(
      (
        await page.request.post("/__fixture/active-games", { headers })
      ).status(),
    ).toBe(204);
    const rooms = await Promise.all(
      guests.map(
        async () =>
          (
            await page.request.post("/api/rooms", {
              headers,
              data: {
                minutes: 5,
                mode: "friendly",
                requestId: crypto.randomUUID(),
              },
            })
          ).json() as Promise<Snapshot>,
      ),
    );
    await Promise.all(
      guests.map((guest) =>
        guest.request.post("/api/guest", { headers, data: {} }),
      ),
    );
    const joinRoom = (index: number) =>
      guests[index].request.post("/api/rooms/join", {
        headers,
        data: { code: rooms[index].lobby.code },
      });
    const joined = await Promise.all([joinRoom(0), joinRoom(1)]);
    expect(joined.map((response) => response.status()).sort()).toEqual([
      200, 429,
    ]);
    const winner = joined.findIndex((response) => response.ok());
    expect(
      await (await guests[1 - winner].request.get("/api/rooms/active")).json(),
    ).toEqual([]);
    await page.request.post(
      `/__fixture/rooms/${rooms[winner].lobby.id}/expire-clock`,
    );
    await expect
      .poll(
        async () =>
          (
            await page.request
              .get(`/api/rooms/${rooms[winner].lobby.id}/active`)
              .then((response) => response.json())
          ).active,
      )
      .toBe(false);
    expect((await joinRoom(1 - winner)).status()).toBe(200);
  } finally {
    await Promise.all(guests.map((guest) => guest.close()));
  }
});
