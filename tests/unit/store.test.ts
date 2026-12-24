import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyBackup, createBackup, readBackup, sweepImages } from "@/lib/store/backup";
import { emptyData } from "@/lib/store/defaults";
import { dataUrlToBlob, getImage, imageIds, putImage } from "@/lib/store/images";
import { InvalidDataError, normalize } from "@/lib/store/normalize";
import type { Mistake } from "@/lib/store/types";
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
