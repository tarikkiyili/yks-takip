// @vitest-environment node
import { AsyncLocalStorage } from "node:async_hooks";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LIMITS } from "@/lib/server/api";
import { emptyData } from "@/lib/store/defaults";
import type { AppData } from "@/lib/store/types";
import { dataWith } from "../factory";
import { makeServer } from "./account-kit";

/* Her sekme kendi modülleri, belgesi ve ağıyla çalışır; aynı cihazın sekmeleri depolamayı paylaşır. */

const DATA = "yks-takip:veri";
let server: Awaited<ReturnType<typeof makeServer>>;
beforeAll(async () => { server = await makeServer(); });

interface Device { items: Map<string, string>; idb: IDBFactory; tabs: Tab[]; lock: Promise<unknown>; full: boolean }
type Net = (path: string, method: string) => Promise<Response | void> | Response | void;
interface Tab {
  device: Device; globals: Record<string, unknown>; before: Net; after: Net; calls: string[]; online: boolean;
  run: <T>(work: () => T) => T;
  engine: typeof import("@/lib/sync/engine"); store: typeof import("@/lib/store"); images: typeof import("@/lib/store/images"); sync: typeof import("@/lib/sync/store");
  stop?: () => void; events: string[];
}
const scope = new AsyncLocalStorage<Tab>();
const NAMES = ["window", "document", "navigator", "localStorage", "indexedDB", "fetch"];
const originals = Object.fromEntries(NAMES.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
const outside = Object.fromEntries(NAMES.map((name) => [name, (globalThis as Record<string, unknown>)[name]]));
beforeAll(() => {
  for (const name of NAMES) Object.defineProperty(globalThis, name, { configurable: true, get: () => { const tab = scope.getStore(); return tab ? tab.globals[name] : outside[name]; } });
  return () => { for (const name of NAMES) if (originals[name]) Object.defineProperty(globalThis, name, originals[name]!); else delete (globalThis as Record<string, unknown>)[name]; };
});

const makeDevice = (): Device => ({ items: new Map(), idb: new IDBFactory(), tabs: [], lock: Promise.resolve(), full: false });

async function openTab(device: Device): Promise<Tab> {
  const tab = { device, calls: [], events: [], online: true, before: () => {}, after: () => {}, run: (work) => scope.run(tab, work) } as Partial<Tab> as Tab;
  const tell = (key: string) => {
    for (const other of device.tabs) if (other !== tab) setTimeout(() => other.run(() => (other.globals.window as EventTarget).dispatchEvent(Object.assign(new Event("storage"), { key }))), 1);
  };
  tab.globals = {
    window: new EventTarget(),
    document: Object.assign(new EventTarget(), { visibilityState: "visible" }),
    navigator: {
      get onLine() { return tab.online; },
      locks: { request: (_: string, work: () => Promise<unknown>) => { const result = device.lock.then(work); device.lock = result.catch(() => {}); return result; } },
    },
    indexedDB: device.idb,
    localStorage: {
      getItem: (key: string) => device.items.get(key) ?? null,
      setItem: (key: string, value: string) => { if (device.full && key === DATA) throw new Error("QuotaExceededError"); device.items.set(key, value); tell(key); },
      removeItem: (key: string) => { device.items.delete(key); tell(key); },
    },
    fetch: async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      const path = url.replace("/api/", "");
      tab.calls.push(`${method} ${path}`);
      const aborted = new Promise<never>((_, reject) => init.signal?.addEventListener("abort", () => reject(new DOMException("iptal", "AbortError"))));
      aborted.catch(() => {});
      const work = async () => {
        if (!tab.online) throw new TypeError("Failed to fetch");
        const early = await tab.before(path, method);
        if (early) return early;
        const user = new Headers(init.headers).get("authorization")?.replace("Bearer ", "") ?? null;
        const rest = { ...init, signal: undefined };
        const response = await server.handle(new Request(`http://yerel${url}`, rest), user);
        return (await tab.after(path, method)) ?? response;
      };
      return Promise.race([work(), aborted]);
    },
  };
  device.tabs.push(tab);
  await tab.run(async () => {
    vi.resetModules();
    tab.engine = await import("@/lib/sync/engine");
    tab.store = await import("@/lib/store");
    tab.images = await import("@/lib/store/images");
    tab.sync = await import("@/lib/sync/store");
  });
  opened.push(tab);
  return tab;
}
const opened: Tab[] = [];

