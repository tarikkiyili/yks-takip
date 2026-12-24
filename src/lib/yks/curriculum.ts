import { RAW_SUBJECTS } from "./curriculum-data";

export type ExamType = "TYT" | "AYT" | "YDT";
export type Track = "SAYISAL" | "ESIT_AGIRLIK" | "SOZEL" | "DIL" | "TYT";

export interface Topic {
  id: string;
  name: string;
  /** Zorluk, 1-5 */
  level: number;
  /** Uzunluk, 1-5 */
  length: number;
  order: number;
  subjectId: string;
}

export interface Subject {
  id: string;
  name: string;
  exam: ExamType;
  group: string;
  order: number;
  topics: Topic[];
}

const TR_MAP: Record<string, string> = {
  ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u",
};

export function slugify(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşüâîû]/g, (char) => TR_MAP[char] ?? char)
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function subjectIdOf(exam: string, name: string) {
  return `${exam.toLowerCase()}-${slugify(name)}`;
}

export function topicIdOf(exam: string, subject: string, topic: string) {
  return `${subjectIdOf(exam, subject)}--${slugify(topic)}`;
}

export const SUBJECTS: Subject[] = [...RAW_SUBJECTS]
  .sort((a, b) => a.order - b.order)
  .map((raw, order) => {
    const id = subjectIdOf(raw.exam, raw.name);
    return {
      id,
      name: raw.name,
      exam: raw.exam,
      group: raw.group,
      order,
      topics: raw.topics.map((topic, index) => ({
        id: topicIdOf(raw.exam, raw.name, topic.name),
        name: topic.name,
        level: topic.level,
        length: topic.length,
        order: index,
        subjectId: id,
      })),
    };
  });

const SUBJECT_BY_ID = new Map(SUBJECTS.map((subject) => [subject.id, subject]));
const TOPIC_BY_ID = new Map(
  SUBJECTS.flatMap((subject) => subject.topics.map((topic) => [topic.id, topic] as const)),
);

export const getSubject = (id: string | null | undefined) =>
  id ? SUBJECT_BY_ID.get(id) : undefined;
export const getTopic = (id: string | null | undefined) =>
  id ? TOPIC_BY_ID.get(id) : undefined;

/** "TYT Matematik" gibi, sınavı da içeren ad. */
export const subjectLabel = (subject: Subject) => `${subject.exam} ${subject.name}`;

export const TRACKS: Array<{ value: Track; label: string; detail: string }> = [
  { value: "SAYISAL", label: "Sayısal", detail: "Matematik, fizik, kimya, biyoloji" },
  { value: "ESIT_AGIRLIK", label: "Eşit ağırlık", detail: "Matematik, edebiyat, tarih-1, coğrafya-1" },
  { value: "SOZEL", label: "Sözel", detail: "Edebiyat, tarih, coğrafya, felsefe, din" },
  { value: "DIL", label: "Dil", detail: "TYT ve yabancı dil testi" },
  { value: "TYT", label: "Yalnızca TYT", detail: "Önlisans için temel yeterlilik" },
];

export const isTrack = (value: unknown): value is Track =>
  TRACKS.some((track) => track.value === value);

const TRACK_SUBJECTS: Record<Track, string[]> = {
  SAYISAL: ["Matematik", "Geometri", "Fizik", "Kimya", "Biyoloji"],
  ESIT_AGIRLIK: ["Matematik", "Geometri", "Türk Dili ve Edebiyatı", "Tarih-1", "Coğrafya-1"],
  SOZEL: [
    "Türk Dili ve Edebiyatı", "Tarih-1", "Coğrafya-1", "Tarih-2", "Coğrafya-2",
    "Felsefe Grubu", "Din Kültürü",
  ],
  DIL: ["Yabancı Dil"],
  TYT: [],
};

const trackCache = new Map<Track, Subject[]>();

/** Adayın alanında sorumlu olduğu dersler, sınav sırasıyla. */
export function subjectsForTrack(track: Track): Subject[] {
  let list = trackCache.get(track);
  if (!list) {
    const names = new Set(TRACK_SUBJECTS[track]);
    list = SUBJECTS.filter((subject) => subject.exam === "TYT" || names.has(subject.name));
    trackCache.set(track, list);
  }
  return list;
}

/** Alanın girdiği sınavlar. */
export function examsForTrack(track: Track): ExamType[] {
  if (track === "TYT") return ["TYT"];
  return track === "DIL" ? ["TYT", "YDT"] : ["TYT", "AYT"];
}
