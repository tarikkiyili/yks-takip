import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyBackup, createBackup, readBackup, sweepImages } from "@/lib/store/backup";
import { emptyData } from "@/lib/store/defaults";
import { dataUrlToBlob, getImage, imageIds, putImage } from "@/lib/store/images";
import { InvalidDataError, normalize } from "@/lib/store/normalize";
import type { Mistake } from "@/lib/store/types";
import { getSubject } from "@/lib/yks/curriculum";
import { dataWith, plan, planItem, TODAY, tytExam } from "../factory";

const mistake = (id: string): Mistake => ({
  id, subjectId: "tyt-matematik", topicId: null, source: "", note: "", answer: "", reason: "dikkat",
  hasImage: true, solved: false, next: TODAY, tries: 0, day: TODAY, createdAt: 1,
});
const PNG = "data:image/png;base64,iVBORw0KGgo=";

describe("veri doğrulama", () => {
  it("geçerli veriyi olduğu gibi korur", () => {
    const data = dataWith({
      exams: [tytExam("1", TODAY, [30, 15, 25, 12], 2)], plans: [plan([planItem()])], mistakes: [mistake("m")],
      topics: { "tyt-matematik--rasyonel-sayilar": { done: true, doneAt: TODAY, mastery: 3, review: { stage: 1, next: TODAY, last: null } } },
      todos: [{ id: "a", text: "Tekrar", done: false }], notes: "not", lastBackup: TODAY,
    });
    expect(normalize(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });
  it.each([null, 5, "x", [], {}, { data: 1 }])("yedek olmayanı reddeder: %j", (value) => {
    expect(() => normalize(value)).toThrow(InvalidDataError);
  });
  it("daha yeni sürümün yedeğini reddeder", () => {
    expect(() => normalize({ ...emptyData(), version: 2 })).toThrow(/yeni bir sürüm/);
  });
  it("bozuk kayıtları ayıklar, sınır dışı sayıları kırpar", () => {
    const data = normalize({
      ...emptyData(),
      settings: { accent: "red;}", mode: "mor", focus: 9999 },
      topics: { "yok--boyle": { done: true } },
      sessions: [{ id: "1", day: "2026-02-31", minutes: 10 }, { id: "2", day: TODAY, minutes: 99999 }, { id: "2", day: TODAY, minutes: 1 }, null, 4],
      exams: [{ ...tytExam("1", TODAY, [99, 1, 1, 1]), sections: [{ key: "turkce", correct: 99, wrong: 99 }, { key: "fizik", correct: 5, wrong: 0 }] }],
      questions: [{ id: "q", day: TODAY, subjectId: "yok", correct: 1 }],
    });
    expect(data.settings).toMatchObject({ accent: "#0b63d8", mode: "system", focus: 180 });
    expect(data.topics).toEqual({});
    expect(data.sessions).toEqual([expect.objectContaining({ id: "2", minutes: 1440 })]);
    expect(data.exams[0].sections).toEqual([{ key: "turkce", correct: 40, wrong: 0 }]);
    expect(data.questions).toEqual([]);
  });
});

describe("yedek", () => {
  it("veri ve fotoğraf birlikte gidip gelir", async () => {
    await putImage("m1", dataUrlToBlob(PNG)!);
    const data = dataWith({ mistakes: [mistake("m1")], notes: "ğüşıöç" });
    const opened = readBackup(await (await createBackup(data)).text());
    expect(opened.images.map(([id]) => id)).toEqual(["m1"]);
    const restored = await applyBackup(opened);
    expect(restored).toEqual({ ...data, profile: { ...data.profile, onboarded: true } });
  });
  it("dosyayı açmak cihazdaki fotoğrafa dokunmaz", async () => {
    await putImage("eski", dataUrlToBlob(PNG)!);
    readBackup(JSON.stringify({ app: "yks-takip", data: emptyData(), images: { yeni: PNG } }));
    expect(await imageIds()).toContain("eski");
    expect(await imageIds()).not.toContain("yeni");
  });
  it("fotoğrafı eksik kayıt fotoğrafsız yüklenir", () => {
    const { data } = readBackup(JSON.stringify({ data: dataWith({ mistakes: [mistake("m9")] }), images: {} }));
    expect(data.mistakes[0].hasImage).toBe(false);
  });
  it("bozuk dosyada anlaşılır hata verir", () => {
    expect(() => readBackup("{bozuk")).toThrow(/Dosya okunamadı/);
  });
  it("gömülü resim dışındaki adresleri kabul etmez", () => {
    expect(dataUrlToBlob("https://ornek.com/a.png")).toBeNull();
    expect(dataUrlToBlob("data:text/html;base64,PGI+")).toBeNull();
    expect(dataUrlToBlob("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull();
  });
  it("sahipsiz fotoğrafları temizler, kullanılanı bırakır", async () => {
    await putImage("kalan", dataUrlToBlob(PNG)!);
    await putImage("sahipsiz", dataUrlToBlob(PNG)!);
    await sweepImages(dataWith({ mistakes: [mistake("kalan")] }));
    expect(await imageIds()).toEqual(["kalan"]);
    expect(await getImage("sahipsiz")).toBeUndefined();
  });
});

describe("depo", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {} }));
  });
  it("değişikliği yazar, yeniden açılışta okur", async () => {
    const store = await import("@/lib/store");
    store.update((data) => ({ ...data, notes: "kalıcı" }));
    store.flush();
    vi.resetModules();
    expect((await import("@/lib/store")).getData().notes).toBe("kalıcı");
  });
  it("bozuk veriyi silmeden kenara alır", async () => {
    localStorage.setItem("yks-takip:veri", "{yarım");
    const store = await import("@/lib/store");
    expect(store.getData()).toEqual(emptyData());
    expect(localStorage.getItem("yks-takip:bozuk-veri")).toBe("{yarım");
  });
  it("silineni geri alır", async () => {
    const store = await import("@/lib/store");
    store.update((data) => ({ ...data, todos: [{ id: "a", text: "a", done: false }, { id: "b", text: "b", done: false }] }));
    const undo = store.removeWithUndo("todos", "a");
    expect(store.getData().todos.map((item) => item.id)).toEqual(["b"]);
    undo();
    expect(store.getData().todos.map((item) => item.id)).toEqual(["a", "b"]);
  });
  it("depo dolunca kullanıcıya haber verir", async () => {
    const store = await import("@/lib/store");
    store.getData();
    const messages: string[] = [];
    store.onStorageError((message) => messages.push(message));
    store.update((data) => ({ ...data, notes: "x" }));
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw new Error("quota"); } });
    store.flush();
    vi.unstubAllGlobals();
    expect(messages[0]).toMatch(/depolama alanı doldu/);
  });
});

