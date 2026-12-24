import { isDay, monthOf, weekStart } from "@/lib/dates";
import { getSubject, getTopic, isTrack } from "@/lib/yks/curriculum";
import { getSection, nearestNet } from "@/lib/yks/sections";
import { MAX_PLAN_DAYS, ROUTINES, STRATEGIES } from "@/lib/schedule";
import { emptyData } from "./defaults";
import type { AppData } from "./types";

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown, max = 200) => (typeof value === "string" ? value.slice(0, max) : "");
const flag = (value: unknown, fallback = false) => (typeof value === "boolean" ? value : fallback);
function num(value: unknown, min: number, max: number, fallback: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}
/** Tam sayı: soru, dakika ve sıra kesirli olamaz. */
const whole = (value: unknown, min: number, max: number, fallback: number) => Math.round(num(value, min, max, fallback));
const day = (value: unknown, fallback: string) => (isDay(value) ? value : fallback);
const oneOf = <T extends string>(value: unknown, list: readonly T[], fallback: T): T =>
  list.includes(value as T) ? (value as T) : fallback;

function list<T>(value: unknown, map: (item: Json, id: string) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((item) => {
    if (!isObject(item) || typeof item.id !== "string" || !item.id || seen.has(item.id)) return [];
    const mapped = map(item, item.id);
    if (!mapped) return [];
    seen.add(item.id);
    return [mapped];
  });
}

const topicRef = (value: unknown) => getTopic(text(value))?.id ?? null;
/** Konu, kaydın dersine ait değilse bağlanmaz. */
const topicOf = (value: unknown, subjectId: string) => {
  const topic = getTopic(text(value));
  return topic?.subjectId === subjectId ? topic.id : null;
};

export class InvalidDataError extends Error {}

/**
 * Depodan veya yedek dosyasından gelen veriyi güvenli hâle getirir: eksik
 * alanları tamamlar, bozuk kayıtları ayıklar, tanınmayan konuları atar.
 */
