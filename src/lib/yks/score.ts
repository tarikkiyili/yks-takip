import type { Track } from "./curriculum";
import { possibleNets } from "./sections";
import { EXAM_2026, PLACEMENT_2025, PLACEMENT_2026, type Row } from "./tables";

export type ScoreType = "TYT" | "SAY" | "SOZ" | "EA" | "DIL";
/** Bölüm anahtarı -> net */
export type Nets = Record<string, number>;

export const SCORE_LABEL: Record<ScoreType, string> = {
  TYT: "TYT", SAY: "Sayısal", SOZ: "Sözel", EA: "Eşit ağırlık", DIL: "Dil",
};

export const TRACK_SCORE: Record<Track, ScoreType> = {
  SAYISAL: "SAY", ESIT_AGIRLIK: "EA", SOZEL: "SOZ", DIL: "DIL", TYT: "TYT",
};

interface Formula {
  base: number;
  perNet: Record<string, number>;
}

/**
 * Net başına yaklaşık puan, 2026 (canlikoc.com, sonuç belgelerinden hesaplanmış).
 * ÖSYM katsayı yayımlamaz ama yöntemi denetlenebilir: TYT testlerinin birbirine
 * oranı her puan türünde, ortak AYT testlerininki de EA ve sözelde aynı olmalıdır;
 * bu tablo buna uyar. Kaynak ve sınırlar: docs/ARASTIRMA-2.md, bölüm 1.3.
 */
export const FORMULAS: Record<ScoreType, Formula> = {
  TYT: { base: 150.77, perNet: { turkce: 2.71, sosyal: 3.13, tyt_matematik: 3.25, fen: 2.58 } },
  SAY: {
    base: 121.77,
    perNet: {
      turkce: 1.23, sosyal: 1.42, tyt_matematik: 1.47, fen: 1.17,
      ayt_matematik: 3.02, fizik: 2.53, kimya: 2.52, biyoloji: 2.61,
    },
  },
  EA: {
    base: 123.59,
    perNet: {
      turkce: 1.2, sosyal: 1.38, tyt_matematik: 1.43, fen: 1.14,
      ayt_matematik: 2.94, edebiyat: 3.28, tarih: 2.37, cografya: 2.55,
    },
  },
  SOZ: {
    base: 122.83,
    perNet: {
      turkce: 1.14, sosyal: 1.32, tyt_matematik: 1.37, fen: 1.09,
      edebiyat: 3.13, tarih: 2.26, cografya: 2.43, tarih2: 3.24, cografya2: 2.93,
      felsefe: 4.2, din: 1.99,
    },
  },
  DIL: {
    base: 109.65,
    perNet: { turkce: 1.42, sosyal: 1.64, tyt_matematik: 1.71, fen: 1.35, ydt: 2.59 },
  },
};

const round2 = (value: number) => Math.round(value * 100) / 100;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Puanın hesaplanması için gereken en az başarı: TYT'de Türkçe veya Temel
 * Matematik'ten, alanda ise ilgili AYT/YDT testlerinin birinden 0,5 net.
 */
export function isScoreValid(type: ScoreType, nets: Nets) {
  const has = (key: string) => (nets[key] ?? 0) >= 0.5;
  if (!has("turkce") && !has("tyt_matematik")) return false;
  if (type === "TYT") return true;
  return Object.keys(FORMULAS[type].perNet)
    .filter((key) => !["turkce", "sosyal", "tyt_matematik", "fen"].includes(key))
    .some(has);
}

/** OBP eklenmemiş sınav puanı (100-500). Puan oluşmuyorsa null. */
export function examScore(type: ScoreType, nets: Nets): number | null {
  if (!isScoreValid(type, nets)) return null;
  const { base, perNet } = FORMULAS[type];
  const raw = Object.entries(perNet).reduce(
    (total, [key, weight]) => total + (nets[key] ?? 0) * weight,
    base,
  );
  return round2(clamp(raw, 100, 500));
}

/** Yerleştirme puanına eklenen diploma katkısı (en çok 60). */
export function diplomaBonus(diploma: number | null | undefined, placedLastYear = false) {
  if (diploma == null || !Number.isFinite(diploma) || diploma <= 0) return 0;
  const obp = clamp(diploma, 50, 100) * 5;
  return round2(obp * (placedLastYear ? 0.06 : 0.12));
}

const COLUMN: Record<ScoreType, 1 | 2 | 3 | 4 | 5> = { TYT: 1, SAY: 2, SOZ: 3, EA: 4, DIL: 5 };

export type RankTable = "exam2026" | "placement2026" | "placement2025";
const TABLES: Record<RankTable, readonly Row[]> = {
  exam2026: EXAM_2026,
  placement2026: PLACEMENT_2026,
  placement2025: PLACEMENT_2025,
};
const TABLE_MAX: Record<RankTable, number> = {
  exam2026: 500, placement2026: 560, placement2025: 560,
};

/** Tablonun üst ucuna "en yüksek puan = 1. sıra" noktasını ekler. */
function points(type: ScoreType, table: RankTable): Array<[score: number, rank: number]> {
  const column = COLUMN[type];
  const list = TABLES[table].map((row) => [row[0], row[column]] as [number, number]);
  return list[0][0] < TABLE_MAX[table] ? [[TABLE_MAX[table], 1], ...list] : list;
}

