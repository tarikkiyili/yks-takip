import { addDays, daysBetween, diffDays, weekdayOf, type DayKey } from "@/lib/dates";
import type { PlanItem } from "@/lib/store/types";
import { getSubject, getTopic, type ExamType, type Topic } from "@/lib/yks/curriculum";
import { EXAM_MINUTES } from "@/lib/yks/sections";

export type ScheduleStrategy = "balanced" | "tyt-first" | "focus-first" | "difficulty-first" | "short-first";
export type SubjectMode = "focus" | "normal" | "exclude";

export const STRATEGIES: Array<{ value: ScheduleStrategy; label: string; detail: string }> = [
  { value: "balanced", label: "Dengeli", detail: "Dersleri günlere dönüşümlü dağıtır." },
  { value: "tyt-first", label: "Önce TYT", detail: "TYT konuları bitmeden AYT ve YDT konularına geçmez." },
  { value: "focus-first", label: "Odak dersler önce", detail: "Odak seçtiğin dersleri başa alır." },
  { value: "difficulty-first", label: "Zor konular önce", detail: "En zor konularla başlar." },
  { value: "short-first", label: "Kısa konular önce", detail: "Hızlı biten konularla ivme kazandırır." },
];

export type RoutineKey = "paragraf" | "problem";
export const ROUTINES: Array<{ key: RoutineKey; label: string; title: string; minutes: number; subjectId: string }> = [
  { key: "paragraf", label: "Günlük paragraf", title: "Paragraf, 20 soru", minutes: 30, subjectId: "tyt-turkce" },
  { key: "problem", label: "Günlük problem", title: "Problem, 15 soru", minutes: 30, subjectId: "tyt-matematik" },
];
/** Rutin oturumun dersi; sayaç ve simge için. */
export const routineSubject = (title: string) =>
  ROUTINES.find((item) => title === item.title)?.subjectId ?? null;

export interface ScheduleOptions {
  topics: Topic[];
  strategy: ScheduleStrategy;
  dailyMinutes: number;
  /** Cumartesi ve pazar süresi; verilmezse hafta içiyle aynı */
  weekendMinutes?: number;
  /** Her çalışma gününün başına eklenen kısa çalışmalar */
  routines?: RoutineKey[];
  days: number;
  start: DayKey;
  /** Konu süresi çarpanı: 1 hızlı, 2 normal, 3 derin */
  pace?: number;
  modes?: Record<string, SubjectMode>;
  /** Çalışılmayacak günler, pazartesi = 0 */
  restDays?: number[];
  /** Haftada bir eklenecek denemeler, sırayla döner; günü `examWeekday` verir */
  exams?: ExamType[];
  /** Dengeli dağılımda başlangıç dersini kaydırır */
  seed?: number;
}

export const topicMinutes = (length: number, pace = 1) => Math.max(20, length * 20) * pace;

const WEIGHT: Record<SubjectMode, number> = { focus: 3, normal: 1, exclude: 0 };
const MIN_SESSION = 20;
const MAX_SESSION = 120;
const MIN_SPLIT = 30;
/** Sınavı gelecek yıla kalanlar da "sınava kadar" program kurabilsin. */
export const MAX_PLAN_DAYS = 800;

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
  if (strategy === "tyt-first") {
    const isTyt = (topic: Topic) => getSubject(topic.subjectId)?.exam === "TYT";
    return [...roundRobin(eligible.filter(isTyt)), ...roundRobin(eligible.filter((topic) => !isTyt(topic)))];
  }
  if (strategy === "focus-first") {
    return [
      ...roundRobin(eligible.filter((topic) => weight(topic) > 1)),
      ...roundRobin(eligible.filter((topic) => weight(topic) === 1)),
    ];
  }
  return roundRobin(eligible);
}

const clampMinutes = (value: number) => Math.min(960, Math.max(30, Math.round(value)));

interface Pending {
  topic: Topic;
  left: number;
  pieces: Array<{ day: DayKey; minutes: number; order: number }>;
}