const signIn = async (tab: Tab, userId: string) => {
  await tab.run(async () => {
    tab.stop = tab.engine.startSync({ userId, getToken: async () => userId }, { imported: () => tab.events.push("aktarıldı"), erased: () => tab.events.push("silindi") });
    await tab.engine.syncNow();
  });
};
/** Clerk oturumu kapanınca arayüzün yaptığı. */
const signOut = (tab: Tab) => tab.run(() => { tab.stop?.(); tab.stop = undefined; });
const leave = async (tab: Tab) => { const sent = await tab.run(() => tab.engine.leave()); signOut(tab); return sent; };
const sync = (tab: Tab) => tab.run(() => tab.engine.syncNow());
const edit = (tab: Tab, change: (data: AppData) => AppData) => tab.run(() => tab.store.update(change));
const data = (tab: Tab) => tab.run(() => tab.store.getData());
const status = (tab: Tab) => tab.engine.getSync();
const remote = async (user: string) => (await server.json(user, "GET", "veri/")).data as AppData | null;
/** Sekmeyi kapatıp yeniden açar: bellek gider, depolama kalır. */
const reopen = async (tab: Tab) => {
  signOut(tab);
  tab.run(() => tab.store.flush());
  tab.device.tabs = tab.device.tabs.filter((item) => item !== tab);
  return openTab(tab.device);
};

const session = (id: string, minutes = 30) => ({ id, day: "2026-12-23", minutes, subjectId: null, notes: "", createdAt: 1 });
const add = (id: string, minutes?: number) => (current: AppData): AppData => ({ ...current, sessions: [...current.sessions, session(id, minutes)] });
const drop = (id: string) => (current: AppData): AppData => ({ ...current, sessions: current.sessions.filter((item) => item.id !== id) });
const start = (current: AppData): AppData => ({ ...current, profile: { ...current.profile, onboarded: true } });
const mistake = (id: string) => (current: AppData): AppData => ({
  ...current,
  mistakes: [...current.mistakes, { id, subjectId: "tyt-matematik", topicId: null, source: "", note: "", answer: "", reason: "bilgi", hasImage: true, solved: false, next: "2026-12-24", tries: 0, day: "2026-12-23", createdAt: 1 }],
});
const ids = (value: AppData | null) => (value?.sessions ?? []).map((item) => item.id).sort();
const picture = (text: string) => new Blob([text], { type: "image/webp" });
const deferred = () => { let open = () => {}; const gate = new Promise<void>((resolve) => { open = resolve; }); return { gate, open }; };

beforeEach(async () => { await server.clear(); server.closeUser = async () => {}; });
afterEach(() => { vi.useRealTimers(); for (const tab of opened.splice(0)) signOut(tab); });

/** Aynı hesapta, ikisi de eşitlenmiş iki cihaz. */
async function pair() {
  const [one, two] = [await openTab(makeDevice()), await openTab(makeDevice())];
  edit(one, (current) => add("ortak")(start(current)));
  await signIn(one, "a");
  await signIn(two, "a");
  return [one, two] as const;
}

