import { describe, expect, it } from "vitest";
import {
  activatePlan, answerMistake, catchUpPlan, copyPlan, editPlanItem, foreignItems, putItem, removeItem, restoreItem, reviewTopic, reviewWeakTopics, savePlan, setMastery, setPlanItemDone, setTopicDone, toggleCalendarEntry,
} from "@/lib/actions";
import { addDays } from "@/lib/dates";
import { answerReview, firstReview, REVIEW_STEPS, reviewQueue, reviewsPerDay, spreadReviews, unplannedReviews } from "@/lib/review";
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

const withExam = (examDay: string, change: Parameters<typeof dataWith>[0] = {}) => {
  const data = dataWith(change);
  return { ...data, profile: { ...data.profile, examDay } };
};

describe("program düzenleme", () => {
  const extra = planItem({ id: "ek", day: addDays(TODAY, 3) });
  const halves = [planItem({ id: "a", parts: 2 }), planItem({ id: "b", part: 2, parts: 2, day: addDays(TODAY, 1) })];
  it("aynı konuya eklenen ikinci oturum tek başına konuyu bitirmez", () => {
    let data = dataWith({ plans: [plan([planItem()])] });
    data = editPlanItem(data, "p1", "ek", extra);
    expect(data.plans[0].items.map((item) => [item.part, item.parts])).toEqual([[1, 2], [2, 2]]);
    data = setPlanItemDone(data, "p1", "ek", true, TODAY);
    expect(data.topics[topicId]?.done ?? false).toBe(false);
    expect(data.plans[0].items[0].done).toBe(false);
    data = setPlanItemDone(data, "p1", "o1", true, TODAY);
    expect(data.topics[topicId].done).toBe(true);
  });
  it("bölünmüş konunun bir oturumu silinince kalanlar konuyu bitirebilir", () => {
    const data = editPlanItem(dataWith({ plans: [plan(halves)] }), "p1", "a", null);
    expect(data.plans[0].items[0]).toMatchObject({ id: "b", part: 1, parts: 1 });
    expect(setPlanItemDone(data, "p1", "b", true, TODAY).topics[topicId].done).toBe(true);
  });
  it("silinip geri alınan oturum aynı numaralarla döner", () => {
    const data = dataWith({ plans: [plan(halves)] });
    expect(editPlanItem(editPlanItem(data, "p1", "a", null), "p1", "a", halves[0]).plans[0].items).toEqual(halves);
  });
  it("bitmiş konunun tekrar oturumu konunun durumuna ve yıldızına dokunmaz", () => {
    let data = setMastery(dataWith({ plans: [plan([planItem({ id: "tekrar", kind: "routine" })])] }), topicId, 4, TODAY);
    expect(data.plans[0].items[0].done).toBe(false);
    data = setPlanItemDone(setPlanItemDone(data, "p1", "tekrar", true, TODAY), "p1", "tekrar", false, TODAY);
    expect(data.topics[topicId]).toMatchObject({ done: true, mastery: 4 });
  });
  it("bir bölüm geri açılınca takvimdeki konu da açılır", () => {
    let data = dataWith({ calendar: [entry], plans: [plan(halves)] });
    data = setTopicDone(data, topicId, true, TODAY);
    data = setPlanItemDone(data, "p1", "a", false, TODAY);
    expect(data.topics[topicId].done).toBe(false);
    expect(data.calendar[0].done).toBe(false);
  });
  it("gecikenler programın dinlenme günü ve hafta sonu süresiyle, sınavdan önceye dağıtılır", () => {
    const late = [1, 2, 3].map((back) => planItem({ id: `g${back}`, kind: "topic", topicId: getSubject("tyt-matematik")!.topics[4 - back].id, minutes: 120, day: addDays(TODAY, -back) }));
    const data = withExam(addDays(TODAY, 30), { plans: [plan(late, { restDays: [2, 3], dailyMinutes: 120, weekendMinutes: 240 })] });
    // Çarşamba ve perşembe dinlenme: cuma bir, cumartesi iki oturum.
    expect(catchUpPlan(data, "p1", TODAY).plans[0].items.map((item) => item.day).sort()).toEqual(["2026-12-25", "2026-12-26", "2026-12-26"]);
    const soon = { ...data, profile: { ...data.profile, examDay: addDays(TODAY, 3) } };
    expect(catchUpPlan(soon, "p1", TODAY).plans[0].items.every((item) => item.day < addDays(TODAY, 3))).toBe(true);
  });
  it("kopya tam hafta kayar; biten konu ve sınavdan sonrası alınmaz", () => {
    const other = getSubject("tyt-matematik")!.topics[5].id;
    const old = plan([
      planItem({ id: "x", day: "2026-12-06", kind: "exam", topicId: null, done: true, doneAt: "2026-12-06" }),
      planItem({ id: "y", day: "2026-12-08", done: true }), planItem({ id: "z", topicId: other, day: "2026-12-09" }),
      planItem({ id: "son", topicId: other, day: "2026-12-30" }),
    ], { active: false, name: "a".repeat(80) });
    const data = withExam("2027-01-15", { topics: { [topicId]: { done: true, doneAt: TODAY, mastery: null, review: null } } });
    const copy = copyPlan(data, old, TODAY);
    expect(copy.items.map((item) => [item.kind, item.day, item.done])).toEqual([["exam", "2026-12-27", false], ["topic", "2026-12-30", false]]);
    expect(copy.name.length).toBeLessThanOrEqual(80);
  });
  it("alan değişince dışarıda kalan bitmemiş oturumlar bulunur", () => {
    const base = plan([planItem(), planItem({ id: "k", topicId: getSubject("ayt-kimya")!.topics[0].id }), planItem({ id: "r", kind: "routine", topicId: null })]);
    const data = dataWith();
    expect(foreignItems(data, base)).toEqual([]);
    expect(foreignItems({ ...data, profile: { ...data.profile, track: "SOZEL" } }, base).map((item) => item.id)).toEqual(["k"]);
  });
  it("silinen etkin program geri alınınca iki etkin program oluşmaz", () => {
    const [first, second] = [plan([]), plan([], { id: "p2" })];
    const data = restoreItem(dataWith({ plans: [second] }), "plans", first, 0);
    expect(data.plans.filter((item) => item.active).map((item) => item.id)).toEqual(["p2"]);
    expect(restoreItem(dataWith(), "plans", first, 0).plans[0].active).toBe(true);
  });
});

