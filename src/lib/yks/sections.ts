import type { ExamType, Track } from "./curriculum";

export interface SectionPart {
  key: string;
  name: string;
  max: number;
  subjectId: string;
}

export interface SectionDef {
  key: string;
  name: string;
  short: string;
  exam: ExamType;
  max: number;
  /** Bu testi oluşturan dersler; ayrıntılı girişte ayrı ayrı sorulur. */
  parts?: SectionPart[];
  /** Testle eşleşen dersler (konu bağlantıları için). */
  subjectIds: string[];
}

export const SECTIONS: SectionDef[] = [
  { key: "turkce", name: "Türkçe", short: "Türkçe", exam: "TYT", max: 40, subjectIds: ["tyt-turkce"] },
  {
    key: "sosyal", name: "Sosyal Bilimler", short: "Sosyal", exam: "TYT", max: 20,
    subjectIds: ["tyt-tarih", "tyt-cografya", "tyt-felsefe", "tyt-din-kulturu"],
    parts: [
      { key: "tarih", name: "Tarih", max: 5, subjectId: "tyt-tarih" },
      { key: "cografya", name: "Coğrafya", max: 5, subjectId: "tyt-cografya" },
      { key: "felsefe", name: "Felsefe", max: 5, subjectId: "tyt-felsefe" },
      { key: "din", name: "Din Kültürü", max: 5, subjectId: "tyt-din-kulturu" },
    ],
  },
  {
    key: "tyt_matematik", name: "Temel Matematik", short: "Matematik", exam: "TYT", max: 40,
    subjectIds: ["tyt-matematik", "tyt-geometri"],
  },
  {
    key: "fen", name: "Fen Bilimleri", short: "Fen", exam: "TYT", max: 20,
    subjectIds: ["tyt-fizik", "tyt-kimya", "tyt-biyoloji"],
    parts: [
      { key: "fizik", name: "Fizik", max: 7, subjectId: "tyt-fizik" },
      { key: "kimya", name: "Kimya", max: 7, subjectId: "tyt-kimya" },
      { key: "biyoloji", name: "Biyoloji", max: 6, subjectId: "tyt-biyoloji" },
    ],
  },
  { key: "ayt_matematik", name: "Matematik", short: "Matematik", exam: "AYT", max: 40, subjectIds: ["ayt-matematik", "ayt-geometri"] },
  { key: "fizik", name: "Fizik", short: "Fizik", exam: "AYT", max: 14, subjectIds: ["ayt-fizik"] },
  { key: "kimya", name: "Kimya", short: "Kimya", exam: "AYT", max: 13, subjectIds: ["ayt-kimya"] },
  { key: "biyoloji", name: "Biyoloji", short: "Biyoloji", exam: "AYT", max: 13, subjectIds: ["ayt-biyoloji"] },
  { key: "edebiyat", name: "Türk Dili ve Edebiyatı", short: "Edebiyat", exam: "AYT", max: 24, subjectIds: ["ayt-turk-dili-ve-edebiyati"] },
  { key: "tarih", name: "Tarih-1", short: "Tarih-1", exam: "AYT", max: 10, subjectIds: ["ayt-tarih-1"] },
  { key: "cografya", name: "Coğrafya-1", short: "Coğrafya-1", exam: "AYT", max: 6, subjectIds: ["ayt-cografya-1"] },
  { key: "tarih2", name: "Tarih-2", short: "Tarih-2", exam: "AYT", max: 11, subjectIds: ["ayt-tarih-2"] },
  { key: "cografya2", name: "Coğrafya-2", short: "Coğrafya-2", exam: "AYT", max: 11, subjectIds: ["ayt-cografya-2"] },
  { key: "felsefe", name: "Felsefe Grubu", short: "Felsefe", exam: "AYT", max: 12, subjectIds: ["ayt-felsefe-grubu"] },
  { key: "din", name: "Din Kültürü", short: "Din", exam: "AYT", max: 6, subjectIds: ["ayt-din-kulturu"] },
  { key: "ydt", name: "Yabancı Dil", short: "Yabancı Dil", exam: "YDT", max: 80, subjectIds: ["ydt-yabanci-dil"] },
];

const BY_KEY = new Map(SECTIONS.map((section) => [section.key, section]));
export const getSection = (key: string) => BY_KEY.get(key);

const AYT_BY_TRACK: Record<Track, string[]> = {
  SAYISAL: ["ayt_matematik", "fizik", "kimya", "biyoloji"],
  ESIT_AGIRLIK: ["ayt_matematik", "edebiyat", "tarih", "cografya"],
  SOZEL: ["edebiyat", "tarih", "cografya", "tarih2", "cografya2", "felsefe", "din"],
  DIL: [],
  TYT: [],
};

export function sectionsFor(exam: ExamType, track: Track): SectionDef[] {
  if (exam !== "AYT") return SECTIONS.filter((section) => section.exam === exam);
  return AYT_BY_TRACK[track].map((key) => BY_KEY.get(key)!);
}

export const EXAM_MINUTES: Record<ExamType, number> = { TYT: 165, AYT: 180, YDT: 120 };

/** Dört yanlış bir doğruyu götürür. */
export function netOf(correct: number, wrong: number) {
  return Math.round((correct - wrong / 4) * 100) / 100;
}

const netCache = new Map<number, number[]>();

/**
 * Bu kadar soruda çıkabilecek netler, küçükten büyüğe. Örneğin 6 soruda 5,25
 * net olmaz: 6 doğru gerekir, geriye götürecek 3 yanlışa yer kalmaz.
 */
export function possibleNets(questions: number): number[] {
  let list = netCache.get(questions);
  if (!list) {
    const found = new Set<number>();
    for (let correct = 0; correct <= questions; correct += 1) {
      for (let wrong = 0; wrong <= questions - correct; wrong += 1) {
        const net = netOf(correct, wrong);
        if (net >= 0) found.add(net);
      }
    }
    netCache.set(questions, (list = [...found].sort((a, b) => a - b)));
  }
  return list;
}

/** En yakın olası net; iki net eşit uzaklıktaysa küçüğü. Eksi netler çeyreğe yuvarlanır. */
export function nearestNet(value: number, questions: number) {
  if (value < 0) return Math.max(-questions, Math.round(value * 4)) / 4;
  return possibleNets(questions).reduce((best, net) =>
    Math.abs(net - value) < Math.abs(best - value) ? net : best,
  );
}

/** Bu neti veren, en az yanlışlı doğru ve yanlış sayısı. */
export function answersFor(net: number) {
  const correct = Math.max(0, Math.ceil(net));
  return { correct, wrong: Math.round((correct - net) * 4) };
}
