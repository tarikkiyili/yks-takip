// README görsellerini örnek veriyle üretir: npm run build && npx tsx scripts/ekran-goruntuleri.mts [klasör]
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { PAGES, seed, sampleData } from "../tests/e2e/seed";

const target = process.argv[2] ?? "docs/gorseller";
const all = process.argv.includes("--hepsi");
const server = spawn(process.execPath, ["scripts/serve.mjs"], { env: { ...process.env, PORT: "3220" }, stdio: "ignore" });
await new Promise((resolve) => setTimeout(resolve, 800));
await mkdir(target, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const SIZES = { masaustu: { width: 1440, height: 900 }, tablet: { width: 820, height: 1180 }, telefon: { width: 390, height: 844 } };
type Device = keyof typeof SIZES;

async function shoot(device: Device, mode: "light" | "dark", paths: string[], fullPage = false) {
  const context = await browser.newContext({
    viewport: SIZES[device], deviceScaleFactor: all ? 1 : 2, isMobile: device === "telefon", hasTouch: device !== "masaustu",
    colorScheme: mode, locale: "tr-TR", timezoneId: "Europe/Istanbul", reducedMotion: "reduce", serviceWorkers: "block",
  });
  const page = await context.newPage();
  await seed(page, sampleData());
  for (const path of paths) {
    await page.goto(`http://localhost:3220/${path}`);
    await page.locator(".page-in").waitFor();
    await page.waitForTimeout(350);
    const name = path.replace(/\/$/, "").replaceAll("/", "-") || "bugun";
    await page.screenshot({ path: `${target}/${name}-${device}${mode === "dark" ? "-koyu" : ""}.png`, fullPage });
  }
  await context.close();
}

try {
  if (all) {
    await Promise.all((Object.keys(SIZES) as Device[]).flatMap((device) => (["light", "dark"] as const).map((mode) => shoot(device, mode, PAGES, true))));
  } else {
    await Promise.all([
      shoot("masaustu", "light", ["", "siralama/", "analiz/", "program/"]),
      shoot("masaustu", "dark", [""]),
      shoot("telefon", "light", ["", "siralama/", "denemeler/", "takvim/"]),
      shoot("telefon", "dark", ["calisma-gunlugu/", "tekrar/"]),
      shoot("tablet", "light", ["dersler/"]),
    ]);
  }
} finally {
  await browser.close();
  server.kill();
}
