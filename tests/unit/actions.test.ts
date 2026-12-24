import { describe, expect, it } from "vitest";
import {
  activatePlan, answerMistake, putItem, removeItem, restoreItem, reviewTopic, savePlan, setMastery, setPlanItemDone, setTopicDone, toggleCalendarEntry,
} from "@/lib/actions";
import { addDays } from "@/lib/dates";
import { answerReview, firstReview, REVIEW_STEPS, reviewQueue, spreadReviews } from "@/lib/review";
import type { CalendarEntry, Mistake } from "@/lib/store/types";
import { getSubject } from "@/lib/yks/curriculum";
import { dataWith, plan, planItem, TODAY } from "../factory";

const topicId = planItem().topicId!;
const entry: CalendarEntry = { id: "t1", scope: "DAY", day: TODAY, topicId, title: "Konu", done: false };

describe("konu tamamlama", () => {
  it("program ve takvimle birlikte işaretlenir, ilk tekrar yarına konur", () => {
    const data = setTopicDone(dataWith({ plans: [plan([planItem()])], calendar: [entry] }), topicId, true, TODAY);
    expect(data.topics[topicId]).toMatchObject({ done: true, doneAt: TODAY, review: { stage: 0, next: "2026-12-24" } });
    expect(data.plans[0].items[0].done).toBe(true);
    expect(data.calendar[0].done).toBe(true);
  });
  it("geri açılınca hâkimiyet ve tekrar da silinir", () => {
    let data = setMastery(dataWith(), topicId, 4, TODAY);
    expect(data.topics[topicId]).toMatchObject({ done: true, mastery: 4 });
    data = setTopicDone(data, topicId, false, TODAY);
    expect(data.topics[topicId]).toEqual({ done: false, doneAt: null, mastery: null, review: null });
  });
  it("otomatik tekrar kapalıysa sıraya eklenmez", () => {
    const base = dataWith();
    const data = setTopicDone({ ...base, settings: { ...base.settings, autoReview: false } }, topicId, true, TODAY);
    expect(data.topics[topicId].review).toBeNull();
  });
  it("yeniden işaretlemek bitiş gününü değiştirmez", () => {
    const data = setTopicDone(dataWith(), topicId, true, "2026-12-01");
    expect(setTopicDone(data, topicId, true, TODAY).topics[topicId].doneAt).toBe("2026-12-01");
  });
});

describe("program oturumları", () => {
  const split = () => dataWith({ plans: [plan([planItem({ id: "a", parts: 2 }), planItem({ id: "b", part: 2, parts: 2, day: addDays(TODAY, 1) })])] });
  it("bölünmüş konu son oturumla biter, bir oturum açılınca geri açılır", () => {
    let data = setPlanItemDone(split(), "p1", "a", true, TODAY);
    expect(data.topics[topicId]?.done ?? false).toBe(false);
    data = setPlanItemDone(data, "p1", "b", true, TODAY);
    expect(data.topics[topicId].done).toBe(true);
    data = setPlanItemDone(data, "p1", "b", false, TODAY);
    expect(data.topics[topicId].done).toBe(false);
    expect(data.plans[0].items.map((item) => item.done)).toEqual([true, false]);
  });
  it("deneme oturumu konu durumuna dokunmaz", () => {
    const data = setPlanItemDone(dataWith({ plans: [plan([planItem({ kind: "exam", topicId: null })])] }), "p1", "o1", true, TODAY);
    expect(data.topics).toEqual({});
    expect(data.plans[0].items[0]).toMatchObject({ done: true, doneAt: TODAY });
  });
  it("aynı anda tek program etkindir", () => {
    let data = savePlan(dataWith({ plans: [plan([])] }), plan([], { id: "p2" }));
    expect(data.plans.filter((item) => item.active).map((item) => item.id)).toEqual(["p2"]);
    data = activatePlan(data, "p1");
    expect(data.plans.filter((item) => item.active).map((item) => item.id)).toEqual(["p1"]);
  });
});

describe("tekrar", () => {
  it("hatırladıkça aralık açılır, son basamakta biter", () => {
    let review = firstReview(TODAY);
    const gaps: Array<number | null> = [];
    let day = TODAY;
    while (review.next) {
      day = review.next;
      review = answerReview(review, "good", day);
      gaps.push(review.next ? Math.round((Date.parse(review.next) - Date.parse(day)) / 86_400_000) : null);
    }
    expect(gaps).toEqual([...REVIEW_STEPS.slice(1), null]);
  });
  it("unutulan başa döner, zorlanılan aynı basamakta erken gelir", () => {
    const review = { stage: 3, next: TODAY, last: null };
    expect(answerReview(review, "forgot", TODAY)).toEqual({ stage: 0, next: "2026-12-24", last: TODAY });
    expect(answerReview(review, "hard", TODAY)).toEqual({ stage: 3, next: "2026-12-30", last: TODAY });
  });
  it("sırası olmayan konuda bir şey değişmez", () => {
    const data = dataWith();
    expect(reviewTopic(data, topicId, "good", TODAY)).toBe(data);
  });
  it("eski konular günde beşerden yayılır, alan dışı dersler sıraya girmez", () => {
    const done = { done: true, doneAt: TODAY, mastery: null, review: null };
    const ids = getSubject("tyt-matematik")!.topics.slice(0, 7).map((topic) => topic.id);
    const foreign = getSubject("ayt-turk-dili-ve-edebiyati")!.topics[0].id;
    const data = spreadReviews(dataWith({ topics: Object.fromEntries([...ids, foreign].map((id) => [id, done])) }), TODAY);
    expect(reviewQueue(data).filter((item) => item.review.next === TODAY)).toHaveLength(5);
    expect(reviewQueue(data)).toHaveLength(7);
    expect(data.topics[foreign].review).toBeNull();
    expect(spreadReviews(data, TODAY)).toBe(data);
  });
});

describe("kayıt işlemleri", () => {
  it("ekler, günceller, siler ve aynı yere geri koyar", () => {
    const todo = (id: string) => ({ id, text: id, done: false });
    let data = dataWith({ todos: [todo("a"), todo("b"), todo("c")] });
    data = putItem(data, "todos", { ...todo("b"), done: true });
    expect(data.todos.map((item) => item.done)).toEqual([false, true, false]);
    const removed = data.todos[1];
    data = removeItem(data, "todos", "b");
    data = restoreItem(data, "todos", removed, 1);
    expect(data.todos.map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(restoreItem(data, "todos", removed, 0)).toBe(data);
  });
  it("takvimde konu işaretlemek konuyu da bitirir, serbest plan yalnız kendini", () => {
    const data = dataWith({ calendar: [entry, { ...entry, id: "t2", topicId: null }] });
    expect(toggleCalendarEntry(data, "t1", TODAY).topics[topicId].done).toBe(true);
    const free = toggleCalendarEntry(data, "t2", TODAY);
    expect(free.topics).toEqual({});
    expect(free.calendar[1].done).toBe(true);
  });
  it("yanlış soru: çözülünce kapanır, çözülemezse üç gün sonra gelir", () => {
    const mistake: Mistake = { id: "y", subjectId: "tyt-matematik", topicId: null, source: "", note: "x", answer: "", reason: "bilgi", hasImage: false, solved: false, next: TODAY, tries: 0, day: TODAY, createdAt: 1 };
    const data = dataWith({ mistakes: [mistake] });
    expect(answerMistake(data, "y", false, TODAY).mistakes[0]).toMatchObject({ solved: false, next: "2026-12-26", tries: 1 });
    expect(answerMistake(data, "y", true, TODAY).mistakes[0].solved).toBe(true);
  });
});