/** Haftalık denemenin günü: pazar, o gün dinlenmeyse ondan önceki çalışma günü. */
export const examWeekday = (restDays: number[] = []) =>
  [6, 5, 4, 3, 2, 1, 0].find((day) => !restDays.includes(day)) ?? 6;

/**
 * Güne konacak sıradaki konu. Her dersin yalnızca ilk bitmemiş konusu adaydır,
 * böylece dersin konu sırası hiçbir dağılımda bozulmaz.
 */
function nextTopic(pending: Pending[], today: Set<Pending>, free: number, minSplit: number, rank: (topic: Topic) => number) {
  const heads: Pending[] = [];
  const subjects = new Set<string>();
  for (const entry of pending) {
    // Sıralı dağılımlarda boşluk yalnızca aynı basamaktaki konularla doldurulur.
    if (rank(entry.topic) !== rank(pending[0].topic)) break;
    if (subjects.has(entry.topic.subjectId)) continue;
    subjects.add(entry.topic.subjectId);
    heads.push(entry);
  }
  // Bugün başlanan konu, ancak yerine konacak başka ders yoksa sürdürülür.
  for (const list of [heads.filter((entry) => !today.has(entry)), heads.filter((entry) => today.has(entry))]) {
    let split: Pending | undefined;
    for (const entry of list) {
      if (entry.left <= Math.min(free, MAX_SESSION)) return entry;
      split ??= entry;
      // Bir oturumdan uzun konu, sırası geldiğinde beklemeden bölünür.
      if (split.left > MAX_SESSION && free >= minSplit) return split;
    }
    if (split && free >= minSplit) return split;
  }
  return undefined;
}

/**
 * Konuları günlere yerleştirir. Sıradaki konu güne sığmazsa boşluk, sığan başka
 * bir dersle doldurulur; o da yoksa konu bölünür.
 */
export function buildSchedule(options: ScheduleOptions): PlanItem[] {
  const { start, pace = 1, restDays = [], exams = [], routines = [], strategy } = options;
  const dayCount = Math.min(MAX_PLAN_DAYS, Math.max(1, Math.round(options.days)));
  const weekday = clampMinutes(options.dailyMinutes);
  const weekend = clampMinutes(options.weekendMinutes ?? options.dailyMinutes);
  const examDay = examWeekday(restDays);
  const items: PlanItem[] = [];
  const base = { topicId: null, part: 1, parts: 1, done: false, doneAt: null };

  const slots: Array<{ day: DayKey; free: number }> = [];
  let examIndex = 0;
  for (let index = 0; index < dayCount; index += 1) {
    const day = addDays(start, index);
    if (restDays.includes(weekdayOf(day))) continue;
    const capacity = weekdayOf(day) >= 5 ? weekend : weekday;
    let free = capacity;
    if (exams.length && weekdayOf(day) === examDay) {
      const exam = exams[examIndex % exams.length];
      examIndex += 1;
      items.push({ ...base, id: `exam-${day}`, kind: "exam", title: `${exam} denemesi ve analizi`, day, minutes: EXAM_MINUTES[exam] });
      free = Math.max(0, capacity - EXAM_MINUTES[exam]);
    }
    for (const routine of ROUTINES) {
      // Rutinler günün yarısından fazlasını yemez.
      if (!routines.includes(routine.key) || free - routine.minutes < capacity / 2) continue;
      items.push({ ...base, id: `${routine.key}-${day}`, kind: "routine", title: routine.title, day, minutes: routine.minutes });
      free -= routine.minutes;
    }
    slots.push({ day, free });
  }

  const all: Pending[] = orderTopics(options).map((topic) => ({ topic, left: topicMinutes(topic.length, pace), pieces: [] }));
  const rank = (topic: Topic) =>
    strategy === "difficulty-first" ? topic.level
      : strategy === "short-first" ? topic.length
        : strategy === "tyt-first" ? Number(getSubject(topic.subjectId)?.exam === "TYT") : 0;
  let pending = all;
  let order = 0;

  for (const slot of slots) {
    const today = new Set<Pending>();
    while (slot.free >= MIN_SESSION && pending.length) {
      const pick = nextTopic(pending, today, slot.free, MIN_SPLIT, rank);
      if (!pick) break;
      let minutes = Math.min(pick.left, slot.free, MAX_SESSION);
      // Geriye 20 dakikadan kısa bir kırıntı kalmasın.
      if (pick.left > minutes && pick.left - minutes < MIN_SESSION) minutes = Math.ceil(pick.left / 10) * 5;
      pick.left -= minutes;
      slot.free -= minutes;
      pick.pieces.push({ day: slot.day, minutes, order: order++ });
      today.add(pick);
      if (!pick.left) pending = pending.filter((entry) => entry.left > 0);
    }
  }

  const sessions = all.flatMap(({ topic, left, pieces }) =>
    pieces.map((piece, index) => ({
      order: piece.order,
      item: {
        id: `${topic.id}#${index + 1}`, kind: "topic" as const, topicId: topic.id, title: topic.name,
        day: piece.day, minutes: piece.minutes, part: index + 1,
        parts: pieces.length + (left > 0 ? 1 : 0), done: false, doneAt: null,
      },
    })),
  );
  return sortItems([...items, ...sessions.sort((a, b) => a.order - b.order).map(({ item }) => item)]);
}