describe("iki cihaz", () => {
  it("boş cihaz her şeyi alır ve hesabı boşaltmaz", async () => {
    const [one, two] = await pair();
    expect(ids(data(two))).toEqual(["ortak"]);
    expect(data(two).profile.onboarded).toBe(true);
    expect(ids(await remote("a"))).toEqual(["ortak"]);
    expect(two.calls.some((call) => call.startsWith("PUT"))).toBe(false);
    expect(status(one)).toMatchObject({ status: "saved", message: "" });
  });

  it("çevrimdışı yapılan değişiklikler birleşir", async () => {
    const [one, two] = await pair();
    one.online = two.online = false;
    edit(one, add("bir"));
    edit(two, add("iki"));
    expect([await sync(one), await sync(two)]).toEqual([false, false]);
    expect(status(one).status).toBe("offline");
    one.online = two.online = true;
    await sync(one);
    await sync(two);
    await sync(one);
    for (const value of [data(one), data(two), await remote("a")]) expect(ids(value)).toEqual(["bir", "iki", "ortak"]);
  });

  it("silinen geri gelmez, bir yanda değiştirilen silinmez", async () => {
    const [one, two] = await pair();
    edit(one, add("silinecek"));
    await sync(one);
    await sync(two);
    edit(one, (current) => drop("ortak")(drop("silinecek")(current)));
    edit(two, (current) => ({ ...current, sessions: current.sessions.map((item) => (item.id === "ortak" ? { ...item, minutes: 99 } : item)) }));
    await sync(one);
    await sync(two);
    await sync(one);
    for (const value of [data(one), data(two)]) expect(value.sessions.map((item) => [item.id, item.minutes])).toEqual([["ortak", 99]]);
  });

  it("aynı anda yazınca ikisi de kalır", async () => {
    const [one, two] = await pair();
    edit(one, add("bir"));
    edit(two, add("iki"));
    await Promise.all([sync(one), sync(two)]);
    await sync(one);
    await sync(two);
    for (const value of [data(one), data(two)]) expect(ids(value)).toEqual(["bir", "iki", "ortak"]);
  });

  it("aynı anda ilk kez giren iki misafirin kayıtları toplanır", async () => {
    const [one, two] = [await openTab(makeDevice()), await openTab(makeDevice())];
    edit(one, (current) => add("bir")(start(current)));
    edit(two, (current) => add("iki")(start(current)));
    await Promise.all([signIn(one, "a"), signIn(two, "a")]);
    await sync(one);
    await sync(two);
    for (const value of [data(one), data(two), await remote("a")]) expect(ids(value)).toEqual(["bir", "iki"]);
  });
});

describe("istek sürerken", () => {
  it.each([["GET", "before"], ["GET", "after"], ["PUT", "before"], ["PUT", "after"]] as const)("%s %s sırasında girilen kayıt kaybolmaz", async (method, when) => {
    const [one, two] = await pair();
    edit(two, add("iki"));
    await sync(two);
    edit(one, add("bir"));
    let done = false;
    one[when] = (path, used) => {
      if (used !== method || done) return;
      done = true;
      edit(one, add("arada"));
    };
    await sync(one);
    await sync(one);
    expect(done).toBe(true);
    for (const value of [data(one), await remote("a")]) expect(ids(value)).toEqual(["arada", "bir", "iki", "ortak"]);
  });

  it("yazılıp yanıtı kaybolan istek yinelenince çoğalmaz", async () => {
    const [one] = await pair();
    edit(one, add("bir"));
    one.after = (_, method) => { if (method === "PUT") throw new TypeError("koptu"); };
    expect(await sync(one)).toBe(false);
    one.after = () => {};
    edit(one, add("sonra"));
    await sync(one);
    for (const value of [data(one), await remote("a")]) expect(ids(value)).toEqual(["bir", "ortak", "sonra"]);
  });
});

