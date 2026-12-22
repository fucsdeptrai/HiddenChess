import { expect, test } from "@playwright/test";

test("Bảng xếp hạng phân biệt 200 hồ sơ mô phỏng và hiển thị thống kê", async ({
  page,
}, info) => {
  await page.goto("/");
  const home = page.frameLocator('iframe[title="Sảnh MaskChess"]');
  await home.getByRole("button", { name: "Xếp hạng", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Bảng xếp hạng", exact: true }),
  ).toBeVisible();
  const { entries } = (await (
    await page.request.get("/api/leaderboard")
  ).json()) as {
    entries: {
      user_id: string;
      simulated: boolean;
      games_count: number;
      wins: number;
    }[];
  };
  expect(entries.filter((entry) => entry.simulated)).toHaveLength(200);
  await expect(
    page.getByText(/Có 200 hồ sơ dùng thống kê mô phỏng/),
  ).toHaveCount(0);
  const infoButton = page.getByRole("button", {
    name: /Thông tin dữ liệu mô phỏng/,
  });
  await expect(infoButton).toBeVisible();
  await expect(infoButton).toHaveText("ⓘ");
  await infoButton.click();
  await expect(
    page.getByText("Có 200 hồ sơ dùng thống kê mô phỏng."),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByText("Có 200 hồ sơ dùng thống kê mô phỏng."),
  ).toHaveCount(0);
  await expect(page.getByText(/kỳ thủ · Elo/)).toHaveCount(0);
  await expect(page.locator(".leaderboard-self")).toHaveCount(0);
  const subtitle = page.locator(".leaderboard-subtitle");
  await expect(subtitle).toContainText(`${entries.length} kỳ thủ`);
  const subtitleLines = await subtitle.evaluate((element) => {
    const style = getComputedStyle(element);
    return (
      element.getBoundingClientRect().height / parseFloat(style.lineHeight)
    );
  });
  expect(subtitleLines).toBeLessThan(1.5);
  await expect(page.locator(".leaderboard-table thead th")).toHaveText([
    "#",
    "Kỳ thủ",
    "Số ván",
    "Tỉ lệ thắng",
    "Elo",
  ]);
  const mobile = (page.viewportSize()?.width ?? 1280) < 768;
  await expect(page.getByRole("columnheader")).toHaveText(
    mobile
      ? ["#", "Kỳ thủ", "Elo"]
      : ["#", "Kỳ thủ", "Số ván", "Tỉ lệ thắng", "Elo"],
  );
  const rows = page
    .getByRole("table", { name: "Bảng xếp hạng theo Elo" })
    .locator("tbody tr");
  await expect(rows).toHaveCount(entries.length);
  await expect(rows.first()).toContainText("1");
  await expect(rows.first()).toContainText("SilentKnight");
  await expect(rows.first()).toContainText("2000");
  await expect(rows.getByText("Bot", { exact: true })).toHaveCount(0);
  const first = entries.find(({ user_id }) => user_id === "virtual:001")!;
  await expect(rows.first().locator(".leaderboard-games")).toHaveText(
    String(first.games_count),
  );
  await expect(rows.first().locator(".leaderboard-winrate")).toHaveText(
    `${Math.round((first.wins / first.games_count) * 100)}%`,
  );
  await expect(rows.last()).toContainText("200");
  await expect(rows.last()).toContainText("ArcticArcher");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: info.outputPath("leaderboard-simulated.png"),
    });
  const blitz = await rows.locator(".leaderboard-rating").allTextContents();
  await page.getByRole("button", { name: "Nhanh", exact: true }).click();
  await expect(rows).toHaveCount(entries.length);
  await expect
    .poll(() => rows.locator(".leaderboard-rating").allTextContents())
    .not.toEqual(blitz);
});

