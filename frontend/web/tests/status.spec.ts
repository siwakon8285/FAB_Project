import { expect, test } from "@playwright/test";

test("Next returns only the verified Rust API status", async ({ request, page }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["access-control-allow-origin"]).toBeUndefined();
  await page.goto("/");
  await expect(page.getByRole("heading")).toHaveText("API พร้อมใช้งาน");
  await expect(page.locator("body")).not.toContainText("127.0.0.1");
});

test("loading, error and manual recovery at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  let release!: () => void;
  const wait = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/health", async (route) => {
    await wait;
    await route.fulfill({ status: 503, json: { ok: false, detail: "private-marker" } });
  }, { times: 1 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button")).toBeDisabled();
  release();
  await expect(page.getByRole("heading")).toHaveText("ติดต่อ API ไม่ได้");
  await expect(page.locator("body")).not.toContainText("private-marker");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("button").click();
  await expect(page.getByRole("heading")).toHaveText("API พร้อมใช้งาน");
});