describe("sınava göre tekrar", () => {
  it("hiçbir tekrar sınav gününe veya sonrasına düşmez", () => {
    for (let left = 1; left <= 80; left += 1) {
      const examDay = addDays(TODAY, left);
      let review = firstReview(TODAY, examDay);
      for (let count = 0; review.next; count += 1) {
        expect(review.next < examDay, `${left} gün kala ${review.next}`).toBe(true);
        expect(count).toBeLessThanOrEqual(REVIEW_STEPS.length);
        review = answerReview(review, "good", review.next, examDay);
      }
    }
  });
  it("kalan süreden uzun aralık yarıya çekilir, sınav arifesinde tekrar kurulmaz", () => {
    const review = { stage: 3, next: TODAY, last: null };
    expect(answerReview(review, "good", TODAY, addDays(TODAY, 20)).next).toBe(addDays(TODAY, 10));
    expect(answerReview(review, "forgot", TODAY, addDays(TODAY, 1)).next).toBeNull();
  });
  it("sınav günü geçmişse aralıklar olağan işler", () => {
    expect(firstReview(TODAY, addDays(TODAY, -5)).next).toBe(addDays(TODAY, 1));
  });
  it("eski konular sınava yetişecek hızda yayılır; alan dışı konu sayılmaz", () => {
    const done = { done: true, doneAt: TODAY, mastery: null, review: null };
    const ids = getSubject("tyt-matematik")!.topics.slice(0, 20).map((topic) => topic.id);
    const foreign = getSubject("ayt-turk-dili-ve-edebiyati")!.topics[0].id;
    const data = withExam(addDays(TODAY, 3), { topics: Object.fromEntries([...ids, foreign].map((id) => [id, done])) });
    expect(unplannedReviews(data)).toBe(20);
    expect(reviewsPerDay(data, TODAY)).toBeGreaterThan(5);
    const queue = reviewQueue(spreadReviews(data, TODAY));
    expect(queue.length).toBeGreaterThanOrEqual(20);
    expect(queue.every((item) => item.review.next < addDays(TODAY, 3))).toBe(true);
  });
});

describe("denemede eksik çıkan konu", () => {
  const topics = { [topicId]: { done: true, doneAt: "2026-12-01", mastery: 4, review: { stage: 4, next: "2027-01-20", last: "2026-12-10" } } };
  const other = getSubject("tyt-matematik")!.topics[6].id;
  it("bitmiş konu yarının tekrarına gelir, bitmemiş konuya dokunulmaz", () => {
    const data = reviewWeakTopics(dataWith({ topics }), [topicId, other], TODAY, TODAY);
    expect(data.topics[topicId]).toMatchObject({ mastery: 4, review: { stage: 0, next: addDays(TODAY, 1), last: "2026-12-10" } });
    expect(data.topics[other]).toBeUndefined();
  });
  it("denemeden sonra tekrar edilmiş konu geri çekilmez", () => {
    const data = dataWith({ topics });
    expect(reviewWeakTopics(data, [topicId], "2026-12-05", TODAY)).toEqual(data);
  });
  it("zaten yarın veya önce gelecekse değişmez; sınav yarınsa eklenmez", () => {
    const due = dataWith({ topics: { [topicId]: { ...topics[topicId], review: { stage: 2, next: TODAY, last: null } } } });
    expect(reviewWeakTopics(due, [topicId], TODAY, TODAY).topics[topicId].review!.next).toBe(TODAY);
    const eve = withExam(addDays(TODAY, 1), { topics });
    expect(reviewWeakTopics(eve, [topicId], TODAY, TODAY)).toEqual(eve);
  });
});