test("Bảng xếp hạng tìm theo tên, lọc Elo và xoá bộ lọc", async ({ page }) => {
  await page.route("**/api/leaderboard?*", async (route) => {
    const response = await route.fetch();
    const data = (await response.json()) as {
      entries: { display_name: string }[];
    };
    data.entries[0]!.display_name = "Nguyễn Văn Test";
    await route.fulfill({ response, json: data });
  });
  await page.goto("/leaderboard");
  const table = page.getByRole("table", { name: "Bảng xếp hạng theo Elo" });
  const rows = table.locator("tbody tr");
  await expect(rows.first()).toContainText("Nguyễn Văn Test");
  const total = await rows.count();
  const count = page.locator(".leaderboard-count");
  await expect(count).toHaveText(`${total} kỳ thủ`);

  const search = page.getByLabel("Tìm kỳ thủ", { exact: true });
  await search.fill("nguyen van");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Nguyễn Văn Test");
  await expect(count).toHaveText(`Hiển thị 1/${total} kỳ thủ`);

  await search.fill("SILENT");
  await expect(rows).toHaveCount(4);
  await expect(count).toHaveText(`Hiển thị 4/${total} kỳ thủ`);
  await page.getByRole("button", { name: "Xoá tìm kiếm" }).click();
  await expect(search).toHaveValue("");
  await expect(rows).toHaveCount(total);

  const filter = page.getByRole("button", {
    name: "Lọc Elo",
    exact: true,
  });
  await expect(filter).not.toHaveClass(/leaderboard-filter-active/);
  const idleColor = await filter.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  await filter.click();
  await expect(page.getByRole("listbox", { name: "Khoảng Elo" })).toBeVisible();
  await page.getByRole("option", { name: "1500 – 1800", exact: true }).click();
  await expect(filter).toHaveClass(/leaderboard-filter-active/);
  const activeColor = await filter.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  expect(activeColor).not.toBe(idleColor);
  const ratings = (
    await rows.locator(".leaderboard-rating").allInnerTexts()
  ).map(Number);
  expect(ratings.length).toBeGreaterThan(0);
  expect(ratings.every((rating) => rating >= 1500 && rating < 1800)).toBe(true);
  await expect(count).toContainText("Hiển thị");

  await search.fill("khong-co-ky-thu-nay");
  await expect(table).toHaveCount(1);
  await expect(table.locator(".leaderboard-empty-row")).toBeVisible();
  await expect(
    page.getByText("Không tìm thấy kỳ thủ phù hợp với bộ lọc."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Xoá bộ lọc" }).click();
  await expect(rows).toHaveCount(total);
  await expect(search).toHaveValue("");
  await expect(filter).not.toHaveClass(/leaderboard-filter-active/);

  await expect(page.locator(".leaderboard-modes button svg")).toHaveCount(3);
  await expect(
    page.locator(".leaderboard-head .leaderboard-count"),
  ).toBeVisible();
  await expect(page.getByText("Khoảng Elo", { exact: true })).toHaveCount(0);
  const panelWidth = await page
    .locator(".leaderboard-panel")
    .evaluate((element) => element.getBoundingClientRect().width);
  expect(panelWidth).toBeLessThanOrEqual(1000);
  if ((page.viewportSize()?.width ?? 0) >= 1200)
    expect(panelWidth).toBeGreaterThanOrEqual(900);

  const box = page.locator(".leaderboard-scroll");
  await expect
    .poll(() => box.evaluate((element) => getComputedStyle(element).overflowY))
    .toBe("visible");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollHeight > innerHeight,
    ),
  ).toBe(true);
  await rows.nth(1).hover();
  await expect
    .poll(() =>
      rows
        .nth(1)
        .evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe("rgb(45, 46, 58)");
  await page.evaluate(() => window.scrollTo(0, 1200));
  await expect
    .poll(() =>
      page
        .locator(".leaderboard-table thead th")
        .first()
        .evaluate((element) => element.getBoundingClientRect().top),
    )
    .toBeLessThan(3);
  await page.evaluate(() => window.scrollTo(0, 0));
});

test("Hàng ghim nhảy tới dòng của mình và bỏ lọc che mất", async ({
  page,
}, info) => {
  await page.goto("/?view=account");
  await page.getByRole("button", { name: "Thử với Linh" }).click();
  await expect(page.locator(".profile-ratings dd strong")).toHaveCount(3);
  await page.goto("/leaderboard");
  await expect(page.locator(".leaderboard-self")).toHaveCount(0);
  const pinned = page.locator(".leaderboard-table tfoot tr.leaderboard-own");
  await expect(pinned).toBeVisible();
  await expect(pinned).toBeInViewport();
  await expect(pinned).toHaveClass(/leaderboard-pinned/);
  await expect(pinned).toContainText("Bạn");
  await expect(pinned.locator(".leaderboard-rating")).not.toHaveText("");
  const rank = (await pinned.locator(".leaderboard-rank").innerText())
    .replace("#", "")
    .trim();
  const ownRow = page.locator(
    `.leaderboard-table tbody tr[data-rank="${rank}"]`,
  );
  await expect(ownRow).toHaveClass(/leaderboard-own/);
  await expect(ownRow).toContainText("Bạn");
  await expect(ownRow.getByText("Bot", { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/leaderboard-top-${info.project.name}.png`,
    });
  await pinned.click();
  await expect(ownRow).toHaveClass(/leaderboard-jump/);
  await expect(pinned).toHaveClass(/leaderboard-jump/);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0);
  await expect(ownRow).toBeInViewport();
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/leaderboard-jump-${info.project.name}.png`,
    });

  await page.evaluate(() => window.scrollTo(0, 0));
  const search = page.getByLabel("Tìm kỳ thủ", { exact: true });
  await search.fill("SilentKnight");
  await expect(ownRow).toHaveCount(0);
  await expect(pinned).toBeVisible();
  await expect(pinned).toContainText("Bạn");
  await pinned.click();
  await expect(search).toHaveValue("");
  await expect(ownRow).toHaveCount(1);
  await expect(ownRow).toHaveClass(/leaderboard-jump/);
  await expect(ownRow).toBeInViewport();
});

test("Người ngoài 500 hạng đầu được ghim ở chân bảng", async ({ page }) => {
  await page.goto("/?view=account");
  await page.getByRole("button", { name: "Thử với Linh" }).click();
  await expect(page.locator(".profile-ratings dd strong")).toHaveCount(3);
  await page.route("**/api/leaderboard?*", async (route) => {
    const response = await route.fetch();
    const data = (await response.json()) as {
      entries: { rank: number; user_id: string }[];
      me: { rank: number; rating: number } | null;
    };
    const mine = data.entries.find((entry) =>
      entry.user_id.startsWith("test:"),
    );
    if (mine) {
      data.entries.splice(mine.rank - 1, 1);
      data.entries.forEach((entry, index) => {
        entry.rank = index + 1;
      });
      data.me = { rank: 501, rating: 900 };
    } else data.me = { rank: 501, rating: 900 };
    await route.fulfill({ response, json: data });
  });
  await page.goto("/leaderboard");
  const footer = page.locator(".leaderboard-table tfoot");
  await expect(footer).toBeVisible();
  await expect(footer).toBeInViewport();
  await expect(footer).toContainText("Linh");
  await expect(footer).toContainText("#501");
  await expect(footer).toContainText("900");
  await expect(footer.locator("tr")).toHaveClass(/leaderboard-own/);
  await footer.locator("tr").click();
  await expect(footer.locator("tr")).toHaveClass(/leaderboard-jump/);
});

test("Bố cục bảng xếp hạng gọn trên màn 390×844", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=account");
  await page.getByRole("button", { name: "Thử với Linh" }).click();
  await expect(page.locator(".profile-ratings dd strong")).toHaveCount(3);
  await page.goto("/leaderboard");
  const rows = page
    .getByRole("table", { name: "Bảng xếp hạng theo Elo" })
    .locator("tbody tr");
  await expect(rows.first()).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText([
    "#",
    "Kỳ thủ",
    "Elo",
  ]);

  const panel = page.locator(".leaderboard-panel");
  const layout = await panel.evaluate((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const content = element.parentElement!;
    const contentRect = content.getBoundingClientRect();
    const contentStyle = getComputedStyle(content);
    const subtitle = element.querySelector(".leaderboard-subtitle")!;
    const subtitleStyle = getComputedStyle(subtitle);
    const search = element
      .querySelector(".leaderboard-search")!
      .getBoundingClientRect();
    const filter = element
      .querySelector(".leaderboard-filter-button")!
      .getBoundingClientRect();
    const list = element.querySelector(".leaderboard-scroll")!;
    return {
      border: style.borderTopWidth,
      background: style.backgroundColor,
      paddingLeft: style.paddingLeft,
      contentPaddingLeft: contentStyle.paddingLeft,
      contentPaddingRight: contentStyle.paddingRight,
      insetLeft: rect.left - contentRect.left,
      insetRight: contentRect.right - rect.right,
      contentRight: contentRect.right,
      subtitleHeight: subtitle.getBoundingClientRect().height,
      subtitleLineHeight: parseFloat(subtitleStyle.lineHeight),
      searchTop: search.top,
      searchBottom: search.bottom,
      filterTop: filter.top,
      filterBottom: filter.bottom,
      filterRight: filter.right,
      listPaddingBottom: parseFloat(getComputedStyle(list).paddingBottom),
    };
  });
  expect(layout.border).toBe("0px");
  expect(layout.background).toBe("rgba(0, 0, 0, 0)");
  expect(layout.paddingLeft).toBe("0px");
  expect(layout.contentPaddingLeft).toBe("12px");
  expect(layout.contentPaddingRight).toBe("12px");
  expect(Math.round(layout.insetLeft)).toBe(12);
  expect(Math.round(layout.insetRight)).toBe(12);
  expect(layout.subtitleHeight).toBeLessThan(layout.subtitleLineHeight * 1.5);
  expect(Math.abs(layout.searchTop - layout.filterTop)).toBeLessThanOrEqual(2);
  expect(
    Math.abs(layout.searchBottom - layout.filterBottom),
  ).toBeLessThanOrEqual(2);
  expect(layout.filterRight).toBeLessThanOrEqual(layout.contentRight - 11);
  expect(layout.listPaddingBottom).toBeGreaterThan(0);

  const filter = page.getByRole("button", { name: "Lọc Elo", exact: true });
  const idleBorder = await filter.evaluate(
    (element) => getComputedStyle(element).borderColor,
  );
  await filter.click();
  await page.getByRole("option", { name: "Trên 1800", exact: true }).click();
  await expect(filter).toHaveClass(/leaderboard-filter-active/);
  expect(
    await filter.evaluate((element) => getComputedStyle(element).borderColor),
  ).not.toBe(idleBorder);
  await expect(page.locator(".leaderboard-count")).toContainText("Hiển thị");
  await filter.click();
  await page.getByRole("option", { name: "Tất cả Elo", exact: true }).click();
  await expect(filter).not.toHaveClass(/leaderboard-filter-active/);

  const infoButton = page.getByRole("button", {
    name: /Thông tin dữ liệu mô phỏng/,
  });
  await expect(infoButton).toBeVisible();
  await expect(
    page.getByText(/Có \d+ hồ sơ dùng thống kê mô phỏng\./),
  ).toHaveCount(0);
  await infoButton.click();
  await expect(
    page.getByText(/Có \d+ hồ sơ dùng thống kê mô phỏng\./),
  ).toBeVisible();
  await infoButton.click();

  const visible = await page.evaluate(() => {
    const footer = document
      .querySelector(".leaderboard-table tfoot tr.leaderboard-pinned")
      ?.getBoundingClientRect();
    const nav = document.querySelector(".chess-nav")?.getBoundingClientRect();
    const limitBottom = footer
      ? footer.top
      : nav
        ? nav.top
        : window.innerHeight;
    const rows = Array.from(
      document.querySelectorAll(".leaderboard-table tbody tr"),
    );
    return rows.filter((row) => {
      const rect = row.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= limitBottom + 1 && rect.height > 0;
    }).length;
  });
  expect(visible).toBeGreaterThanOrEqual(8);
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/leaderboard-mobile-compact-${info.project.name}.png`,
    });

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect
    .poll(() =>
      page
        .locator(".leaderboard-table tbody tr")
        .last()
        .evaluate((element) => {
          const footer = document
            .querySelector(".leaderboard-table tfoot tr.leaderboard-pinned")!
            .getBoundingClientRect();
          return element.getBoundingClientRect().bottom <= footer.top + 1;
        }),
    )
    .toBe(true);
});

test("Ảnh cá nhân được lưu và hiển thị trong cột kỳ thủ", async ({
  page,
}, info) => {
  await page.goto("/?view=edit-profile");
  await page.getByRole("button", { name: "Thử với An", exact: true }).click();
  const upload = page.getByLabel("Tải ảnh lên", { exact: true });
  await expect(upload).toBeAttached();
  const invalid = await page.request.patch("/api/me", {
    headers: { origin: new URL(page.url()).origin },
    data: { avatarId: "data:image/jpeg;base64,/9j/AAAA" },
  });
  expect(invalid.status()).toBe(400);
  await upload.setInputFiles({
    name: "test.png",
    mimeType: "image/png",
    buffer: await page
      .getByRole("button", { name: "Cáo", exact: true })
      .screenshot(),
  });
  const photo = page.locator(".profile-name img");
  await expect(photo).toBeVisible();
  const saved = page.waitForResponse(
    (r) => r.url().endsWith("/api/me") && r.request().method() === "PATCH",
  );
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await expect(photo).toBeVisible();
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/avatar-profile-${info.project.name}.png`,
    });
  await page.goto("/");
  const home = page.frameLocator('iframe[title="Sảnh MaskChess"]');
  const link = home.getByRole("link", { name: "Đổi ảnh đại diện" });
  await expect(link.locator("img")).toHaveJSProperty("naturalWidth", 80);
  await link.click();
  await expect(photo).toBeVisible();
  await page.goto("/leaderboard");
  const avatar = page
    .getByRole("cell", { name: "An", exact: true })
    .locator("img");
  await avatar.scrollIntoViewIfNeeded();
  await expect(avatar).toHaveJSProperty("naturalWidth", 80);
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/avatar-${info.project.name}.png`,
    });
  await page.goto("/?view=edit-profile");
  await page.getByRole("button", { name: "Cáo", exact: true }).click();
  await expect(photo).toHaveCount(0);
  const reset = page.waitForResponse(
    (r) => r.url().endsWith("/api/me") && r.request().method() === "PATCH",
  );
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  expect((await reset).ok()).toBe(true);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Cáo", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("Ảnh nền hồ sơ lưu và khôi phục màu", async ({ page }, info) => {
  await page.goto("/?view=edit-profile");
  await page.getByRole("button", { name: "Thử với Linh" }).click();
  const cover = page.locator(".profile-name");
  const preview = page.getByAltText("Xem trước ảnh nền");
  await page.getByLabel("Tải ảnh nền lên").setInputFiles({
    name: "cover.png",
    mimeType: "image/png",
    buffer: await cover.screenshot(),
  });
  await expect(preview).toHaveJSProperty("naturalWidth", 960);
  async function save() {
    const response = page.waitForResponse(
      (r) => r.url().endsWith("/api/me") && r.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
    expect((await response).ok()).toBe(true);
    await page.reload();
  }
  await save();
  await expect(cover).toHaveCSS("background-image", /profile-images/);
  await expect(preview).toHaveJSProperty("naturalWidth", 960);
  const src = await preview.getAttribute("src");
  expect(src).toMatch(/^\/api\/profile-images\//);
  await save();
  await expect(preview).toHaveAttribute("src", src!);
  if (process.env.HC_EVIDENCE)
    await page.screenshot({
      path: `docs/evidence/cover-${info.project.name}.png`,
    });
  await page.getByLabel("Nền", { exact: true }).selectOption("charcoal");
  await save();
  await expect(cover).toBeVisible();
  await expect(preview).toHaveCount(0);
  expect((await page.request.get(src!)).status()).toBe(404);
});
