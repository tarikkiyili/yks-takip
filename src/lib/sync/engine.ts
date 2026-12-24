import { useSyncExternalStore } from "react";
import { DATA_KEY, flush, getData, onChange, update } from "@/lib/store";
import { emptyData } from "@/lib/store/defaults";
import { clearImages, getImage, putImage } from "@/lib/store/images";
import { InvalidDataError, normalize } from "@/lib/store/normalize";
import type { AppData } from "@/lib/store/types";
import { IDLE, setTimer } from "@/lib/timer";
import { isBlank, mergeData, same } from "./merge";
import { amendChanged, getChanged, getParked, getRecord, park, setRecord, unpark, type SyncRecord } from "./store";

export type SyncStatus =
  | "off"
  /** Hesap ilk kez açılıyor, kayıtlar getiriliyor */
  | "loading"
  | "saving" | "saved" | "offline" | "error";
export interface SyncState {
  status: SyncStatus;
  savedAt: number | null;
  message: string;
}

const PUSH_DELAY = 2000;
/** Sık sorulmaz: ücretsiz veritabanı, sorulmadığı sürece uyur. */
const PULL_EVERY = 5 * 60_000;
const FRESH = 30_000;
const RETRY_FIRST = 5000;
const RETRY_MAX = 5 * 60_000;
const REQUEST_LIMIT = 60_000;
const OFF: SyncState = { status: "off", savedAt: null, message: "" };

let state = OFF;
const listeners = new Set<() => void>();
const set = (change: Partial<SyncState>) => {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
};
export const useSync = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => OFF,
  );
export const getSync = () => state;

export interface Account {
  userId: string;
  getToken: (options?: { skipCache?: boolean }) => Promise<string | null>;
}
interface Hooks {
  /** Eski sürümdeki kayıtlar getirildi */
  imported?: () => void;
  /** Hesaptaki veriler başka bir yerden silindi; cihazdakiler duruyor */
  erased?: () => void;
}
let account: Account | null = null;
let hooks: Hooks = {};
/** Bu oturum, cihazdaki verinin sahibini belirledi mi? */
let claimed = false;
let stopped = new AbortController();

function detach() {
  account = null;
  stopped.abort();
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}
/** Hesap kapandı veya değişti; süren iş sessizce bırakılır. */
class Stopped extends Error {}

const OFFLINE = "Hesabına şu an ulaşılamıyor. Kayıtların bu cihazda duruyor, bağlantı gelince gönderilir.";

