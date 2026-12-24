import { addDays, weekdayOf, type DayKey } from "@/lib/dates";
import type { PlanItem } from "@/lib/store/types";
import { getSubject, type ExamType, type Topic } from "@/lib/yks/curriculum";
import { EXAM_MINUTES } from "@/lib/yks/sections";

export type ScheduleStrategy = "balanced" | "focus-first" | "difficulty-first" | "short-first";
export type SubjectMode = "focus" | "normal" | "exclude";

export const STRATEGIES: Array<{ value: ScheduleStrategy; label: string; detail: string }> = [
  { value: "balanced", label: "Dengeli", detail: "Dersleri günlere dönüşümlü dağıtır." },
  { value: "focus-first", label: "Odak dersler önce", detail: "Odak seçtiğin dersleri başa alır." },
  { value: "difficulty-first", label: "Zor konular önce", detail: "En zor konularla başlar." },
  { value: "short-first", label: "Kısa konular önce", detail: "Hızlı biten konularla ivme kazandırır." },
];

export interface ScheduleOptions {
  topics: Topic[];
  strategy: ScheduleStrategy;
  dailyMinutes: number;
  days: number;
  start: DayKey;
  /** Konu süresi çarpanı: 1 hızlı, 2 normal, 3 derin */
  pace?: number;
  modes?: Record<string, SubjectMode>;
  /** Çalışılmayacak günler, pazartesi = 0 */
  restDays?: number[];
  /** Pazar günlerine eklenecek denemeler, sırayla döner */
  exams?: ExamType[];
  /** Dengeli dağılımda başlangıç dersini kaydırır */
  seed?: number;
}

export const topicMinutes = (length: number, pace = 1) => Math.max(20, length * 20) * pace;

const WEIGHT: Record<SubjectMode, number> = { focus: 3, normal: 1, exclude: 0 };
const MIN_SESSION = 20;
const MAX_SESSION = 120;

function orderTopics({ topics, strategy, modes = {}, seed = 0 }: ScheduleOptions) {
  const weight = (topic: Topic) => WEIGHT[modes[topic.subjectId] ?? "normal"];
  const curriculum = (a: Topic, b: Topic) =>
    (getSubject(a.subjectId)?.order ?? 0) - (getSubject(b.subjectId)?.order ?? 0) || a.order - b.order;
  const eligible = topics.filter((topic) => weight(topic) > 0).sort(curriculum);

  if (strategy === "difficulty-first") {
    return eligible.sort((a, b) => b.level - a.level || weight(b) - weight(a) || curriculum(a, b));
  }
  if (strategy === "short-first") {
    return eligible.sort((a, b) => a.length - b.length || weight(b) - weight(a) || curriculum(a, b));
  }

  // Dengeli dağıtım: her turda her dersten ağırlığı kadar konu alınır.
  const roundRobin = (list: Topic[]) => {
    const queues = new Map<string, Topic[]>();
    for (const topic of list) queues.set(topic.subjectId, [...(queues.get(topic.subjectId) ?? []), topic]);
    const ids = [...queues.keys()];
    const shift = ids.length ? Math.abs(seed) % ids.length : 0;
    const order = [...ids.slice(shift), ...ids.slice(0, shift)];
    const result: Topic[] = [];
    while (result.length < list.length) {
      for (const id of order) result.push(...queues.get(id)!.splice(0, WEIGHT[modes[id] ?? "normal"]));
    }
    return result;
  };
  if (strategy === "focus-first") {
    return [
      ...roundRobin(eligible.filter((topic) => weight(topic) > 1)),
      ...roundRobin(eligible.filter((topic) => weight(topic) === 1)),
    ];
  }
  return roundRobin(eligible);
}

/** Konuları günlere yerleştirir; güne sığmayan uzun konuları oturumlara böler. */
export function buildSchedule(options: ScheduleOptions): PlanItem[] {
  const { start, pace = 1, restDays = [], exams = [] } = options;
  const dayCount = Math.min(90, Math.max(1, Math.round(options.days)));
  const capacity = Math.min(960, Math.max(30, Math.round(options.dailyMinutes)));
  const items: PlanItem[] = [];

  const slots: Array<{ day: DayKey; free: number }> = [];
  let examIndex = 0;
  for (let index = 0; index < dayCount; index += 1) {
    const day = addDays(start, index);
    if (restDays.includes(weekdayOf(day))) continue;
    let free = capacity;
    if (exams.length && weekdayOf(day) === 6) {
      const exam = exams[examIndex % exams.length];
      examIndex += 1;
      items.push({
        id: `exam-${day}`, kind: "exam", topicId: null, title: `${exam} denemesi ve analizi`,
        day, minutes: EXAM_MINUTES[exam], part: 1, parts: 1, done: false, doneAt: null,
      });
      free = Math.max(0, capacity - EXAM_MINUTES[exam]);
    }
    slots.push({ day, free });
  }

  let cursor = 0;
  for (const topic of orderTopics(options)) {
    if (cursor >= slots.length) break;
    let left = topicMinutes(topic.length, pace);
    const pieces: Array<{ day: DayKey; minutes: number }> = [];
    while (left > 0 && cursor < slots.length) {
      const slot = slots[cursor];
      if (slot.free < Math.min(left, MIN_SESSION)) {
        cursor += 1;
        continue;
      }
      // Güne sığan konu bölünmez; yalnızca bir günden uzun konular parçalanır.
      const wholeFitsLater = left <= Math.min(capacity, MAX_SESSION);
      if (wholeFitsLater && slot.free < left) {
        cursor += 1;
        continue;
      }
      const minutes = Math.min(left, slot.free, MAX_SESSION);
      pieces.push({ day: slot.day, minutes });
      slot.free -= minutes;
      left -= minutes;
      if (left > 0) cursor += 1;
    }
    pieces.forEach((piece, index) =>
      items.push({
        id: `${topic.id}#${index + 1}`, kind: "topic", topicId: topic.id, title: topic.name,
        day: piece.day, minutes: piece.minutes, part: index + 1,
        parts: pieces.length + (left > 0 ? 1 : 0), done: false, doneAt: null,
      }),
    );
  }

  return sortItems(items);
}

export function sortItems(items: PlanItem[]) {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.day.localeCompare(b.item.day) || a.index - b.index)
    .map(({ item }) => item);
}

/** Günü geçmiş, yapılmamış oturumları bugünden başlayarak boş kapasiteye yayar. */
export function rescheduleOverdue(
  items: PlanItem[], today: DayKey, dailyMinutes: number, restDays: number[] = [],
): PlanItem[] {
  const overdue = items.filter((item) => !item.done && item.day < today);
  if (!overdue.length) return items;
  const load = new Map<DayKey, number>();
  for (const item of items) {
    if (item.day >= today) load.set(item.day, (load.get(item.day) ?? 0) + item.minutes);
  }
  const moved = new Map<string, DayKey>();
  let day = today;
  for (const item of overdue) {
    for (;;) {
      const used = load.get(day) ?? 0;
      const resting = restDays.length < 7 && restDays.includes(weekdayOf(day));
      if (!resting && (used === 0 || used + item.minutes <= dailyMinutes)) break;
      day = addDays(day, 1);
    }
    load.set(day, (load.get(day) ?? 0) + item.minutes);
    moved.set(item.id, day);
  }
  return sortItems(items.map((item) => (moved.has(item.id) ? { ...item, day: moved.get(item.id)! } : item)));
}
