import { expect, test, type Page } from "@playwright/test";
import { addDays } from "../../src/lib/dates";
import { emptyData } from "../../src/lib/store/defaults";
import { seed, stored, today } from "./seed";

const onboarded = () => {
  const data = emptyData();
  return { ...data, profile: { ...data.profile, onboarded: true } };
};
const saved = async (page: Page) => {
  await page.waitForTimeout(350);
  return stored(page);
};

test("ilk açılış: alan seçilir, kaydedilir, yeniden sorulmaz", async ({ page }) => {
  await page.goto("./");
  const sheet = page.getByRole("dialog");
  await sheet.getByText("Eşit ağırlık", { exact: true }).click();
  await sheet.getByRole("button", { name: "Devam et" }).click();
  await sheet.getByLabel("Adın").fill("Ada");
  await sheet.getByLabel("Diploma notun").fill("91,5");
  await sheet.getByRole("button", { name: "Başla" }).click();
  await expect(sheet).toBeHidden();
  expect((await saved(page)).profile).toMatchObject({ name: "Ada", track: "ESIT_AGIRLIK", diploma: 91.5, onboarded: true });
  await page.reload();
  await expect(page.locator(".page-in")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("program: oluştur, oturumu bitir, konu da biter", async ({ page }) => {
  await seed(page, onboarded());
  await page.goto("./program/?yeni=1");
  await page.getByLabel("Program adı").fill("Deneme programı");
  await page.getByRole("button", { name: "Programı kaydet" }).click();
  await expect(page.getByText("Deneme programı")).toBeVisible();
  const first = (await saved(page)).plans[0].items.find((item) => item.day === today && item.parts === 1)!;
  await page.getByRole("checkbox", { name: `${first.title} tamamlandı` }).first().click();
  const data = await saved(page);
  expect(data.topics[first.topicId!]).toMatchObject({ done: true, doneAt: today, review: { next: addDays(today, 1) } });
  await page.goto("./takvim/");
  await expect(page.getByRole("checkbox", { name: `${first.title} tamamlandı` })).toBeChecked();
});

test("program: silinen program geri alınır", async ({ page }) => {
  await seed(page);
  await page.goto("./program/");
  await page.getByRole("button", { name: "Program seçenekleri" }).click();
  await page.getByRole("button", { name: "Programı sil" }).click();
  await expect(page.getByText("Programını bir dakikada kur")).toBeVisible();
  await page.getByRole("button", { name: "Geri al" }).click();
  await expect(page.getByText("Aralık programı")).toBeVisible();
});

test("deneme: ders ders girilir, net doğru hesaplanır, düzenlenir", async ({ page }) => {
  await seed(page, onboarded());
  await page.goto("./denemeler/?yeni=1");
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Deneme adı").fill("Prova 1");
  await sheet.getByLabel("Türkçe doğru").fill("32");
  await sheet.getByLabel("Türkçe yanlış").fill("6");
  await sheet.getByLabel("Temel Matematik doğru").fill("28");
  await sheet.getByRole("switch", { name: "Ders ders gir" }).click();
  for (const [name, value] of [["Tarih", "4"], ["Coğrafya", "3"], ["Fizik", "5"], ["Kimya", "4"]]) await sheet.getByLabel(`${name} doğru`).fill(value);
  await sheet.getByLabel("Kimya yanlış").fill("2");
  await sheet.getByRole("button", { name: "74 net, kaydet" }).click();
  await expect(sheet).toBeHidden();
  await page.getByText("Prova 1").click();
  await expect(page.getByText("Yaklaşık TYT puanı")).toBeVisible();
  expect((await saved(page)).exams[0].sections.find((section) => section.key === "fen")).toEqual({ key: "fen", correct: 9, wrong: 2, parts: { fizik: { correct: 5, wrong: 0 }, kimya: { correct: 4, wrong: 2 } } });
  await page.getByRole("button", { name: "Düzenle" }).click();
  await sheet.getByLabel("Türkçe yanlış").fill("20");
  await sheet.getByRole("button", { name: /kaydet/ }).click();
  await expect(sheet.getByRole("alert")).toContainText("Türkçe");
});

test("sıralama: net değişince puan ve sıra değişir, hedefe uzaklık yazar", async ({ page }) => {
  await seed(page);
  await page.goto("./siralama/");
  const rank = page.locator('[aria-live="polite"] .num').first();
  const read = async () => Number((await rank.textContent())!.replace(/\D/g, ""));
  const before = await read();
  await page.getByRole("textbox", { name: "Matematik net", exact: true }).fill("38,5");
  await expect.poll(read).toBeLessThan(before);
  await page.getByRole("textbox", { name: "Hedef sıra" }).fill("1000");
  await expect(page.getByText(/puan eksiğin var/)).toBeVisible();
  await page.getByText("TYT", { exact: true }).first().click();
  await expect(page.getByText("Yaklaşık TYT sıralaman")).toBeVisible();
  await page.getByRole("button", { name: "Temizle" }).click();
  await expect(page.getByText(/en az 0,5 net gir/)).toBeVisible();
});

test("sayaç: sayfa yenilense de sürer, kaydedilen süre günlüğe düşer", async ({ page }) => {
  await page.clock.install({ time: new Date(`${today}T10:00:00`) });
  await seed(page, onboarded());
  await page.goto("./calisma-gunlugu/");
  await page.getByRole("button", { name: "Başlat" }).click();
  await page.clock.runFor(10 * 60_000);
  await page.reload();
  await expect(page.getByRole("timer")).toHaveText(/^1[45]:\d\d$/);
  await page.getByRole("button", { name: "Bitir ve 10 dk kaydet" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "10 dk kaydet" }).click();
  await page.clock.runFor(1000);
  await expect(page.getByText("Genel, 10 dk")).toBeVisible();
  expect((await stored(page)).sessions[0]).toMatchObject({ minutes: 10, day: today });
});

test("yanlış defteri: fotoğraf eklenir, yenilemede kalır, yedekle taşınır", async ({ page, browser, baseURL }) => {
  await seed(page, onboarded());
  await page.goto("./yanlislar/?yeni=1");
  const image = await page.locator("nav a svg").first().evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1800, height: 900 });
    canvas.getContext("2d")!.fillRect(0, 0, 900, 900);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.getByLabel("Soru fotoğrafı").setInputFiles({ name: "soru.png", mimeType: "image/png", buffer: Buffer.from(image, "base64") });
  await expect(page.getByAltText("Eklenecek soru")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.waitForTimeout(350);
  await page.reload();
  await page.getByText("Tüm açıklar").click();
  await expect(page.locator("main li img")).toBeVisible();

  // Telefondaki paylaşım penceresi yerine dosya indirme yolu denenir.
  await page.addInitScript(() => Object.defineProperty(navigator, "canShare", { value: () => false }));
  await page.goto("./ayarlar/");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Yedekle" }).click();
  const file = await (await download).path();

  const other = await browser.newContext({ baseURL, locale: "tr-TR" });
  const second = await other.newPage();
  await second.goto("./");
  await second.getByLabel("Yedek dosyası").setInputFiles(file);
  await expect(second.getByRole("dialog")).toBeHidden();
  await second.goto("./yanlislar/");
  await second.getByText("Tüm açıklar").click();
  await expect(second.locator("main li img")).toBeVisible();
  await other.close();
});

test("ayarlar: tema ve renk hemen uygulanır, yenilemede sıçramaz", async ({ page }) => {
  await seed(page);
  await page.goto("./ayarlar/");
  await page.getByText("Koyu", { exact: true }).click();
  await page.getByRole("radio", { name: "Yeşil" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.waitForTimeout(350);
  await page.reload({ waitUntil: "commit" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--accent"))).not.toBe("");
});

test("ayarlar: yanlış dosya reddedilir, bütün veriler silinebilir", async ({ page }) => {
  await seed(page);
  await page.goto("./ayarlar/");
  await page.getByLabel("Yedek dosyası").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(page.getByText("Bu dosya bir YKS Takip yedeği değil.")).toBeVisible();
  await page.getByRole("button", { name: "Sil", exact: true }).click();
  await page.getByRole("button", { name: "Hepsini kalıcı olarak sil" }).click();
  await expect(page.getByText("Hangi alana hazırlanıyorsun?")).toBeVisible();
  expect((await saved(page)).exams).toEqual([]);
});

test("soru kaydı ve tekrar cevabı işlenir", async ({ page }) => {
  await seed(page);
  await page.goto("./sorular/?yeni=1");
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Doğru").fill("18");
  await sheet.getByLabel("Yanlış").fill("2");
  await sheet.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(sheet).toBeHidden();
  expect((await saved(page)).questions.at(-1)).toMatchObject({ correct: 18, wrong: 2, blank: 0, day: today });
  await page.goto("./tekrar/");
  const groups = page.getByRole("group", { name: /hatırlama durumu/ });
  await expect(groups.first()).toBeVisible();
  const count = await groups.count();
  await groups.first().getByRole("button").last().click();
  await expect(groups).toHaveCount(count - 1);
});

test("gezinme: her sayfaya menüden ulaşılır", async ({ page }, info) => {
  await seed(page);
  await page.goto("./");
  if (info.project.name === "telefon") {
    await page.getByRole("button", { name: "Tümü" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Sıralama" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
  } else {
    await page.getByRole("navigation").getByRole("link", { name: "Sıralama" }).click();
  }
  await expect(page.getByRole("heading", { level: 1, name: "Sıralama" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Bugün" })).toBeVisible();
});