/** Oturum anahtarıyla /api isteği. 409 yanıtını çağıran ele alır. */
export async function api(path: string, init: RequestInit = {}, who = account): Promise<Response> {
  if (!who) throw new ApiError("Oturumun kapanmış. Yeniden giriş yap.", 401);
  const limit = new AbortController();
  // Yanıtın gövdesi okunurken de geçerli; iş bittiyse etkisizdir.
  setTimeout(() => limit.abort(), REQUEST_LIMIT);
  stopped.signal.addEventListener("abort", () => limit.abort(), { once: true, signal: limit.signal });
  const aborted = new Promise<never>((_, reject) => {
    limit.signal.addEventListener("abort", () => reject(new TypeError("Süre doldu")), { once: true });
  });
  aborted.catch(() => {});
  const send = async (skipCache: boolean) => {
    const token = await Promise.race([who.getToken({ skipCache }), aborted]);
    if (!token) throw new ApiError("Oturumun kapanmış. Yeniden giriş yap.", 401);
    return fetch(`/api/${path}`, { ...init, signal: limit.signal, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  };
  let response = await send(false);
  // Bekleyen sekmede eskimiş anahtar bir kez yenilenir.
  if (response.status === 401) response = await send(true);
  if (!response.ok && response.status !== 409) {
    const text = await response.json().then((value: { error?: string }) => value.error, () => undefined);
    throw new ApiError(text ?? "Sunucuda bir sorun oldu. Biraz sonra yeniden denenecek.", response.status);
  }
  return response;
}
export async function apiJson<T>(path: string, init?: RequestInit, who = account): Promise<T> {
  return (await api(path, init, who)).json() as Promise<T>;
}

interface Reply {
  data?: unknown;
  version: number;
  imported?: boolean;
}

/* ---------- Cihazdaki veri ve sahibi ---------- */

/** localStorage'da durur; tarayıcı verisi temizlenirse onunla birlikte gider. */
const OWNER_KEY = "yks-takip:hesap";
/** Bu cihazdaki kayıtlar bir hesaba mı ait? Giriş hizmeti açılmadan da bilinir. */
export const hasOwner = () => typeof localStorage !== "undefined" && !!localStorage.getItem(OWNER_KEY);

let queue: Promise<unknown> = Promise.resolve();
/** Aynı veriye dokunan işler, öteki sekmelerdekiler de içinde, sırayla yapılır. */
function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(() => (navigator.locks ? navigator.locks.request("yks-takip-hesap", work) as Promise<T> : work()));
  queue = result.catch(() => {});
  return result;
}

/** Diskteki veri ekrandakiyle aynı mı? Diskte okunabilir bir şey yoksa null. */
function isStored(): boolean | null {
  const raw = localStorage.getItem(DATA_KEY);
  const data = getData();
  if (raw === null) return same(data, emptyData()) || null;
  if (raw === JSON.stringify(data)) return true;
  try {
    return same(normalize(JSON.parse(raw)), normalize(data));
  } catch {
    return null;
  }
}

/**
 * Ekrandaki verinin diskte de durduğunu doğrular. Kayıt diskteki veriden ileri
 * giderse, sonraki açılışta eksikler "kullanıcı sildi" sanılırdı.
 */
async function settle() {
  flush();
  // Başka sekmenin yazdığı veri buraya birazdan ulaşır.
  for (let wait = 0; wait < 10 && isStored() === false; wait += 1) await new Promise((resolve) => setTimeout(resolve, 50));
  if (isStored() === null) {
    update((data) => ({ ...data }));
    flush();
  }
  if (!isStored()) throw new ApiError("Tarayıcının depolama alanı dolu. Ayarlar'dan yedek al, sonra yer aç.", 0);
}

async function commit(record: SyncRecord) {
  await settle();
  localStorage.setItem(OWNER_KEY, record.userId);
  await setRecord(record);
  return record;
}

/** Cihazı sahipsiz bırakır. Açık kalan öteki sekmeler de bunu görünce durur. */
async function release() {
  localStorage.removeItem(OWNER_KEY);
  await setRecord({ userId: "", version: 0, base: null });
}

const photoIds = (data: AppData) => data.mistakes.filter((item) => item.hasImage).map((item) => item.id);

/** Cihazı boşaltır; hesaba gönderilememiş ne varsa sahibi için saklar. Hepsi gönderilmişse true döner. */
async function shelve(record: SyncRecord, uploads: Set<string> | null) {
  const data = getData();
  const lost = isBlank(data) && !!record.base && !isBlank(record.base);
  const changed = await getChanged();
  const images: Array<[string, Blob]> = [];
  for (const id of photoIds(data)) {
    const blob = !uploads?.has(id) || changed[id] ? await getImage(id) : undefined;
    if (blob) images.push([id, blob]);
  }
  const unsent = !lost && (record.base ? !same(data, record.base) : !same(data, emptyData()));
  if (unsent || images.length) await park(record.userId, { data, record, images });
  update(() => emptyData());
  setTimer(() => IDLE);
  await settle();
  await clearImages();
  await amendChanged(() => ({}));
  return !unsent && !images.length;
}

/* ---------- Eşitleme ---------- */

async function pass(who: Account) {
  const check = () => {
    if (account !== who) throw new Stopped();
  };
  /** Hesap silinmişse kayıtlar geri yazılmaz: silme isteği bütün cihazlarda geçerlidir. */
  const erased = async () => {
    await release();
    const { erased: tell } = hooks;
    detach();
    set(OFF);
    tell?.();
    return new Stopped();
  };
  /** Hesaptaki veriyi cihazdakiyle birleştirip ekrana yansıtır. */
  const adopt = async (base: AppData | null, reply: Reply) => {
    check();
    if (!reply.data) return commit({ userId: who.userId, version: reply.version, base: null });
    let remote: AppData;
    try {
      remote = normalize(reply.data);
    } catch (error) {
      if (error instanceof InvalidDataError) throw new ApiError("Hesabındaki kayıtlar açılamadı. Sayfayı yenile. Bu cihazdaki kayıtların duruyor.", 0);
      throw error;
    }
    // Birleştirme ile yazma arasında bekleme yok; o sırada girilen kayıt kaybolmaz.
    update((local) => {
      const next = normalize(mergeData(base, local, remote));
      return same(next, local) ? local : next;
    });
    return commit({ userId: who.userId, version: reply.version, base: remote });
  };

  await settle();
  let record = await getRecord();
  check();
  if (claimed && record?.userId !== who.userId) {
    // Başka sekmede çıkış yapıldı veya hesap değişti; bu sekme cihaza dokunmaz.
    detach();
    set(OFF);
    throw new Stopped();
  }
  if (record?.userId && record.userId !== who.userId) {
    // Cihazda başka birinin kayıtları var: karıştırma, sahibi için sakla.
    const { gone } = await apiJson<{ gone: boolean }>(`silindi/?kim=${encodeURIComponent(record.userId)}`, {}, who);
    check();
    // Eski sahibi hesabını sildiyse kayıtlar sahipsizdir, yeni hesaba eklenir.
    if (!gone) await shelve(record, null);
    record = undefined;
  }
  if (!record?.userId) {
    const parked = await getParked(who.userId);
    if (parked) {
      for (const [id, image] of parked.images ?? []) {
        await putImage(id, image);
        await amendChanged((all) => ({ ...all, [id]: Date.now() }));
      }
      update((guest) => normalize(mergeData(null, guest, parked.data)));
    }
    record = await commit(parked?.record ?? { userId: who.userId, version: 0, base: null });
    if (parked) await unpark(who.userId);
  } else if (record.base && (!hasOwner() || (!claimed && isBlank(getData()) && !isBlank(record.base)))) {
    // Tarayıcı kayıtları kaybetmiş. Boşluk silme sayılmaz, hesaptakiler geri gelir.
    record = await commit({ ...record, version: 0, base: null });
  }
  claimed = true;
  check();

  if (!getData().profile.onboarded) set({ status: "loading" });
  const reply = await apiJson<Reply>(record.version ? `veri/?surum=${record.version}` : "veri/", {}, who);
  if (reply.version !== record.version) {
    if (!reply.data && reply.version && record.base) throw await erased();
    record = await adopt(record.base, reply);
    if (reply.imported) hooks.imported?.();
  }
  for (let attempt = 0; attempt < 5; attempt += 1) {
    check();
    const sent = getData();
    if (record.base ? same(sent, record.base) : isBlank(sent) && !sent.profile.onboarded) return;
    const response = await api("veri/", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: sent, version: record.version }),
    }, who);
    const answer = (await response.json()) as Reply;
    check();
    if (response.status !== 409) record = await commit({ userId: who.userId, version: answer.version, base: sent });
    else if (!answer.data && answer.version && record.base) throw await erased();
    else record = await adopt(record.base, answer);
  }
}

