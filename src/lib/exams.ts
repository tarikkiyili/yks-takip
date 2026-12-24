import type { AppData, PracticeExam, SectionScore } from "@/lib/store/types";
import { TRACKS, type ExamType, type Track } from "@/lib/yks/curriculum";
import { getSection, nearestNet, netOf, sectionsFor } from "@/lib/yks/sections";
import { FORMULAS, type Nets, type ScoreType } from "@/lib/yks/score";

export const sectionNet = (section: SectionScore) => netOf(section.correct, section.wrong);

export const totalNet = (exam: PracticeExam) =>
  Math.round(exam.sections.reduce((sum, section) => sum + sectionNet(section), 0) * 100) / 100;

/** Alanın bütün testleri girilmişse genel, eksikse branş denemesidir. */
export function isFullExam(exam: PracticeExam, track: Track) {
  const expected = sectionsFor(exam.exam, track);
  const keys = new Set(exam.sections.map((section) => section.key));
  return expected.length > 0 && expected.every((section) => keys.has(section.key));
}

/** Hiçbir alanın bütün testlerini kapsamayan deneme. */
export const isBranchExam = (exam: PracticeExam) =>
  !TRACKS.some((track) => isFullExam(exam, track.value));

/** Sınavın toplam hedefi; bütün testlere hedef yazılmadıysa karşılaştırılamaz, null. */
export function goalTotal(nets: Nets, exam: ExamType, track: Track): number | null {
  const defs = sectionsFor(exam, track);
  if (!defs.length || defs.some((def) => nets[def.key] === undefined)) return null;
  return Math.round(defs.reduce((sum, def) => sum + nets[def.key], 0) * 100) / 100;
}

/** Puan türünün bütün testlerinde net var mı? Eksik testi sıfır saymak sırayı çok kötü gösterir. */
export const hasAllNets = (type: ScoreType, nets: Nets) =>
  Object.keys(FORMULAS[type].perNet).every((key) => nets[key] !== undefined);

export const byNewest = (a: PracticeExam, b: PracticeExam) =>
  b.day.localeCompare(a.day) || b.createdAt - a.createdAt;

/** Net eğilimine giren genel denemeler, eskiden yeniye. */
export function fullExams(data: AppData, exam: ExamType) {
  return data.exams
    .filter((item) => item.exam === exam && isFullExam(item, data.profile.track))
    .sort((a, b) => -byNewest(a, b));
}

export const examNets = (exam: PracticeExam): Nets =>
  Object.fromEntries(exam.sections.map((section) => [section.key, sectionNet(section)]));

const average = (values: number[]) =>
  Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 100) / 100;

/**
 * Her test için son `count` sonucun ortalaması (branş denemeleri dahil),
 * sınavda gerçekten çıkabilecek en yakın nete yuvarlanmış.
 */
export function recentNets(data: AppData, count = 3): Nets {
  const nets: Nets = {};
  const history = new Map<string, number[]>();
  for (const exam of [...data.exams].sort(byNewest)) {
    for (const section of exam.sections) {
      const list = history.get(section.key) ?? [];
      if (list.length < count) history.set(section.key, [...list, sectionNet(section)]);
    }
  }
  for (const [key, values] of history) nets[key] = average(values);
  return toPossibleNets(nets);
}

/** Ortalama gibi ara değerleri, sınavda gerçekten çıkabilecek en yakın nete çeker. */
export function toPossibleNets(nets: Nets): Nets {
  return Object.fromEntries(Object.entries(nets).map(([key, value]) => {
    const section = getSection(key);
    return [key, section ? nearestNet(value, section.max) : value];
  }));
}

/** Denemelerde en çok işaretlenen eksik konular. */
export function weakTopicCounts(exams: PracticeExam[]) {
  const counts = new Map<string, number>();
  for (const exam of exams) {
    for (const id of exam.weakTopics) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts].map(([topicId, count]) => ({ topicId, count })).sort((a, b) => b.count - a.count);
}
