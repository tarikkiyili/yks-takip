import type { DayKey } from "@/lib/dates";
import { addDays, diffDays } from "@/lib/dates";
import { answerReview, firstReview, type Recall } from "@/lib/review";
import { arrange, rescheduleOverdue, sortItems } from "@/lib/schedule";
import type { AppData, ListKey, Mistake, Plan, PlanItem, TopicState } from "@/lib/store/types";
import { getTopic, subjectsForTrack } from "@/lib/yks/curriculum";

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
            review: data.settings.autoReview ? firstReview(today, data.profile.examDay) : null,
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
  // Konuya bağlı rutin, bitmiş konunun tekrarıdır; konuyla birlikte açılıp kapanmaz.
  const matches = (item: PlanItem) =>
    item.kind === "topic" && item.topicId === topicId && item.done !== done;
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
    calendar: syncCalendar(next, topicId, done),
  };
}

const syncCalendar = (data: AppData, topicId: string, done: boolean) =>
  data.calendar.some((entry) => entry.topicId === topicId && entry.done !== done)
    ? data.calendar.map((entry) => (entry.topicId === topicId ? { ...entry, done } : entry))
    : data.calendar;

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
      [topicId]: { ...state, review: answerReview(state.review, recall, today, data.profile.examDay) },
    },
  };
}

/**
 * Denemede eksik çıkan, daha önce bitirilmiş konuları ertesi günün tekrarına
 * alır. Denemeden sonra bitirilen veya tekrar edilen konuya dokunmaz.
 */
export function reviewWeakTopics(data: AppData, topicIds: string[], examDay: DayKey, today: DayKey): AppData {
  const next = addDays(today, 1);
  if (next === data.profile.examDay) return data;
  const due = topicIds.filter((id) => {
    const state = topicState(data, id);
    const last = [state.doneAt ?? "", state.review?.last ?? ""].sort()[1];
    return state.done && last <= examDay && (!state.review?.next || state.review.next > next);
  });
  if (!due.length) return data;
  const topics = { ...data.topics };
  for (const id of due) topics[id] = { ...topics[id], review: { stage: 0, next, last: topics[id].review?.last ?? null } };
  return { ...data, topics };
}

/* ---------- Kaynaklar ---------- */

export function advanceBook(data: AppData, id: string, amount: number, today: DayKey): AppData {
  return {
    ...data,
    books: data.books.map((book) =>
      book.id === id
        ? { ...book, done: Math.min(book.total, Math.max(0, book.done + amount)), last: amount > 0 ? today : book.last }
        : book,
    ),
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
  if (!item?.topicId || item.kind !== "topic") return next;
  const siblings = items.filter((entry) => entry.kind === "topic" && entry.topicId === item.topicId);
  const allDone = siblings.length >= Math.max(...siblings.map((entry) => entry.parts)) && siblings.every((entry) => entry.done);
  if (allDone || (!done && siblings.length === 1)) return setTopicDone(next, item.topicId, done, today);
  if (done) return next;
  const reopened = writeTopicDone(next, item.topicId, false, today);
  return { ...reopened, calendar: syncCalendar(reopened, item.topicId, false) };
}

/** Oturumu ekler, değiştirir veya (`null`) siler; bölüm numaraları yenilenir. */
export function editPlanItem(data: AppData, planId: string, itemId: string, item: PlanItem | null) {
  return editItems(data, planId, (items) => {
    const exists = items.some((entry) => entry.id === itemId);
    const next = items.flatMap((entry) => (entry.id !== itemId ? [entry] : item ? [item] : []));
    if (item && !exists) next.push(item);
    // Silinen parça "programa sığmadı" sayılmasın diye toplamdan da düşer.
    const before = item ? items : items.filter((entry) => entry.id !== itemId).map((entry) => {
      const gone = items.find((other) => other.id === itemId);
      return gone?.kind === "topic" && entry.kind === "topic" && entry.topicId === gone.topicId
        ? { ...entry, parts: Math.max(1, entry.parts - 1) } : entry;
    });
    return arrange(before, next);
  });
}

export const movePlanItem = (data: AppData, planId: string, itemId: string, day: DayKey) =>
  editItems(data, planId, (items) =>
    arrange(items, items.map((item) => (item.id === itemId ? { ...item, day } : item))),
  );

/** Etkin alanın dışında kalmış, bitmemiş konu oturumları. */
export function foreignItems(data: AppData, plan: Plan) {
  const allowed = new Set(subjectsForTrack(data.profile.track).map((subject) => subject.id));
  return plan.items.filter((item) => !item.done && item.kind === "topic" && !allowed.has(getTopic(item.topicId)?.subjectId ?? ""));
}

/**
 * Programı yeniden başlatır. Pazar denemesi ve dinlenme günleri kaymasın diye
 * tam hafta ötelenir; biten konular ve sınavdan sonraya düşenler alınmaz.
 */
export function copyPlan(data: AppData, plan: Plan, today: DayKey): Plan {
  const weeks = Math.ceil(diffDays(plan.items[0]?.day ?? plan.start, today) / 7) * 7;
  const { examDay } = data.profile;
  const items = plan.items
    .map((item) => ({ ...item, id: newId(), day: addDays(item.day, weeks), done: false, doneAt: null }))
    .filter((item) => (item.kind !== "topic" || !topicState(data, item.topicId!).done) && (examDay <= today || item.day < examDay));
  return {
    ...plan, id: newId(), name: `${plan.name.slice(0, 72)} (kopya)`, start: items[0]?.day ?? today, active: true, createdAt: Date.now(),
    items: arrange([], items),
  };
}

export function catchUpPlan(data: AppData, planId: string, today: DayKey): AppData {
  const plan = data.plans.find((item) => item.id === planId);
  if (!plan) return data;
  const { examDay } = data.profile;
  return editItems(data, planId, (items) =>
    rescheduleOverdue(items, today, plan.dailyMinutes, plan.restDays, plan.weekendMinutes, examDay > today ? addDays(examDay, -1) : null),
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
  // Bu arada başka program etkinleştiyse geri gelen edilgen kalır.
  const back = key === "plans" && activePlan(data) ? { ...item, active: false } : item;
  return { ...data, [key]: [...items.slice(0, index), back, ...items.slice(index)] };
}