export function normalize(input: unknown): AppData {
  if (!isObject(input) || !isObject(input.profile)) {
    throw new InvalidDataError("Bu dosya bir YKS Takip yedeği değil.");
  }
  if (typeof input.version === "number" && input.version > 1) {
    throw new InvalidDataError("Bu yedek uygulamanın daha yeni bir sürümünden alınmış.");
  }
  const base = emptyData();
  const profile = input.profile;
  const settings = isObject(input.settings) ? input.settings : {};
  const goals = isObject(input.goals) ? input.goals : {};
  const pref = isObject(input.planPreference) ? input.planPreference : {};
  const strategies = STRATEGIES.map((item) => item.value);
  const fallbackDay = "2026-01-01";

  const topics: AppData["topics"] = {};
  for (const [id, state] of Object.entries(isObject(input.topics) ? input.topics : {})) {
    if (!getTopic(id) || !isObject(state)) continue;
    const review = isObject(state.review) ? state.review : null;
    topics[id] = {
      done: flag(state.done),
      doneAt: isDay(state.doneAt) ? state.doneAt : null,
      mastery: typeof state.mastery === "number" ? num(Math.round(state.mastery), 1, 5, 1) : null,
      review: review && flag(state.done)
        ? {
            stage: whole(review.stage, 0, 20, 0),
            next: isDay(review.next) ? review.next : null,
            last: isDay(review.last) ? review.last : null,
          }
        : null,
    };
  }

  const nets: Record<string, number> = {};
  for (const [key, value] of Object.entries(isObject(goals.nets) ? goals.nets : {})) {
    const section = getSection(key);
    if (section && typeof value === "number") nets[key] = nearestNet(num(value, 0, section.max, 0), section.max);
  }

  const modes: AppData["planPreference"]["modes"] = {};
  for (const [id, mode] of Object.entries(isObject(pref.modes) ? pref.modes : {})) {
    if (getSubject(id)) modes[id] = oneOf(mode, ["focus", "normal", "exclude"], "normal");
  }

  const weekdays = (value: unknown) =>
    Array.isArray(value)
      ? value.filter((item): item is number => Number.isInteger(item) && item >= 0 && item < 7)
      : null;
  const restDays = weekdays(pref.restDays) ?? [];
  let hasActive = false;

  return {
    version: 1,
    profile: {
      name: text(profile.name, 60),
      track: isTrack(profile.track) ? profile.track : base.profile.track,
      diploma: typeof profile.diploma === "number" ? num(profile.diploma, 50, 100, 50) : null,
      placedLastYear: flag(profile.placedLastYear),
      examDay: day(profile.examDay, base.profile.examDay),
      onboarded: flag(profile.onboarded),
    },
    settings: {
      accent: /^#[0-9a-f]{6}$/i.test(text(settings.accent))
        ? text(settings.accent).toLowerCase()
        : base.settings.accent,
      mode: oneOf(settings.mode, ["system", "light", "dark"], "system"),
      textSize: oneOf(settings.textSize, ["small", "normal", "large"], "normal"),
      sound: flag(settings.sound, true),
      autoReview: flag(settings.autoReview, true),
      focus: num(settings.focus, 5, 180, 25),
      shortBreak: num(settings.shortBreak, 1, 60, 5),
      longBreak: num(settings.longBreak, 1, 90, 15),
      rounds: num(settings.rounds, 1, 12, 4),
    },
    goals: {
      university: text(goals.university, 120),
      department: text(goals.department, 120),
      rank: typeof goals.rank === "number" ? whole(goals.rank, 1, 3_000_000, 1) : null,
      nets,
      dailyMinutes: num(goals.dailyMinutes, 15, 960, base.goals.dailyMinutes),
      dailyQuestions: num(goals.dailyQuestions, 0, 2000, base.goals.dailyQuestions),
    },
    topics,
    plans: list(input.plans, (plan, id) => ({
      id,
      name: text(plan.name, 80) || "Çalışma programı",
      strategy: oneOf(plan.strategy, strategies, "balanced"),
      dailyMinutes: num(plan.dailyMinutes, 30, 960, 180),
      weekendMinutes: num(plan.weekendMinutes, 30, 960, num(plan.dailyMinutes, 30, 960, 180)),
      restDays: weekdays(plan.restDays) ?? restDays,
      days: whole(plan.days, 1, MAX_PLAN_DAYS, 7),
      start: day(plan.start, fallbackDay),
      // Aynı anda tek program etkindir.
      active: flag(plan.active) && !hasActive && (hasActive = true),
      createdAt: num(plan.createdAt, 0, Number.MAX_SAFE_INTEGER, 0),
      items: list(plan.items, (item, itemId) => {
        if (!isDay(item.day)) return null;
        const kind = oneOf(item.kind, ["topic", "exam", "routine"] as const, "topic");
        const topicId = topicRef(item.topicId);
        if (kind === "topic" && !topicId) return null;
        return {
          id: itemId,
          kind,
          topicId,
          title: text(item.title),
          day: item.day,
          minutes: whole(item.minutes, 5, 480, 40),
          part: whole(item.part, 1, 50, 1),
          parts: Math.max(whole(item.part, 1, 50, 1), whole(item.parts, 1, 50, 1)),
          done: flag(item.done),
          doneAt: isDay(item.doneAt) ? item.doneAt : null,
        };
      }),
    })),
    planPreference: {
      strategy: oneOf(pref.strategy, strategies, "balanced"),
      days: whole(pref.days, 0, 90, 7),
      weekendMinutes: typeof pref.weekendMinutes === "number" ? num(pref.weekendMinutes, 30, 960, 180) : null,
      routines: Array.isArray(pref.routines)
        ? ROUTINES.map((item) => item.key).filter((key) => (pref.routines as unknown[]).includes(key))
        : base.planPreference.routines,
      pace: whole(pref.pace, 1, 3, base.planPreference.pace),
      withExams: flag(pref.withExams, true),
      restDays,
      modes,
    },
    calendar: list(input.calendar, (entry, id) => {
      if (!isDay(entry.day)) return null;
      const scope = oneOf(entry.scope, ["DAY", "WEEK", "MONTH"] as const, "DAY");
      return {
        id, scope,
        // Hafta pazartesiye, ay ayın birine bağlıdır; yoksa takvimde görünmez.
        day: scope === "WEEK" ? weekStart(entry.day) : scope === "MONTH" ? `${monthOf(entry.day)}-01` : entry.day,
        topicId: topicRef(entry.topicId),
        title: text(entry.title),
        done: flag(entry.done),
      };
    }),
    exams: list(input.exams, (exam, id) => {
      if (!isDay(exam.day)) return null;
      const type = oneOf(exam.exam, ["TYT", "AYT", "YDT"], "TYT");
      const seen = new Set<string>();
      const sections = (Array.isArray(exam.sections) ? exam.sections : []).flatMap((item) => {
        if (!isObject(item)) return [];
        const def = getSection(text(item.key));
        if (!def || def.exam !== type || seen.has(def.key)) return [];
        seen.add(def.key);
        const correct = whole(item.correct, 0, def.max, 0);
        const parts: NonNullable<AppData["exams"][number]["sections"][number]["parts"]> = {};
        for (const part of def.parts ?? []) {
          const value = isObject(item.parts) ? item.parts[part.key] : null;
          if (!isObject(value)) continue;
          const partCorrect = whole(value.correct, 0, part.max, 0);
          parts[part.key] = {
            correct: partCorrect,
            wrong: whole(value.wrong, 0, part.max - partCorrect, 0),
          };
        }
        return [{
          key: def.key,
          correct,
          wrong: whole(item.wrong, 0, def.max - correct, 0),
          ...(Object.keys(parts).length ? { parts } : {}),
        }];
      });
      if (!sections.length) return null;
      return {
        id,
        name: text(exam.name, 100) || `${type} denemesi`,
        exam: type,
        day: exam.day,
        difficulty: oneOf(exam.difficulty, ["EASY", "MEDIUM", "HARD"], "MEDIUM"),
        minutes: typeof exam.minutes === "number" ? whole(exam.minutes, 1, 600, 1) : null,
        notes: text(exam.notes, 2000),
        sections,
        weakTopics: Array.isArray(exam.weakTopics)
          ? [...new Set(exam.weakTopics.flatMap((item) => topicRef(item) ?? []))]
          : [],
        createdAt: num(exam.createdAt, 0, Number.MAX_SAFE_INTEGER, 0),
      };
    }),
    sessions: list(input.sessions, (item, id) =>
      isDay(item.day)
        ? {
            id,
            day: item.day,
            minutes: whole(item.minutes, 1, 1440, 1),
            subjectId: getSubject(text(item.subjectId))?.id ?? null,
            notes: text(item.notes, 4000),
            createdAt: num(item.createdAt, 0, Number.MAX_SAFE_INTEGER, 0),
          }
        : null,
    ),
    questions: list(input.questions, (item, id) => {
      const subject = getSubject(text(item.subjectId));
      if (!subject || !isDay(item.day)) return null;
      return {
        id,
        day: item.day,
        subjectId: subject.id,
        topicId: topicOf(item.topicId, subject.id),
        correct: whole(item.correct, 0, 2000, 0),
        wrong: whole(item.wrong, 0, 2000, 0),
        blank: whole(item.blank, 0, 2000, 0),
        createdAt: num(item.createdAt, 0, Number.MAX_SAFE_INTEGER, 0),
      };
    }),
    mistakes: list(input.mistakes, (item, id) => {
      const subject = getSubject(text(item.subjectId));
      if (!subject) return null;
      const created = day(item.day, fallbackDay);
      return {
        id,
        subjectId: subject.id,
        topicId: topicOf(item.topicId, subject.id),
        source: text(item.source, 120),
        note: text(item.note, 2000),
        answer: text(item.answer, 2000),
        reason: oneOf(item.reason, ["bilgi", "dikkat", "islem", "yorum", "sure"], "bilgi"),
        hasImage: flag(item.hasImage),
        solved: flag(item.solved),
        next: day(item.next, created),
        tries: whole(item.tries, 0, 999, 0),
        day: created,
        createdAt: num(item.createdAt, 0, Number.MAX_SAFE_INTEGER, 0),
      };
    }),
    books: list(input.books, (item, id) => {
      const name = text(item.name, 120);
      if (!name) return null;
      const total = num(Math.round(Number(item.total)), 1, 5000, 1);
      return {
        id, name, total,
        subjectId: getSubject(text(item.subjectId))?.id ?? null,
        unit: oneOf(item.unit, ["test", "sayfa", "deneme", "video"] as const, "test"),
        done: num(Math.round(Number(item.done)), 0, total, 0),
        last: isDay(item.last) ? item.last : null,
        createdAt: num(item.createdAt, 0, Number.MAX_SAFE_INTEGER, 0),
      };
    }),
    todos: list(input.todos, (item, id) =>
      text(item.text) ? { id, text: text(item.text), done: flag(item.done) } : null,
    ),
    notes: text(input.notes, 20_000),
    lastBackup: isDay(input.lastBackup) ? input.lastBackup : null,
  };
}
