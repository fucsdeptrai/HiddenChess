import { expect, test } from "@playwright/test";

test("Bảng xếp hạng có 200 kỳ thủ ảo, Trấn Thành dẫn đầu", async ({ page }) => {
  await page.goto("/");
  const home = page.frameLocator('iframe[title="Sảnh Cờ vua úp"]');
  await home.getByRole("link", { name: "Bảng xếp hạng", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Bảng xếp hạng", exact: true }),
  ).toBeVisible();
  const { entries } = (await (
    await page.request.get("/api/leaderboard")
  ).json()) as { entries: { user_id: string }[] };
  expect(
    entries.filter((entry) => entry.user_id.startsWith("virtual:")),
  ).toHaveLength(200);
  await expect(
    page.getByText(`${entries.length} kỳ thủ · Elo 200–2000`),
  ).toBeVisible();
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
  await expect(rows.first()).toContainText("Trấn Thành");
  await expect(rows.first()).toContainText("2000");
  await expect(rows.last()).toContainText("200");
  await expect(rows.last()).toContainText("Khoai Lang Thang");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("Ảnh cá nhân được lưu và hiển thị trong cột kỳ thủ", async ({
  page,
}, info) => {
  await page.goto("/?view=account");
  await page.getByRole("button", { name: "Thử với An", exact: true }).click();
  const upload = page.locator("input[type=file]");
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
  const home = page.frameLocator('iframe[title="Sảnh Cờ vua úp"]');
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
  await page.goto("/?view=account");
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
