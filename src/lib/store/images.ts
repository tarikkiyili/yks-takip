/** Yanlış soru fotoğrafları. localStorage'a sığmadığı için IndexedDB'de durur. */
const DB = "yks-takip";
const STORE = "images";
const MAX_SIDE = 1400;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const putImage = (id: string, image: Blob) => run("readwrite", (store) => store.put(image, id));
export const getImage = (id: string) =>
  run<Blob | undefined>("readonly", (store) => store.get(id) as IDBRequest<Blob | undefined>);
export const deleteImage = (id: string) => run("readwrite", (store) => store.delete(id));
export const clearImages = () => run("readwrite", (store) => store.clear());
export const imageIds = async () =>
  (await run("readonly", (store) => store.getAllKeys())).map(String);

/** Telefondan gelen büyük fotoğrafı küçültür (yaklaşık 100-300 KB). */
export async function shrinkImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82));
  // WebP yazamayan tarayıcı sessizce, birkaç kat büyük PNG üretir.
  const webp = await encode("image/webp");
  const blob = webp?.type === "image/webp" ? webp : await encode("image/jpeg");
  if (!blob) throw new Error("Fotoğraf işlenemedi");
  return blob;
}

export async function blobToDataUrl(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:${blob.type};base64,${btoa(binary)}`;
}

/** Yalnızca gömülü resim adresini çözer; başka adrese istek atılmaz. */
export function dataUrlToBlob(url: string): Blob | null {
  const match = /^data:(image\/(?:webp|png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(url);
  if (!match) return null;
  const binary = atob(match[2]);
  return new Blob([Uint8Array.from(binary, (char) => char.charCodeAt(0))], { type: match[1] });
}
