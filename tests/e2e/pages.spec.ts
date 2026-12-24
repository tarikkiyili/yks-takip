import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { emptyData } from "../../src/lib/store/defaults";
import { PAGES, sampleData, seed } from "./seed";

const FORMS = ["program/?yeni=1", "denemeler/?yeni=1", "sorular/?yeni=1", "yanlislar/?yeni=1"];

for (const path of [...PAGES, ...FORMS]) {
  test(`${path || "bugün"}: açılır, taşmaz, erişilebilirdir`, async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
    page.on("request", (request) => {
      if (!(process.env.HESAPLI && new URL(request.url()).hostname.endsWith(".clerk.accounts.dev")) && !/^(http:\/\/localhost|data:|blob:)/.test(request.url())) problems.push(`dış istek: ${request.url()}`);
    });
    await seed(page);
    await page.goto(`./${path}`);
    await expect(page.locator(".page-in")).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);

    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await expect(page.locator("html")).toHaveClass(scheme === "dark" ? /dark/ : /^(?!.*dark)/);
      // Tema geçişinin ortasında ölçüm yapma.
      await page.waitForTimeout(500);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).analyze();
      expect(violations.map((item) => `${scheme} ${item.id}: ${item.nodes.slice(0, 3).map((node) => `${node.target} ${node.failureSummary?.split("\n")[1]}`).join(" | ")}`)).toEqual([]);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}

test("boş hesapta da bütün sayfalar çalışır", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  const data = emptyData();
  await seed(page, { ...data, profile: { ...data.profile, onboarded: true } });
  for (const path of PAGES) {
    await page.goto(`./${path}`);
    await expect(page.locator(".page-in")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0);
  }
  expect(problems).toEqual([]);
});

test("büyük yazı ve 320 piksel genişlikte taşma olmaz", async ({ page }, info) => {
  test.skip(info.project.name !== "telefon");
  await page.setViewportSize({ width: 320, height: 640 });
  const data = sampleData();
  data.settings.textSize = "large";
  await seed(page, data);
  const wide: string[] = [];
  for (const path of [...PAGES, ...FORMS]) {
    await page.goto(`./${path}`);
    await expect(page.locator(".page-in")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) wide.push(`${path}: ${overflow}px`);
    // Yazı tipi cihazdan cihaza değişir; daha geniş bir yazıyı taklit et.
    await page.addStyleTag({ content: "* { letter-spacing: 0.04em !important }" });
    const loose = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (loose > 0) wide.push(`${path} (geniş yazı): ${loose}px`);
  }
  expect(wide).toEqual([]);
});