describe("eski ve tutarsız kayıtlar", () => {
  it("yeni alanları olmayan eski veri varsayılanlarla açılır", () => {
    const old = JSON.parse(JSON.stringify(dataWith({ plans: [plan([planItem()], { dailyMinutes: 150 })] })));
    delete old.books;
    delete old.plans[0].weekendMinutes;
    delete old.plans[0].restDays;
    for (const key of ["weekendMinutes", "routines", "pace"]) delete old.planPreference[key];
    const data = normalize(old);
    expect(data.books).toEqual([]);
    expect(data.plans[0].items).toHaveLength(1);
    expect(data.plans[0].dailyMinutes).toBe(150);
    expect(Array.isArray(data.plans[0].restDays)).toBe(true);
    expect(data.planPreference).toEqual(emptyData().planPreference);
  });
  it("kesirli soru sayısı, imkânsız hedef net ve başka dersin konusu düzelir", () => {
    const data = normalize({
      ...emptyData(), goals: { nets: { cografya: 5.25, turkce: 99, yok: 3 }, rank: 12.4 },
      exams: [{ ...tytExam("1", TODAY, [1, 1, 1, 1]), sections: [{ key: "fen", correct: 9.6, wrong: 30, parts: { fizik: { correct: 7, wrong: 3 } } }] }],
      questions: [{ id: "q", day: TODAY, subjectId: "tyt-turkce", topicId: getSubject("tyt-matematik")!.topics[0].id, correct: 3.7, wrong: -2, blank: 1 }],
    });
    expect(data.goals.nets).toEqual({ cografya: 5, turkce: 40 });
    expect(data.goals.rank).toBe(12);
    const [fen] = data.exams[0].sections;
    expect(Number.isInteger(fen.correct) && Number.isInteger(fen.wrong)).toBe(true);
    expect(fen.correct + fen.wrong).toBeLessThanOrEqual(20);
    expect(fen.parts!.fizik.correct + fen.parts!.fizik.wrong).toBeLessThanOrEqual(7);
    expect(data.questions[0]).toMatchObject({ topicId: null, correct: 4, wrong: 0 });
  });
  it("tek etkin program kalır; hafta ve ay planı takvimde görünen güne oturur", () => {
    const data = normalize({
      ...dataWith({ plans: [plan([]), plan([], { id: "p2" })] }),
      calendar: [["w", "WEEK"], ["m", "MONTH"], ["d", "DAY"]].map(([id, scope]) => ({ id, scope, day: "2026-12-23", topicId: null, title: "x", done: false })),
    });
    expect(data.plans.map((item) => item.active)).toEqual([true, false]);
    expect(data.calendar.map((item) => item.day)).toEqual(["2026-12-21", "2026-12-01", "2026-12-23"]);
  });
  it("kaynakta biten, toplamı aşamaz; adsız kaynak alınmaz", () => {
    const book = { id: "k", name: "Kitap", subjectId: "yok", unit: "cilt", total: 40, done: 90, last: "dün", createdAt: 1 };
    const { books } = normalize({ ...emptyData(), books: [book, { ...book, id: "b", name: "" }] });
    expect(books).toHaveLength(1);
    expect(books[0]).toMatchObject({ subjectId: null, unit: "test", total: 40, done: 40, last: null });
  });
});
