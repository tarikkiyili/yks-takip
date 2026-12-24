import type { AppData } from "./types";
import { normalize } from "./normalize";
import { fetchImage } from "@/lib/sync/engine";
import { blobToDataUrl, dataUrlToBlob, deleteImage, getImage, imageIds, putImage } from "./images";

export interface Backup {
  app: "yks-takip";
  data: AppData;
  images: Record<string, string>;
}

export async function createBackup(data: AppData): Promise<Blob> {
  const images: Record<string, string> = {};
  for (const mistake of data.mistakes) {
    if (!mistake.hasImage) continue;
    // Başka cihazda eklenip burada hiç açılmamış fotoğraf hesaptan gelir.
    const blob = (await getImage(mistake.id).catch(() => undefined)) ?? (await fetchImage(mistake.id));
    if (blob) images[mistake.id] = await blobToDataUrl(blob);
  }
  const backup: Backup = { app: "yks-takip", data, images };
  return new Blob([JSON.stringify(backup)], { type: "application/json" });
}

export interface OpenedBackup {
  data: AppData;
  images: Array<readonly [id: string, image: Blob]>;
}

/** Dosyayı doğrular ve açar; cihazdaki hiçbir şeyi değiştirmez. */
export function readBackup(text: string): OpenedBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Dosya okunamadı. Uygulamadan aldığın .json yedeğini seç.");
  }
  const wrapper = parsed as Partial<Backup> | null;
  const data = normalize(wrapper?.data ?? parsed);
  const urls = wrapper?.images && typeof wrapper.images === "object" ? wrapper.images : {};
  const images = Object.entries(urls).flatMap(([id, url]) => {
    const blob = typeof url === "string" ? dataUrlToBlob(url) : null;
    return blob ? [[id, blob] as const] : [];
  });
  const stored = new Set(images.map(([id]) => id));
  return {
    images,
    data: {
      ...data,
      mistakes: data.mistakes.map((item) => ({ ...item, hasImage: item.hasImage && stored.has(item.id) })),
    },
  };
}

/**
 * Yedekteki fotoğrafları yazar, sonra depoya konacak veriyi döndürür. Eski
 * fotoğraflar geri alınabilsin diye durur; sonraki açılışta temizlenir.
 */
export async function applyBackup({ data, images }: OpenedBackup): Promise<AppData> {
  for (const [id, image] of images) await putImage(id, image);
  return { ...data, profile: { ...data.profile, onboarded: true } };
}

/** Kaydı silinmiş soruların fotoğraflarını temizler. */
export async function sweepImages(data: AppData) {
  const used = new Set(data.mistakes.filter((item) => item.hasImage).map((item) => item.id));
  for (const id of await imageIds()) if (!used.has(id)) await deleteImage(id);
}