describe("hesap değişimi", () => {
  it("misafirin kayıtları ilk girişte hesaba eklenir", async () => {
    const [one] = await pair();
    await leave(one);
    edit(one, (current) => add("misafir")(start(current)));
    await signIn(one, "a");
    for (const value of [data(one), await remote("a")]) expect(ids(value)).toEqual(["misafir", "ortak"]);
  });

  it("başka hesap girince kayıtlar karışmaz, gönderilmeyen sahibini bekler", async () => {
    const [one] = await pair();
    one.online = false;
    edit(one, add("a-gizli"));
    signOut(one);
    one.online = true;
    await signIn(one, "b");
    expect(ids(data(one))).toEqual([]);
    edit(one, (current) => add("b-kaydı")(start(current)));
    await sync(one);
    expect(ids(await remote("b"))).toEqual(["b-kaydı"]);
    expect(ids(await remote("a"))).toEqual(["ortak"]);
    signOut(one);
    await signIn(one, "a");
    for (const value of [data(one), await remote("a")]) expect(ids(value)).toEqual(["a-gizli", "ortak"]);
    expect(ids(await remote("b"))).toEqual(["b-kaydı"]);
  });

  it("sunucuya hiç ulaşamadan girilen kayıtlar da sahibini bekler", async () => {
    const tab = await openTab(makeDevice());
    tab.before = () => Response.json({ error: "bozuk" }, { status: 500 });
    await signIn(tab, "a");
    expect(status(tab)).toMatchObject({ status: "error", message: "bozuk" });
    edit(tab, (current) => add("a-ilk")(start(current)));
    signOut(tab);
    tab.before = () => {};
    await signIn(tab, "b");
    expect(ids(data(tab))).toEqual([]);
    expect(await remote("b")).toBeNull();
    signOut(tab);
    await signIn(tab, "a");
    expect(ids(await remote("a"))).toEqual(["a-ilk"]);
  });

  it("giriş sürerken hesap değişirse eski yanıt yeni hesaba yazılmaz", async () => {
    const [one, two] = await pair();
    signOut(two);
    await leave(one);
    const { gate, open } = deferred();
    one.after = async (path, method) => { if (method === "GET" && path.startsWith("veri")) await gate; };
    const first = signIn(one, "a");
    await new Promise((resolve) => setTimeout(resolve, 60));
    one.after = () => {};
    const second = signIn(one, "b");
    open();
    await Promise.all([first, second]);
    expect(ids(data(one))).toEqual([]);
    expect(await remote("b")).toBeNull();
    expect(ids(await remote("a"))).toEqual(["ortak"]);
  });
});

describe("çıkış", () => {
  it("son kaydı gönderir, sonra cihazı temizler", async () => {
    const [one] = await pair();
    edit(one, add("son"));
    expect(await leave(one)).toBe(true);
    expect(ids(await remote("a"))).toEqual(["ortak", "son"]);
    expect(data(one)).toEqual(emptyData());
    expect(one.device.items.get("yks-takip:hesap")).toBeUndefined();
    expect(one.device.items.get(DATA)).not.toContain("ortak");
    await signIn(one, "a");
    expect(ids(data(one))).toEqual(["ortak", "son"]);
  });

  it("gönderilemeyeni fotoğrafıyla saklar, aynı hesap dönünce geri getirir", async () => {
    const [one] = await pair();
    one.before = () => Response.json({ error: "bozuk" }, { status: 500 });
    await one.run(() => one.images.putImage("m1", picture("resim")));
    edit(one, (current) => mistake("m1")(add("kalan")(current)));
    expect(await leave(one)).toBe(false);
    expect(data(one)).toEqual(emptyData());
    expect(await one.run(() => one.images.imageIds())).toEqual([]);
    one.before = () => {};
    await signIn(one, "a");
    expect(ids(await remote("a"))).toEqual(["kalan", "ortak"]);
    expect(await server.json("a", "GET", "foto/")).toEqual({ ids: ["m1"] });
  });

  it("yarıda kalan eşitleme çıkıştan sonra cihaza yazamaz, dönüşte hiçbir şey silinmiş sayılmaz", async () => {
    const [one] = await pair();
    edit(one, add("yolda"));
    const { gate, open } = deferred();
    one.after = async (_, method) => { if (method === "PUT") await gate; };
    const leaving = leave(one);
    await leaving;
    open();
    expect(data(one)).toEqual(emptyData());
    one.after = () => {};
    await signIn(one, "a");
    for (const value of [data(one), await remote("a")]) expect(ids(value)).toEqual(["ortak", "yolda"]);
  }, 15_000);
});