/* ---------- Fotoğraflar ---------- */

/** Hesapta olduğu bilinen fotoğraflar */
let uploaded: Set<string> | null = null;
/** Sunucunun kabul etmediği fotoğraflar; bu oturumda boşuna yeniden gönderilmez. */
const refused = new Set<string>();

/** Bir fotoğrafın gönderilememesi ötekileri ve kayıtları engellemez. Kullanıcıya söylenecek bir şey varsa onu döndürür. */
async function pushImages(who: Account) {
  const wanted = photoIds(getData());
  if (!wanted.length) return "";
  uploaded ??= new Set((await apiJson<{ ids: string[] }>("foto/", {}, who)).ids);
  const changed = await getChanged();
  let failed = 0;
  for (const id of wanted) {
    if (account !== who) throw new Stopped();
    if ((uploaded.has(id) || refused.has(id)) && !changed[id]) continue;
    const blob = await getImage(id);
    if (!blob) continue;
    try {
      const response = await api(`foto/${encodeURIComponent(id)}/`, { method: "PUT", headers: { "Content-Type": blob.type }, body: blob }, who);
      if (!response.ok) throw new ApiError("Fotoğraflar gönderilemedi. Biraz sonra yeniden denenecek.", response.status);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status === 401) throw error;
      if ([400, 413, 415].includes(error.status)) refused.add(id);
      else failed += 1;
      continue;
    }
    uploaded.add(id);
    refused.delete(id);
    // Gönderilirken yeniden değiştiyse sırada kalır.
    if (changed[id]) await amendChanged((all) => {
      const rest = { ...all };
      if (rest[id] === changed[id]) delete rest[id];
      return rest;
    });
  }
  const full = wanted.filter((id) => refused.has(id)).length;
  if (full) return `Kayıtların hesabında. ${full} fotoğraf hesabındaki alana sığmadı, yalnızca bu cihazda duruyor.`;
  return failed ? `Kayıtların hesabında. ${failed} fotoğraf henüz gönderilemedi, yeniden denenecek.` : "";
}
/** Değiştirilen fotoğraf aynı kimliği kullanır; yeniden gönderilmesi gerekir. */
export const imageChanged = (id: string) =>
  void amendChanged((all) => ({ ...all, [id]: Math.max(Date.now(), (all[id] ?? 0) + 1) })).catch(() => {});

