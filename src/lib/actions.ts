import type { DayKey } from "@/lib/dates";
import { addDays } from "@/lib/dates";
import { answerReview, firstReview, type Recall } from "@/lib/review";
import { rescheduleOverdue, sortItems } from "@/lib/schedule";
import type { AppData, ListKey, Mistake, Plan, PlanItem, TopicState } from "@/lib/store/types";

/**
 * Veriyi değiştiren bütün kurallar. Hepsi saf fonksiyondur: eski veriyi alır,
 * yeni veriyi döndürür. Depoya yazma işi `store` tarafındadır.
 */

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const EMPTY_TOPIC: TopicState = { done: false, doneAt: null, mastery: null, review: null };
export const topicState = (data: AppData, id: string) => data.topics[id] ?? EMPTY_TOPIC;

function writeTopicDone(data: AppData, topicId: string, done: boolean, today: DayKey): AppData {
  const current = topicState(data, topicId);
  if (current.done === done) return data;
  return {
    ...data,
    topics: {
      ...data.topics,
      [topicId]: done
        ? {
            ...current, done: true, doneAt: today,
            review: data.settings.autoReview ? firstReview(today) : null,
          }
        : EMPTY_TOPIC,
    },
  };
}

/** Konuyu tamamlar veya geri açar; programdaki ve takvimdeki karşılıkları da eşlenir. */
export function setTopicDone(
  data: AppData, topicId: string, done: boolean, today: DayKey,
): AppData {
  const next = writeTopicDone(data, topicId, done, today);
  const matches = (item: { topicId: string | null; done: boolean }) =>
    item.topicId === topicId && item.done !== done;
  return {
    ...next,
    plans: next.plans.map((plan) =>
      plan.items.some(matches)
        ? {
            ...plan,
            items: plan.items.map((item) =>
              matches(item) ? { ...item, done, doneAt: done ? today : null } : item,
            ),
          }
        : plan,
    ),
    calendar: next.calendar.some(matches)
      ? next.calendar.map((entry) => (matches(entry) ? { ...entry, done } : entry))
      : next.calendar,
  };
}

export function setMastery(
  data: AppData, topicId: string, mastery: number | null, today: DayKey,
): AppData {
  const next = mastery === null ? data : setTopicDone(data, topicId, true, today);
  return {
    ...next,
    topics: { ...next.topics, [topicId]: { ...topicState(next, topicId), mastery } },
  };
}

export function reviewTopic(
  data: AppData, topicId: string, recall: Recall, today: DayKey,
): AppData {
  const state = topicState(data, topicId);
  if (!state.review) return data;
  return {
    ...data,
    topics: {
      ...data.topics,
      [topicId]: { ...state, review: answerReview(state.review, recall, today) },
    },
  };
}

/* ---------- Programlar ---------- */

export const activePlan = (data: AppData) => data.plans.find((plan) => plan.active);

export function savePlan(data: AppData, plan: Plan): AppData {
  const others = data.plans
    .filter((item) => item.id !== plan.id)
    .map((item) => (plan.active && item.active ? { ...item, active: false } : item));
  return { ...data, plans: [{ ...plan, items: sortItems(plan.items) }, ...others] };
}

export function activatePlan(data: AppData, planId: string): AppData {
  return { ...data, plans: data.plans.map((plan) => ({ ...plan, active: plan.id === planId })) };
}

function editItems(data: AppData, planId: string, edit: (items: PlanItem[]) => PlanItem[]) {
  return {
    ...data,
    plans: data.plans.map((plan) => (plan.id === planId ? { ...plan, items: edit(plan.items) } : plan)),
  };
}

/** Bölünmüş bir konu, bütün oturumları bitince tamamlanmış sayılır. */
export function setPlanItemDone(
  data: AppData, planId: string, itemId: string, done: boolean, today: DayKey,
): AppData {
  const next = editItems(data, planId, (items) =>
    items.map((item) => (item.id === itemId ? { ...item, done, doneAt: done ? today : null } : item)),
  );
  const items = next.plans.find((plan) => plan.id === planId)?.items ?? [];
  const item = items.find((entry) => entry.id === itemId);
  if (!item?.topicId) return next;
  if (item.parts === 1) return setTopicDone(next, item.topicId, done, today);
  const siblings = items.filter((entry) => entry.topicId === item.topicId);
  const allDone = siblings.length >= item.parts && siblings.every((entry) => entry.done);
  if (allDone) return setTopicDone(next, item.topicId, true, today);
  return done ? next : writeTopicDone(next, item.topicId, false, today);
}

export function movePlanItem(data: AppData, planId: string, itemId: string, day: DayKey) {
  return editItems(data, planId, (items) =>
    sortItems(items.map((item) => (item.id === itemId ? { ...item, day } : item))),
  );
}

export function catchUpPlan(data: AppData, planId: string, today: DayKey): AppData {
  const plan = data.plans.find((item) => item.id === planId);
  if (!plan) return data;
  return editItems(data, planId, (items) =>
    rescheduleOverdue(items, today, plan.dailyMinutes, data.planPreference.restDays),
  );
}

/* ---------- Yanlış defteri ---------- */

/** Doğru çözülen soru defterden düşer; yine yanlışsa üç gün sonra yeniden gelir. */
export function answerMistake(
  data: AppData, id: string, correct: boolean, today: DayKey,
): AppData {
  return {
    ...data,
    mistakes: data.mistakes.map((item): Mistake =>
      item.id === id
        ? { ...item, tries: item.tries + 1, solved: correct, next: addDays(today, correct ? 0 : 3) }
        : item,
    ),
  };
}

export function toggleCalendarEntry(data: AppData, id: string, today: DayKey): AppData {
  const entry = data.calendar.find((item) => item.id === id);
  if (!entry) return data;
  if (entry.topicId) return setTopicDone(data, entry.topicId, !entry.done, today);
  return {
    ...data,
    calendar: data.calendar.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
  };
}

/* ---------- Ortak liste işlemleri ---------- */

type Item<K extends ListKey> = AppData[K][number];

/** Kaydı ekler; aynı kimlik varsa yerinde günceller. */
export function putItem<K extends ListKey>(data: AppData, key: K, item: Item<K>): AppData {
  const items = data[key] as Array<{ id: string }>;
  const exists = items.some((entry) => entry.id === item.id);
  return {
    ...data,
    [key]: exists
      ? items.map((entry) => (entry.id === item.id ? item : entry))
      : [...items, item],
  };
}

export function removeItem(data: AppData, key: ListKey, id: string): AppData {
  return { ...data, [key]: (data[key] as Array<{ id: string }>).filter((item) => item.id !== id) };
}

/** Silinen kaydı eski sırasına geri koyar (Geri al). */
export function restoreItem<K extends ListKey>(
  data: AppData, key: K, item: Item<K>, index: number,
): AppData {
  const items = data[key] as Array<{ id: string }>;
  if (items.some((entry) => entry.id === item.id)) return data;
  return { ...data, [key]: [...items.slice(0, index), item, ...items.slice(index)] };
}