describe("iki sekme", () => {
  it("birinin eklediğini öteki silmez", async () => {
    const [one] = await pair();
    const tab = await openTab(one.device);
    await signIn(tab, "a");
    edit(tab, add("ikinci-sekme"));
    await Promise.all([sync(tab), sync(one)]);
    edit(one, add("birinci-sekme"));
    await Promise.all([sync(one), sync(tab)]);
    await sync(tab);
    for (const value of [data(one), data(tab), await remote("a")]) expect(ids(value)).toEqual(["birinci-sekme", "ikinci-sekme", "ortak"]);
  });

  it("birinde çıkınca öteki cihazı yeniden doldurmaz", async () => {
    const [one] = await pair();
    const tab = await openTab(one.device);
    await signIn(tab, "a");
    await leave(one);
    await sync(tab);
    expect(status(tab).status).toBe("off");
    expect(data(tab)).toEqual(emptyData());
    expect(one.device.items.get(DATA)).not.toContain("ortak");
    expect(ids(await remote("a"))).toEqual(["ortak"]);
  });

  it("birinde hesap değişince ötekinde açık kalan eski hesap araya girmez", async () => {
    const [one] = await pair();
    const tab = await openTab(one.device);
    await signIn(tab, "a");
    signOut(one);
    await signIn(one, "b");
    edit(one, (current) => add("b-kaydı")(start(current)));
    await sync(one);
    await sync(tab);
    expect(status(tab).status).toBe("off");
    expect(ids(data(one))).toEqual(["b-kaydı"]);
    expect(ids(await remote("a"))).toEqual(["ortak"]);
  });
});

describe("cihaz depolaması", () => {
  it.each([["temizlenirse", undefined], ["bozulursa", "{bozuk"]])("%s hesap boşaltılmaz, kayıtlar geri gelir", async (_, raw) => {
    const [one] = await pair();
    const next = await reopen(one);
    if (raw) next.device.items.set(DATA, raw);
    else next.device.items.clear();
    await signIn(next, "a");
    for (const value of [data(next), await remote("a")]) expect(ids(value)).toEqual(["ortak"]);
  });

  it("temizlenip çevrimdışı kullanılmaya devam edilse de hesap boşaltılmaz", async () => {
    const [one] = await pair();
    const next = await reopen(one);
    next.device.items.clear();
    edit(next, (current) => add("yeni")(start(current)));
    await signIn(next, "a");
    for (const value of [data(next), await remote("a")]) expect(ids(value)).toEqual(["ortak", "yeni"]);
  });

  it("doluyken eşitlenen veri, yeniden açılınca silinmiş sayılmaz", async () => {
    const [one, two] = await pair();
    edit(two, add("öteki"));
    await sync(two);
    one.device.full = true;
    edit(one, add("sığmayan"));
    expect(await sync(one)).toBe(false);
    expect(status(one)).toMatchObject({ status: "error", message: expect.stringContaining("depolama alanı") });
    const next = await reopen(one);
    next.device.full = false;
    await signIn(next, "a");
    await sync(two);
    // Sığmayan kayıt yalnızca bellekteydi; hesaptakiler ise eksilmez.
    for (const value of [data(next), await remote("a"), data(two)]) expect(ids(value)).toEqual(expect.arrayContaining(["ortak", "öteki"]));
  });

  it("kullanıcının bilerek sildiği her şey hesaptan da silinir", async () => {
    const [one, two] = await pair();
    edit(one, () => emptyData());
    await sync(one);
    await sync(two);
    expect(ids(await remote("a"))).toEqual([]);
    expect(ids(data(two))).toEqual([]);
  });
});

