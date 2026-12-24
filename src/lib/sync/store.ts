import type { AppData } from "@/lib/store/types";

/** Eşitleme kaydı IndexedDB'de durur; localStorage'ın dar alanını kullanmaz. */
export interface SyncRecord {
  /** Cihazdaki verinin sahibi. Boşsa hesap bu cihazda kapatılmıştır. */
  userId: string;
  version: number;
  /** Hesapla son aynı olunan veri; henüz hiç eşitlenmediyse null */
  base: AppData | null;
}
export interface Parked {
  data: AppData;
  record: SyncRecord;
  /** Hesaba henüz gönderilememiş fotoğraflar */
  images: Array<[id: string, image: Blob]>;
}

const DB = "yks-takip-hesap";
const STORE = "kayit";

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

const read = <T,>(key: string) => run("readonly", (store) => store.get(key) as IDBRequest<T | undefined>);
const write = (key: string, value: unknown) => run("readwrite", (store) => store.put(value, key));
const drop = (key: string) => run("readwrite", (store) => store.delete(key));

export const getRecord = () => read<SyncRecord>("son");
export const setRecord = (record: SyncRecord) => write("son", record);
/** Başka hesaba geçilince gönderilememiş kayıtlar, sahibi dönene kadar burada bekler. */
export const getParked = (userId: string) => read<Parked>(`bekleyen:${userId}`);
export const park = (userId: string, value: Parked) => write(`bekleyen:${userId}`, value);
export const unpark = (userId: string) => drop(`bekleyen:${userId}`);

/* Fotoğraf değişince kimliği aynı kalır; yeniden gönderilecekler değişme anıyla burada tutulur. */
type Changed = Record<string, number>;
const CHANGED = "degisen-foto";
export const getChanged = async () => (await read<Changed>(CHANGED)) ?? {};
export const amendChanged = (change: (value: Changed) => Changed) =>
  run("readwrite", (store) => {
    const request = store.get(CHANGED) as IDBRequest<Changed | undefined>;
    request.onsuccess = () => store.put(change(request.result ?? {}), CHANGED);
    return request;
  });
