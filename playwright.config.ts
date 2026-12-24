import { defineConfig, devices } from "@playwright/test";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const port = Number(process.env.PORT ?? 3210);
// Bilgisayarda kurulu Chrome kullanılır; CI kendi Chromium'unu indirir.
const channel = process.env.CI ? undefined : "chrome";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 10,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${port}${base}/`, channel, locale: "tr-TR", timezoneId: "Europe/Istanbul", serviceWorkers: "block", trace: "retain-on-failure" },
  projects: [
    { name: "telefon", use: { ...devices["Pixel 7"], channel } },
    { name: "tablet", use: { viewport: { width: 820, height: 1180 }, hasTouch: true } },
    { name: "masaustu", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: { command: "node scripts/serve.mjs", env: { PORT: String(port) }, port, reuseExistingServer: !process.env.CI },
});