export interface Outlook {
  /** Bütün konuların bittiği gün; sınava yetişmiyorsa null */
  finish: DayKey | null;
  /** Yetişmiyorsa sınava kalan konu sayısı */
  missing: number;
  /** Yetişmek için gereken günlük süre; en yoğun tempoda da olmuyorsa null */
  needed: number | null;
}

/** Bu tempoyla konular sınava yetişir mi? */
export function planOutlook(options: Omit<ScheduleOptions, "days">, examDay: DayKey): Outlook | null {
  const days = diffDays(options.start, examDay);
  const wanted = options.topics.filter((topic) => (options.modes?.[topic.subjectId] ?? "normal") !== "exclude").length;
  if (days < 1 || !wanted) return null;
  const run = (extra: number) => {
    const items = buildSchedule({
      ...options, days, dailyMinutes: options.dailyMinutes + extra,
      weekendMinutes: (options.weekendMinutes ?? options.dailyMinutes) + extra,
    }).filter((item) => item.kind === "topic");
    const complete = items.filter((item) => item.part === item.parts).length;
    return { missing: wanted - complete, last: items.at(-1)?.day ?? null };
  };
  const now = run(0);
  if (!now.missing) return { finish: now.last, missing: 0, needed: options.dailyMinutes };
  let low = 1;
  let high = Math.floor((960 - options.dailyMinutes) / 30);
  if (high < 1 || run(high * 30).missing) return { finish: null, missing: now.missing, needed: null };
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (run(middle * 30).missing) low = middle + 1;
    else high = middle;
  }
  return { finish: null, missing: now.missing, needed: options.dailyMinutes + low * 30 };
}

/** Gecikmiş sayılan oturumlar. Dünün paragrafı telafi edilmez, rutinler sayılmaz. */
export const isOverdue = (item: PlanItem, today: DayKey) =>
  !item.done && item.kind !== "routine" && item.day < today;

export function sortItems(items: PlanItem[]) {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.day.localeCompare(b.item.day) || a.index - b.index)
    .map(({ item }) => item);
}

/**
 * Oturum eklenince, silinince veya taşınınca bölüm numaralarını yeniler: bir
 * konunun oturumları güne göre 1'den başlar. Programa sığmamış parça sayılmaya
 * devam eder; o konu, oturumları bitse de tamamlanmış olmaz.
 */