describe("sorunlar", () => {
  it("hesaptaki veri okunamıyorsa cihaz ve hesap olduğu gibi kalır", async () => {
    const [one] = await pair();
    await server.query(`update yks_state set data = '{"version": 9, "profile": {}}', version = 7`);
    edit(one, add("bir"));
    expect(await sync(one)).toBe(false);
    expect(status(one)).toMatchObject({ status: "error", message: expect.stringContaining("Sayfayı yenile") });
    expect(ids(data(one))).toEqual(["bir", "ortak"]);
    expect((await server.query(`select data->>'version' as v from yks_state`))[0].v).toBe("9");
  });

  it("eskimiş anahtar bir kez yenilenir; oturum bitmişse kayıtlar durur ve dönünce gider", async () => {
    const [one] = await pair();
    let first = true;
    one.before = () => { if (first) { first = false; return Response.json({}, { status: 401 }); } };
    expect(await sync(one)).toBe(true);
    one.before = () => Response.json({ error: "Önce giriş yap." }, { status: 401 });
    edit(one, add("bir"));
    expect(await sync(one)).toBe(false);
    expect(status(one).status).toBe("error");
    signOut(one);
    edit(one, add("çıkıkken"));
    one.before = () => {};
    await signIn(one, "a");
    expect(ids(await remote("a"))).toEqual(["bir", "ortak", "çıkıkken"]);
  });

  it("başarısız denemeler giderek seyrekleşir, düzelince olağana döner", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    const tab = await openTab(makeDevice());
    tab.online = false;
    const pump = async (ms: number) => { await tab.run(() => vi.advanceTimersByTimeAsync(ms)); for (let turn = 0; turn < 60; turn += 1) await new Promise((resolve) => setImmediate(resolve)); };
    await signIn(tab, "a");
    await pump(0);
    const at: number[] = [];
    for (let second = 1; second <= 90; second += 1) {
      const before = tab.calls.length;
      await pump(1000);
      if (tab.calls.length > before) at.push(second);
    }
    expect(at.length).toBeGreaterThanOrEqual(3);
    expect(at.length).toBeLessThanOrEqual(4);
    const gaps = at.slice(1).map((value, index) => value - at[index]);
    for (let index = 1; index < gaps.length; index += 1) expect(gaps[index]).toBeGreaterThan(gaps[index - 1]);
    tab.online = true;
    tab.run(() => (tab.globals.window as EventTarget).dispatchEvent(new Event("online")));
    await pump(10);
    expect(status(tab).status).toBe("saved");
    // Boştaki sekme veritabanını uyandırmaz.
    const before = tab.calls.length;
    await pump(4 * 60_000);
    expect(tab.calls.length).toBe(before);
    await pump(61_000);
    expect(tab.calls.length).toBe(before + 1);
  });
});

describe("fotoğraf", () => {
  it("gönderilir, öteki cihaza iner, değişince yeniden gönderilir", async () => {
    const [one, two] = await pair();
    await one.run(() => one.images.putImage("m1", picture("eski")));
    edit(one, mistake("m1"));
    await sync(one);
    await sync(two);
    expect(await (await two.run(() => two.engine.fetchImage("m1")))?.text()).toBe("eski");
    expect(await two.run(() => two.images.imageIds())).toEqual(["m1"]);
    // Değişiklik çevrimdışı yapılıp uygulama kapatılsa da unutulmaz.
    signOut(one);
    await one.run(async () => { await one.images.putImage("m1", picture("yeni")); one.engine.imageChanged("m1"); });
    await one.run(() => new Promise((resolve) => setTimeout(resolve, 20)));
    const next = await reopen(one);
    await signIn(next, "a");
    expect(await (await server.send("a", "GET", "foto/m1/")).text()).toBe("yeni");
    const puts = () => next.calls.filter((call) => call.startsWith("PUT foto")).length;
    const before = puts();
    await sync(next);
    expect(puts()).toBe(before);
  });

  it("alan dolu veya biri başarısızsa kayıtlar ve öteki fotoğraflar yine gider", async () => {
    const [one] = await pair();
    const { imageTotal } = LIMITS;
    LIMITS.imageTotal = 10;
    try {
      for (const [id, text] of [["m1", "x".repeat(20)], ["m2", "kucuk"], ["m3", "abc"]]) {
        await one.run(() => one.images.putImage(id, picture(text)));
        edit(one, mistake(id));
      }
      let fail = true;
      one.before = (path) => { if (fail && path.includes("m2")) return Response.json({}, { status: 500 }); };
      expect(await sync(one)).toBe(true);
      expect((await remote("a"))?.mistakes).toHaveLength(3);
      expect(await server.json("a", "GET", "foto/")).toEqual({ ids: ["m3"] });
      expect(status(one)).toMatchObject({ status: "saved", message: expect.stringContaining("1 fotoğraf hesabındaki alana sığmadı") });
      fail = false;
      await sync(one);
      expect((await server.json("a", "GET", "foto/")).ids.sort()).toEqual(["m2", "m3"]);
      // Sığmayan boşuna yeniden gönderilmez, çıkışta saklanır.
      expect(one.calls.filter((call) => call === "PUT foto/m1/")).toHaveLength(1);
      expect(await leave(one)).toBe(false);
    } finally {
      LIMITS.imageTotal = imageTotal;
    }
  });
});

