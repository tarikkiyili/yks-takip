import type { ExamType } from "@prisma/client";

export type ScheduleStrategy =
  | "balanced"
  | "focus-first"
  | "difficulty-first"
  | "short-first";

export type SubjectStudyMode = "focus" | "normal" | "exclude";

export interface ScheduleTopic {
  id: string;
  name: string;
  zorluk: number;
  uzunluk: number;
  subjectId: string;
  subjectName: string;
  examType: ExamType;
  subjectOrder: number;
  order: number;
}

export interface PlannedTopic extends ScheduleTopic {
  estimatedMinutes: number;
}

export interface DayPlan {
  dayIndex: number;
  date: Date;
  topics: PlannedTopic[];
  totalMinutes: number;
}

export interface ScheduleBuildOptions {
  dayCount?: number;
  startDate?: Date | string;
  subjectWeights?: Record<string, number>;
  generationSeed?: number;
}

export function estimateMinutes(uzunluk: number): number {
  return Math.max(20, uzunluk * 20);
}

function sortKey(topic: ScheduleTopic) {
  return [
    topic.examType === "TYT" ? 0 : 1,
    topic.subjectOrder,
    topic.order,
  ] as const;
}

function compareCurriculum(a: ScheduleTopic, b: ScheduleTopic) {
  const [aExam, aSubject, aTopic] = sortKey(a);
  const [bExam, bSubject, bTopic] = sortKey(b);
  return aExam - bExam || aSubject - bSubject || aTopic - bTopic;
}

function seededNumber(value: string, seed: number) {
  let hash = seed || 1;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function rotate<T>(items: T[], amount: number) {
  if (items.length < 2) return items;
  const offset = Math.abs(amount) % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

function topicWeight(topic: ScheduleTopic, weights: Record<string, number>) {
  return Math.max(0, Math.min(3, weights[topic.subjectId] ?? 1));
}

function weightedRoundRobin(
  topics: ScheduleTopic[],
  weights: Record<string, number>,
  seed: number,
) {
  const bySubject = new Map<string, ScheduleTopic[]>();

  for (const topic of [...topics].sort(compareCurriculum)) {
    const queue = bySubject.get(topic.subjectId) ?? [];
    queue.push(topic);
    bySubject.set(topic.subjectId, queue);
  }

  const subjectIds = rotate(
    [...bySubject.keys()].sort((a, b) => {
      const aTopic = bySubject.get(a)?.[0];
      const bTopic = bySubject.get(b)?.[0];
      if (!aTopic || !bTopic) return 0;
      return compareCurriculum(aTopic, bTopic);
    }),
    seed,
  );
  const result: ScheduleTopic[] = [];

  while (
    subjectIds.some((subjectId) => (bySubject.get(subjectId)?.length ?? 0) > 0)
  ) {
    for (const subjectId of subjectIds) {
      const queue = bySubject.get(subjectId);
      const takeCount = Math.max(1, Math.round(weights[subjectId] ?? 1));

      for (let index = 0; index < takeCount; index += 1) {
        const next = queue?.shift();
        if (next) result.push(next);
      }
    }
  }

  return result;
}

function orderTopics(
  topics: ScheduleTopic[],
  strategy: ScheduleStrategy,
  weights: Record<string, number>,
  seed: number,
) {
  const eligibleTopics = topics.filter(
    (topic) => topicWeight(topic, weights) > 0,
  );

  if (strategy === "balanced") {
    return weightedRoundRobin(eligibleTopics, weights, seed);
  }

  if (strategy === "focus-first") {
    return [...eligibleTopics].sort(
      (a, b) =>
        topicWeight(b, weights) - topicWeight(a, weights) ||
        compareCurriculum(a, b) ||
        seededNumber(a.id, seed) - seededNumber(b.id, seed),
    );
  }

  if (strategy === "short-first") {
    return [...eligibleTopics].sort(
      (a, b) =>
        estimateMinutes(a.uzunluk) - estimateMinutes(b.uzunluk) ||
        topicWeight(b, weights) - topicWeight(a, weights) ||
        seededNumber(a.id, seed) - seededNumber(b.id, seed),
    );
  }

  return [...eligibleTopics].sort(
    (a, b) =>
      b.zorluk - a.zorluk ||
      topicWeight(b, weights) - topicWeight(a, weights) ||
      seededNumber(a.id, seed) - seededNumber(b.id, seed),
  );
}

export function buildSchedule(
  topics: ScheduleTopic[],
  strategy: ScheduleStrategy,
  dailyMinutes: number,
  options: ScheduleBuildOptions = {},
): DayPlan[] {
  if (topics.length === 0) return [];

  const safeDailyMinutes = Math.min(
    720,
    Math.max(30, Math.round(dailyMinutes)),
  );
  const maxDays = Math.min(90, Math.max(1, options.dayCount ?? 90));
  const subjectWeights = options.subjectWeights ?? {};
  const generationSeed = options.generationSeed ?? 0;
  const ordered = orderTopics(topics, strategy, subjectWeights, generationSeed);
  if (ordered.length === 0) return [];

  const startDate = options.startDate
    ? new Date(options.startDate)
    : new Date();
  if (Number.isNaN(startDate.getTime())) startDate.setTime(Date.now());
  startDate.setHours(0, 0, 0, 0);

  const days: DayPlan[] = [];
  let currentDay: DayPlan | null = null;

  const startNewDay = () => {
    if (days.length >= maxDays) return null;
    const dayIndex = days.length;
    const date = new Date(startDate);
    date.setDate(date.getDate() + dayIndex);
    const day: DayPlan = { dayIndex, date, topics: [], totalMinutes: 0 };
    days.push(day);
    return day;
  };

  currentDay = startNewDay();

  for (const topic of ordered) {
    const estimatedMinutes = estimateMinutes(topic.uzunluk);

    if (
      currentDay &&
      currentDay.topics.length > 0 &&
      currentDay.totalMinutes + estimatedMinutes > safeDailyMinutes
    ) {
      currentDay = startNewDay();
      if (!currentDay) break;
    }

    if (!currentDay) break;
    currentDay.topics.push({ ...topic, estimatedMinutes });
    currentDay.totalMinutes += estimatedMinutes;
  }

  return days.filter((day) => day.topics.length > 0);
}