/** Bu cihazda olmayan fotoğrafı hesaptan getirir ve saklar. */
export async function fetchImage(id: string): Promise<Blob | undefined> {
  const who = account;
  if (!who) return undefined;
  try {
    return await download(id, who);
  } catch {
    return undefined;
  }
}
async function download(id: string, who: Account) {
  const blob = await (await api(`foto/${encodeURIComponent(id)}/`, {}, who)).blob();
  if (account === who) await putImage(id, blob);
  return blob;
}

/* ---------- Zamanlama ---------- */

let running: { who: Account; done: Promise<boolean> } | null = null;
let again = false;

async function once(who: Account): Promise<boolean> {
  if (state.status !== "loading") set({ status: "saving" });
  try {
    const message = await exclusive(async () => {
      await pass(who);
      return pushImages(who);
    });
    if (account !== who) return false;
    set({ status: "saved", savedAt: Date.now(), message });
    return true;
  } catch (error) {
    if (account !== who || error instanceof Stopped) return false;
    if (error instanceof ApiError) set({ status: "error", message: error.message });
    // İnternet varken de sunucuya ulaşılamayabilir; kullanıcı için ikisi aynıdır.
    else if (!navigator.onLine || error instanceof TypeError || (error as Error).name === "AbortError") set({ status: "offline", message: OFFLINE });
    else {
      console.error(error);
      set({ status: "error", message: "Eşitleme tamamlanamadı. Kayıtların bu cihazda duruyor." });
    }
    return false;
  }
}

/** Hemen eşitler. Sürerken yeniden istenirse bitince bir tur daha döner. */
export function syncNow(): Promise<boolean> {
  const who = account;
  if (!who) return Promise.resolve(false);
  if (running?.who === who) {
    again = true;
    return running.done;
  }
  const run = { who, done: Promise.resolve(false) };
  run.done = (async () => {
    let ok = false;
    do {
      again = false;
      ok = await once(who);
    } while (again && ok && account === who);
    return ok;
  })().finally(() => {
    if (running === run) running = null;
  });
  running = run;
  return run.done;
}