describe("hesabı silme", () => {
  it("cihazdaki kopya hiç açılmamış fotoğraflarıyla kalır, başka cihaz veriyi geri yazmaz", async () => {
    const [one, two] = await pair();
    await one.run(() => one.images.putImage("m1", picture("resim")));
    edit(one, mistake("m1"));
    await sync(one);
    await sync(two);
    await two.run(() => two.engine.eraseCloud());
    expect(ids(data(two))).toEqual(["ortak"]);
    expect(await two.run(() => two.images.imageIds())).toEqual(["m1"]);
    expect(await remote("a")).toBeNull();
    edit(one, add("sonradan"));
    await sync(one);
    expect(one.events).toEqual(["silindi"]);
    expect(await remote("a")).toBeNull();
    expect(ids(data(one))).toEqual(["ortak", "sonradan"]);
    // Yeni hesap açılınca sahipsiz kalan kayıtlar ona eklenir.
    signOut(two);
    await signIn(two, "yeni");
    expect(ids(await remote("yeni"))).toEqual(["ortak"]);
    expect(await server.json("yeni", "GET", "foto/")).toEqual({ ids: ["m1"] });
  });

  it("silindiğini öğrenemeden hesap değiştiren cihazın kayıtları da kaybolmaz", async () => {
    const [one, two] = await pair();
    signOut(one);
    await two.run(() => two.engine.eraseCloud());
    await signIn(one, "yeni");
    expect(ids(data(one))).toEqual(["ortak"]);
    expect(ids(await remote("yeni"))).toEqual(["ortak"]);
  });

  it("yarıda kalırsa söylenir, yeniden denenebilir ve silinenler geri yazılmaz", async () => {
    const [one] = await pair();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    one.online = false;
    await expect(one.run(() => one.engine.eraseCloud())).rejects.toThrow();
    one.online = true;
    expect(ids(await remote("a"))).toEqual(["ortak"]);
    expect(await sync(one)).toBe(true);
    let tries = 0;
    server.closeUser = async () => { tries += 1; if (tries === 1) throw new Error("ulaşılamadı"); };
    await expect(one.run(() => one.engine.eraseCloud())).rejects.toThrow("kapatılamadı");
    edit(one, add("sonra"));
    await sync(one);
    expect(await remote("a")).toBeNull();
    await one.run(() => one.engine.eraseCloud());
    expect(tries).toBe(2);
    expect(ids(data(one))).toEqual(["ortak", "sonra"]);
    log.mockRestore();
  });
});

it("eski sürümden aktarım bir kez bildirilir", async () => {
  const tab = await openTab(makeDevice());
  tab.after = async (path, method) => method === "GET" && path === "veri/" ? Response.json({ data: dataWith({ profile: { ...emptyData().profile, onboarded: true } }), version: 1, imported: true }) : undefined;
  await signIn(tab, "a");
  await sync(tab);
  expect(tab.events).toEqual(["aktarıldı"]);
});