/**
 * Puandan yaklaşık sıralama. Aday sayısı puana göre üstel değiştiği için
 * tablo noktaları arasında sıranın logaritması üzerinden ara değer alınır.
 */
export function rankOf(type: ScoreType, score: number, table: RankTable): number {
  const list = points(type, table);
  if (score >= list[0][0]) return Math.max(1, list[0][1]);
  for (let index = 1; index < list.length; index += 1) {
    const [highScore, highRank] = list[index - 1];
    const [lowScore, lowRank] = list[index];
    if (score >= lowScore) {
      const t = (highScore - score) / (highScore - lowScore);
      return Math.max(
        1,
        Math.round(Math.exp(Math.log(highRank) + t * (Math.log(lowRank) - Math.log(highRank)))),
      );
    }
  }
  return list.at(-1)![1];
}

/** Verilen sıraya girmek için gereken yaklaşık puan. */
export function scoreForRank(type: ScoreType, rank: number, table: RankTable): number {
  const list = points(type, table);
  const target = Math.max(1, rank);
  if (target <= list[0][1]) return list[0][0];
  for (let index = 1; index < list.length; index += 1) {
    const [highScore, highRank] = list[index - 1];
    const [lowScore, lowRank] = list[index];
    if (target <= lowRank) {
      const span = Math.log(lowRank) - Math.log(highRank);
      const t = span === 0 ? 0 : (Math.log(target) - Math.log(highRank)) / span;
      return round2(highScore - t * (highScore - lowScore));
    }
  }
  return list.at(-1)![0];
}

/** Puan `margin` kadar oynarsa sıranın düşeceği aralık: [iyi, kötü]. */
export function rankRange(estimate: Estimate, margin = 5): [best: number, worst: number] {
  const [score, table] = estimate.bonus > 0
    ? [estimate.placement, "placement2026" as const]
    : [estimate.exam, "exam2026" as const];
  return [rankOf(estimate.type, score + margin, table), rankOf(estimate.type, score - margin, table)];
}

export interface Estimate {
  type: ScoreType;
  exam: number;
  bonus: number;
  placement: number;
  /** Diploma girilmişse yerleştirme, girilmemişse sınav puanı sırası. */
  rank: number;
  rank2025: number | null;
}

export function estimate(
  type: ScoreType,
  nets: Nets,
  diploma: number | null | undefined,
  placedLastYear = false,
): Estimate | null {
  const exam = examScore(type, nets);
  if (exam === null) return null;
  const bonus = diplomaBonus(diploma, placedLastYear);
  const placement = round2(exam + bonus);
  return {
    type, exam, bonus, placement,
    rank: bonus > 0 ? rankOf(type, placement, "placement2026") : rankOf(type, exam, "exam2026"),
    rank2025: bonus > 0 ? rankOf(type, placement, "placement2025") : null,
  };
}

/** Sıralamaya bir netin etkisi, en çok kazandıran ders başta. */
export function netImpact(
  type: ScoreType,
  nets: Nets,
  maxByKey: Record<string, number>,
  diploma: number | null | undefined,
  placedLastYear = false,
) {
  const now = estimate(type, nets, diploma, placedLastYear);
  if (!now) return [];
  return Object.entries(FORMULAS[type].perNet)
    .filter(([key]) => {
      // 6 soruda 4,75'ten (5 doğru, 1 yanlış) 5,75'e çıkılamaz; boş soru kalmamıştır.
      const next = (nets[key] ?? 0) + 1;
      const max = maxByKey[key];
      return max === undefined || next < 0 || possibleNets(max).includes(next);
    })
    .flatMap(([key, points]) => {
      const next = estimate(
        type, { ...nets, [key]: (nets[key] ?? 0) + 1 }, diploma, placedLastYear,
      );
      // 500 puana dayanınca bir net daha bir şey kazandırmaz.
      if (!next || next.exam <= now.exam) return [];
      return [{ key, points, places: Math.max(0, now.rank - next.rank) }];
    })
    .sort((a, b) => b.points - a.points);
}

/** Kılavuzdaki başarı sırası şartları (2026). */
export const RANK_LIMITS: Array<{ name: string; type: ScoreType; rank: number; note?: string }> = [
  { name: "Tıp", type: "SAY", rank: 50_000 },
  { name: "Diş hekimliği", type: "SAY", rank: 80_000 },
  { name: "Eczacılık", type: "SAY", rank: 100_000 },
  { name: "Hukuk", type: "EA", rank: 100_000 },
  { name: "Mimarlık", type: "SAY", rank: 250_000 },
  { name: "Mühendislik", type: "SAY", rank: 300_000, note: "Orman, ziraat gibi bazı bölümlerde aranmaz" },
  { name: "Öğretmenlik", type: "SAY", rank: 300_000 },
  { name: "Öğretmenlik", type: "EA", rank: 300_000 },
  { name: "Öğretmenlik", type: "SOZ", rank: 300_000 },
  { name: "Öğretmenlik", type: "DIL", rank: 300_000 },
];