/** Hesabı bağlar; dönen işlev bağlantıyı keser. */
export function startSync(who: Account, events: Hooks = {}) {
  detach();
  closing = null;
  stopped = new AbortController();
  account = who;
  hooks = events;
  uploaded = null;
  refused.clear();
  claimed = false;
  let push: ReturnType<typeof setTimeout> | undefined;
  let pull: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  const later = (delay: number) => {
    clearTimeout(pull);
    pull = setTimeout(() => (document.visibilityState === "visible" ? go() : later(PULL_EVERY)), delay);
  };
  const go = () => {
    clearTimeout(push);
    push = undefined;
    void syncNow().then((ok) => {
      if (account !== who) return;
      failures = ok ? 0 : failures + 1;
      // Sorun sürdükçe daha seyrek denenir.
      later(ok ? PULL_EVERY : Math.min(RETRY_MAX, RETRY_FIRST * 2 ** (failures - 1)));
    });
  };
  const stopWatching = onChange(() => {
    clearTimeout(push);
    push = setTimeout(go, PUSH_DELAY);
  });
  // Sekme gizlenirken bekleyeni gönder, görününce öteki cihazdan geleni al.
  const seen = () => {
    const visible = document.visibilityState === "visible";
    if (visible ? Date.now() - (state.savedAt ?? 0) > FRESH : push !== undefined) go();
  };
  document.addEventListener("visibilitychange", seen);
  window.addEventListener("online", go);
  set({ status: getData().profile.onboarded ? "saving" : "loading", savedAt: null, message: "" });
  go();
  return () => {
    clearTimeout(push);
    clearTimeout(pull);
    stopWatching();
    document.removeEventListener("visibilitychange", seen);
    window.removeEventListener("online", go);
    if (account !== who) return;
    detach();
    set(OFF);
  };
}

/**
 * Çıkıştan önce son kayıtları gönderir ve cihazı temizler. Gönderilemeyen bir
 * şey kaldıysa saklanır, aynı hesap bu cihazda yeniden açılınca geri gelir;
 * o zaman false döner.
 */
export async function leave(): Promise<boolean> {
  const who = account;
  if (!who) return true;
  await Promise.race([syncNow(), new Promise((resolve) => setTimeout(resolve, 6000))]);
  detach();
  try {
    return await exclusive(async () => {
      const record = (await getRecord()) ?? { userId: who.userId, version: 0, base: null };
      if (record.userId !== who.userId) return true;
      const safe = await shelve(record, uploaded);
      await release();
      return safe;
    });
  } finally {
    set(OFF);
  }
}

let closing: Account | null = null;
/** Hesabı içindeki her şeyle siler; cihazdaki kayıtlar, fotoğraflarıyla birlikte kalır. */
export async function eraseCloud() {
  const who = account ?? closing;
  if (!who) throw new ApiError("Oturumun kapanmış. Yeniden giriş yap.", 401);
  // Süren bir eşitleme silinenleri geri yazmasın diye sıra beklenir.
  const closed = await exclusive(async () => {
    for (const id of photoIds(getData())) {
      if (await getImage(id)) continue;
      await download(id, who).catch((error) => {
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      });
    }
    const reply = await apiJson<{ closed: boolean }>("veri/", { method: "DELETE" }, who);
    // Kayıtlar silindi; eşitleme durmazsa cihazdakiler geri yazılırdı.
    detach();
    await release();
    return reply.closed;
  });
  set(OFF);
  closing = closed ? null : who;
  if (!closed) throw new ApiError("Hesabındaki kayıtlar silindi ama hesabın kapatılamadı. Yeniden dene.", 502);
}
