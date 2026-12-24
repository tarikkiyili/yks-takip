import { expect, test } from "@playwright/test";
import { seed } from "./seed";

test.use({ serviceWorkers: "allow" });

test("internet kesilince bütün uygulama çalışmayı sürdürür", async ({ page, context }, info) => {
  test.skip(info.project.name !== "masaustu");
  await seed(page);
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.goto("./siralama/");
  await expect(page.getByRole("heading", { level: 1, name: "Sıralama" })).toBeVisible();
  await expect(page.locator(".page-in")).toBeVisible();
  await page.getByRole("link", { name: "Analiz" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Analiz" })).toBeVisible();
  await page.goto("./sorular/?yeni=1");
  await expect(page.getByRole("dialog")).toBeVisible();
});