export function arrange(before: PlanItem[], after: PlanItem[]): PlanItem[] {
  const count = (list: PlanItem[]) => {
    const map = new Map<string, { placed: number; parts: number }>();
    for (const item of list) {
      if (item.kind !== "topic" || !item.topicId) continue;
      const row = map.get(item.topicId) ?? { placed: 0, parts: 0 };
      map.set(item.topicId, { placed: row.placed + 1, parts: Math.max(row.parts, item.parts) });
    }
    return map;
  };
  const [old, now] = [count(before), count(after)];
  const seen = new Map<string, number>();
  return sortItems(after).map((item) => {
    if (item.kind !== "topic" || !item.topicId) return item;
    const part = (seen.get(item.topicId) ?? 0) + 1;
    seen.set(item.topicId, part);
    const was = old.get(item.topicId);
    const parts = now.get(item.topicId)!.placed + (was ? Math.max(0, was.parts - was.placed) : 0);
    return item.part === part && item.parts === parts ? item : { ...item, part, parts };
  });
}

/**
 * Geciken oturumları bugünden başlayarak yeniden dizer. Dolu günlerde sonraki
 * oturumlar ileri kayar; bir dersin konu sırası korunur. Biten oturumlar,
 * rutinler ve ileri tarihli denemeler yerinde kalır. `last` verilirse (sınavdan
 * önceki gün) hiçbir oturum onu geçmez; sığmayanlar en boş günlere eklenir.
 */
export function rescheduleOverdue(
  items: PlanItem[], today: DayKey, dailyMinutes: number, restDays: number[] = [],
  weekendMinutes = dailyMinutes, last: DayKey | null = null,
): PlanItem[] {
  if (!items.some((item) => isOverdue(item, today))) return items;
  const limit = last && last >= today ? last : null;
  const flows = (item: PlanItem) => !item.done && item.kind === "topic";
  const lateExam = (item: PlanItem) => item.kind === "exam" && isOverdue(item, today);
  const load = new Map<DayKey, { minutes: number; busy: boolean; exam: boolean }>();
  const at = (day: DayKey) => load.get(day) ?? { minutes: 0, busy: false, exam: false };
  const add = (item: PlanItem, day: DayKey) => {
    const now = at(day);
    load.set(day, {
      minutes: now.minutes + item.minutes, busy: now.busy || item.kind !== "routine", exam: now.exam || item.kind === "exam",
    });
  };
  const open = (day: DayKey) => restDays.length >= 7 || !restDays.includes(weekdayOf(day));
  const fits = (item: PlanItem, day: DayKey) =>
    at(day).minutes + item.minutes <= (weekdayOf(day) >= 5 ? weekendMinutes : dailyMinutes);
  for (const item of items) if (item.day >= today && !flows(item)) add(item, item.day);

  const moved = new Map<string, DayKey>();
  const place = (item: PlanItem, day: DayKey) => {
    add(item, day);
    moved.set(item.id, day);
  };

  // Kaçan deneme bölünemez: önce tam sığdığı, yoksa denemesiz ilk gün.
  for (const item of items.filter(lateExam)) {
    const end = limit && limit < addDays(today, 20) ? limit : addDays(today, 20);
    const days = daysBetween(today, end).filter((day) => open(day) && !at(day).exam);
    place(item, days.find((day) => fits(item, day)) ?? days[0] ?? today);
  }

  const reached = new Map<string, DayKey>();
  for (const item of items.filter(flows)) {
    const subject = getTopic(item.topicId)?.subjectId ?? "";
    const from = [today, item.day, reached.get(subject) ?? today].reduce((a, b) => (a > b ? a : b));
    let day = from;
    // Günlük süreden uzun oturum, başka oturumu olmayan güne konur.
    while ((!limit || day <= limit) && !((open(day) || day === item.day) && (fits(item, day) || !at(day).busy))) day = addDays(day, 1);
    if (limit && day > limit) {
      const days = daysBetween(from, limit).filter(open);
      day = days.reduce((best, next) => (at(next).minutes < at(best).minutes ? next : best), days[0] ?? (from > limit ? from : limit));
    }
    place(item, day);
    reached.set(subject, day);
  }
  return arrange(items, items.map((item) => {
    const day = moved.get(item.id);
    return day && day !== item.day ? { ...item, day } : item;
  }));
}
