import { expect, test } from "@playwright/test";

test("Bảng xếp hạng có 200 kỳ thủ ảo, SilentKnight dẫn đầu", async ({
  page,
}) => {
  await page.goto("/");
  const home = page.frameLocator('iframe[title="Sảnh MaskChess"]');
  await home.getByRole("button", { name: "Xếp hạng", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Bảng xếp hạng", exact: true }),
  ).toBeVisible();
  const { entries } = (await (
    await page.request.get("/api/leaderboard")
  ).json()) as { entries: { user_id: string }[] };
  expect(
    entries.filter((entry) => entry.user_id.startsWith("virtual:")),
  ).toHaveLength(200);
  await expect(page.getByText(/kỳ thủ · Elo/)).toHaveCount(0);
  await expect(page.locator(".leaderboard-self")).toHaveCount(0);
  await expect(page.getByRole("columnheader")).toHaveText([
    "Xếp hạng",
    "Kỳ thủ",
    "Elo",
  ]);
  const rows = page
    .getByRole("table", { name: "Bảng xếp hạng theo Elo" })
    .locator("tbody tr");
  await expect(rows).toHaveCount(entries.length);
  await expect(rows.first()).toContainText("1");
  await expect(rows.first()).toContainText("SilentKnight");
  await expect(rows.first()).toContainText("2000");
  await expect(rows.last()).toContainText("200");
  await expect(rows.last()).toContainText("ArcticArcher");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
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
