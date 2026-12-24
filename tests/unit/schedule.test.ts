import { describe, expect, it } from "vitest";
import { addDays, weekdayOf } from "@/lib/dates";
import { arrange, buildSchedule, examWeekday, isOverdue, planOutlook, rescheduleOverdue, STRATEGIES, topicMinutes, type ScheduleOptions } from "@/lib/schedule";
import type { PlanItem } from "@/lib/store/types";
import { getTopic, subjectsForTrack, TRACKS } from "@/lib/yks/curriculum";
import { planItem, TODAY } from "../factory";

const topics = subjectsForTrack("SAYISAL").flatMap((subject) => subject.topics);
const build = (change: Partial<ScheduleOptions> = {}) =>
  buildSchedule({ topics, strategy: "balanced", dailyMinutes: 180, days: 14, start: TODAY, ...change });
const load = (items: PlanItem[]) => {
  const map = new Map<string, number>();
  for (const item of items) map.set(item.day, (map.get(item.day) ?? 0) + item.minutes);
  return map;
};

describe("program oluşturma", () => {
  it.each(STRATEGIES.flatMap(({ value }) => [30, 60, 180, 480].map((minutes) => [value, minutes] as const)))(
    "%s, günde %i dk: süre aşılmaz, konu iki kez eklenmez", (strategy, dailyMinutes) => {
      const items = build({ strategy, dailyMinutes });
      expect(items.length).toBeGreaterThan(0);
      for (const minutes of load(items).values()) expect(minutes).toBeLessThanOrEqual(dailyMinutes);
      expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
      for (const item of items) {
        expect(item.minutes).toBeGreaterThan(0);
        expect(item.day >= TODAY && item.day < addDays(TODAY, 14)).toBe(true);
      }
    },
  );
  it("tamamı yerleşen konunun oturumları toplam süresini verir", () => {
    const items = build({ dailyMinutes: 60, days: 60, pace: 3 });
    const byTopic = Map.groupBy(items, (item) => item.topicId!);
    const complete = [...byTopic].filter(([, list]) => list.length === list[0].parts);
    expect(complete.length).toBeGreaterThan(3);
    for (const [id, list] of complete) {
      expect(list.reduce((sum, item) => sum + item.minutes, 0)).toBe(topicMinutes(getTopic(id)!.length, 3));
    }
  });
  it("dinlenme günlerine oturum koymaz", () => {
    expect(build({ restDays: [5, 6] }).some((item) => weekdayOf(item.day) >= 5)).toBe(false);
    expect(build({ restDays: [0, 1, 2, 3, 4, 5, 6] })).toEqual([]);
  });
  it("kapalı ders gelmez, odak ders daha çok gelir", () => {
    const items = build({ modes: { "tyt-turkce": "exclude", "ayt-fizik": "focus" }, days: 30 });
    const count = (id: string) => new Set(items.filter((item) => item.topicId!.startsWith(`${id}--`)).map((item) => item.topicId)).size;
    expect(count("tyt-turkce")).toBe(0);
    expect(count("ayt-fizik")).toBeGreaterThan(count("ayt-kimya"));
  });
  it("odak dersler önce: ilk oturum odak dersten", () => {
    expect(build({ strategy: "focus-first", modes: { "ayt-kimya": "focus" } })[0].topicId).toMatch(/^ayt-kimya--/);
  });
  it("zor ve kısa sıralamaları gerçekten sıralar", () => {
    const seen = (items: PlanItem[]) => [...new Set(items.map((item) => item.topicId!))].map((id) => getTopic(id)!);
    const levels = seen(build({ strategy: "difficulty-first" })).map((topic) => topic.level);
    expect(levels).toEqual([...levels].sort((a, b) => b - a));
    const lengths = seen(build({ strategy: "short-first" })).map((topic) => topic.length);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
  });
  it("pazar günlerine sınavları sırayla ekler", () => {
    const exams = build({ exams: ["TYT", "AYT"], days: 21 }).filter((item) => item.kind === "exam");
    expect(exams.map((item) => item.title.slice(0, 3))).toEqual(["TYT", "AYT", "TYT"]);
    expect(exams.every((item) => weekdayOf(item.day) === 6)).toBe(true);
  });
  it("karıştırma başlangıç dersini değiştirir", () => {
    expect(build({ seed: 1 })[0].topicId).not.toBe(build({ seed: 0 })[0].topicId);
  });
});

describe("gecikenleri dağıtma", () => {
  it("hiçbiri geçmişte kalmaz, günlük süre aşılmaz, sıra korunur", () => {
    const items = [
      ...[5, 4, 3, 2, 1].map((back) => planItem({ id: `eski${back}`, day: addDays(TODAY, -back) })),
      planItem({ id: "bugun", minutes: 60 }),
      planItem({ id: "biten", day: addDays(TODAY, -6), done: true }),
    ];
    const next = rescheduleOverdue(items, TODAY, 100);
    expect(next.filter((item) => !item.done && item.day < TODAY)).toEqual([]);
    expect(next.find((item) => item.id === "biten")!.day).toBe(addDays(TODAY, -6));
    for (const [day, minutes] of load(next)) if (day >= TODAY) expect(minutes).toBeLessThanOrEqual(100);
    expect(next.filter((item) => item.id.startsWith("eski")).map((item) => item.id)).toEqual(["eski5", "eski4", "eski3", "eski2", "eski1"]);
  });
  it("dinlenme gününü atlar; günlük süreden uzun oturum boş güne konur", () => {
    const next = rescheduleOverdue([planItem({ day: addDays(TODAY, -1), minutes: 165 })], TODAY, 60, [2, 3]);
    expect(next[0].day).toBe(addDays(TODAY, 2));
  });
  it("geciken yoksa aynı diziyi döndürür", () => {
    const items = [planItem()];
    expect(rescheduleOverdue(items, TODAY, 60)).toBe(items);
  });
});

/** Bir dersin konuları, bitmeden sonrakine geçmeden müfredat sırasıyla ilerler. */
function expectOrder(items: PlanItem[], sameLevel = false) {
  const current = new Map<string, PlanItem>();
  for (const item of items.filter((entry) => entry.kind === "topic")) {
    const topic = getTopic(item.topicId)!;
    const key = sameLevel ? `${topic.subjectId}/${topic.level}` : topic.subjectId;
    const before = current.get(key);
    if (before?.topicId === item.topicId) expect(item.part).toBe(before!.part + 1);
    else {
      expect(item.part).toBe(1);
      if (before) {
        expect(before.part, `${before.title} bitmeden ${item.title}`).toBe(before.parts);
        expect(topic.order).toBeGreaterThan(getTopic(before.topicId)!.order);
      }
    }
    current.set(key, item);
  }
}

describe("program değişmezleri", () => {
  // Tohumlu rastgele: her koşuda aynı 150 senaryo.
  let state = 7;
  const random = (count: number) => (state = (state * 48271) % 2147483647) % count;
  const cases = Array.from({ length: 150 }, (_, index) => {
    const subjects = subjectsForTrack(TRACKS[random(TRACKS.length)].value);
    const modes = Object.fromEntries(subjects.map((subject) => [subject.id, (["focus", "normal", "normal", "exclude"] as const)[random(4)]]));
    const options: ScheduleOptions = {
      topics: subjects.flatMap((subject) => subject.topics).filter(() => random(4) > 0), modes,
      strategy: STRATEGIES[random(STRATEGIES.length)].value,
      dailyMinutes: 30 + random(20) * 30, weekendMinutes: 30 + random(25) * 30,
      days: 1 + random(178), start: addDays(TODAY, random(9)), pace: 1 + random(3), seed: random(12),
      restDays: [0, 1, 2, 3, 4, 5, 6].filter(() => random(5) === 0).slice(0, 6),
      routines: (["paragraf", "problem"] as const).filter(() => random(2) === 0),
      exams: random(2) ? ["TYT", "AYT"] : [],
    };
    return [index, options] as const;
  });
  it.each(cases)("senaryo %i", (_index, options) => {
    const items = buildSchedule(options);
    expect(buildSchedule(options)).toEqual(items);
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
    expect(items.map((item) => item.day)).toEqual(items.map((item) => item.day).sort());
    const byDay = Map.groupBy(items, (item) => item.day);
    for (const [day, list] of byDay) {
      expect(day >= options.start && day < addDays(options.start, options.days)).toBe(true);
      expect(options.restDays).not.toContain(weekdayOf(day));
      const capacity = weekdayOf(day) >= 5 ? options.weekendMinutes! : options.dailyMinutes;
      const total = list.reduce((sum, item) => sum + item.minutes, 0);
      // Yalnızca denemenin kendisi günün süresini aşabilir.
      if (total > capacity) expect(list.map((item) => item.kind)).toEqual(["exam"]);
      const routine = list.filter((item) => item.kind === "routine").reduce((sum, item) => sum + item.minutes, 0);
      expect(routine).toBeLessThanOrEqual(capacity / 2);
      for (const item of list) if (item.kind === "exam") expect(weekdayOf(day)).toBe(examWeekday(options.restDays!));
    }
    const topicsById = Map.groupBy(items.filter((item) => item.kind === "topic"), (item) => item.topicId!);
    for (const [id, list] of topicsById) {
      expect(options.modes![getTopic(id)!.subjectId]).not.toBe("exclude");
      const placed = list.reduce((sum, item) => sum + item.minutes, 0);
      const whole = topicMinutes(getTopic(id)!.length, options.pace);
      expect(list.map((item) => item.part)).toEqual(list.map((_item, index) => index + 1));
      expect(new Set(list.map((item) => item.parts)).size).toBe(1);
      if (list.length === list[0].parts) expect(placed).toBe(whole);
      else {
        expect(list[0].parts).toBe(list.length + 1);
        expect(placed).toBeLessThan(whole);
      }
      for (const item of list) expect(item.minutes).toBeGreaterThanOrEqual(20);
    }
    if (options.strategy !== "short-first") expectOrder(items, options.strategy === "difficulty-first");
    // Konu kaldıysa hiçbir çalışma gününde 30 dakikadan uzun boşluk kalmaz.
    const wanted = options.topics.filter((topic) => options.modes![topic.subjectId] !== "exclude").length;
    const finished = [...topicsById.values()].filter((list) => list.length === list[0].parts).length;
    if (finished < wanted) {
      for (let index = 0; index < options.days; index += 1) {
        const day = addDays(options.start, index);
        if (options.restDays!.includes(weekdayOf(day))) continue;
        const capacity = weekdayOf(day) >= 5 ? options.weekendMinutes! : options.dailyMinutes;
        expect(capacity - (byDay.get(day) ?? []).reduce((sum, item) => sum + item.minutes, 0), day).toBeLessThan(30);
      }
    }
  });

  it("hafta sonu ayrı süre kullanır", () => {
    const daily = load(build({ weekendMinutes: 360, dailyMinutes: 120, days: 21 }));
    for (const [day, minutes] of daily) expect(minutes).toBe(weekdayOf(day) >= 5 ? 360 : 120);
  });
  it("tek ders açıkken uzun gün boş kalmaz", () => {
    const only = topics.filter((topic) => topic.subjectId === "ayt-matematik");
    expect(load(build({ topics: only, dailyMinutes: 480, days: 3, pace: 3 })).get(TODAY)).toBe(480);
  });
  it("önce TYT: AYT oturumu ancak TYT bitince başlar", () => {
    const list = build({ strategy: "tyt-first", days: 178, dailyMinutes: 300 }).map((item) => item.topicId!.slice(0, 3));
    expect(list).toContain("ayt");
    expect(list.lastIndexOf("tyt")).toBeLessThan(list.indexOf("ayt"));
  });
  it("pazar dinlenmeyse deneme cumartesiye, hafta sonu dinlenmeyse cumaya alınır", () => {
    expect([[], [6], [5, 6], [0, 1, 2, 3, 4, 5]].map(examWeekday)).toEqual([6, 5, 4, 6]);
    expect(build({ restDays: [6], exams: ["TYT"], days: 14 }).filter((item) => item.kind === "exam")).toHaveLength(2);
  });
  it("sınava bir yıldan uzun süre varsa da sonuna kadar kurulur", () => {
    expect(build({ days: 540, routines: ["paragraf"] }).at(-1)!.day).toBe(addDays(TODAY, 539));
  });
});

describe("sınava yetişme", () => {
  const options = { topics, strategy: "balanced" as const, dailyMinutes: 60, start: TODAY, pace: 2 };
  it("yetişmiyorsa gereken en az süreyi bulur; o süreyle gerçekten yetişir", () => {
    const exam = "2027-06-19";
    const outlook = planOutlook(options, exam)!;
    expect(outlook.finish).toBeNull();
    expect(outlook.missing).toBeGreaterThan(0);
    const extra = outlook.needed! - 60;
    expect(extra % 30).toBe(0);
    const at = (more: number) => planOutlook({ ...options, dailyMinutes: 60 + more, weekendMinutes: 60 + more }, exam)!;
    expect(at(extra).missing).toBe(0);
    expect(at(extra).finish! < exam).toBe(true);
    expect(at(extra - 30).missing).toBeGreaterThan(0);
  });
  it("imkânsızsa süre uydurmaz; sınav geçmişse veya konu yoksa sonuç vermez", () => {
    expect(planOutlook({ ...options, pace: 3 }, addDays(TODAY, 3))).toMatchObject({ finish: null, needed: null });
    expect(planOutlook(options, TODAY)).toBeNull();
    expect(planOutlook({ ...options, topics: [] }, "2027-06-19")).toBeNull();
  });
});

describe("gecikenler: kaydırma", () => {
  const ids = topics.filter((topic) => topic.subjectId === "tyt-matematik").slice(0, 8).map((topic) => topic.id);
  const kimya = topics.filter((topic) => topic.subjectId === "ayt-kimya").slice(0, 8).map((topic) => topic.id);
  it("kaçırılan paragraf gecikmiş sayılmaz ve taşınmaz", () => {
    const routine = planItem({ kind: "routine", topicId: null, day: addDays(TODAY, -1) });
    expect(isOverdue(routine, TODAY)).toBe(false);
    expect(rescheduleOverdue([routine], TODAY, 60)[0]).toEqual(routine);
  });
  it("dolu programda geciken konu sona atılmaz; dersin sırası bozulmaz", () => {
    const items = ids.slice(0, 6).map((topicId, index) => planItem({ id: topicId, topicId, minutes: 60, day: addDays(TODAY, index - 2) }));
    const next = rescheduleOverdue(items, TODAY, 60);
    expect(next.map((item) => item.topicId)).toEqual(ids.slice(0, 6));
    expect(next.map((item) => item.day)).toEqual([0, 1, 2, 3, 4, 5].map((step) => addDays(TODAY, step)));
  });
  it("gerçek programda kapasite, dinlenme günü, sıra ve dakika korunur", () => {
    for (const late of [1, 3, 9]) {
      const start = addDays(TODAY, -late);
      const items = build({ start, days: 40, dailyMinutes: 180, weekendMinutes: 300, pace: 2, restDays: [2], routines: ["paragraf", "problem"], exams: ["TYT", "AYT"] });
      const next = rescheduleOverdue(items, TODAY, 180, [2], 300);
      expect(next.map((item) => item.id).sort()).toEqual(items.map((item) => item.id).sort());
      expect(next.reduce((sum, item) => sum + item.minutes, 0)).toBe(items.reduce((sum, item) => sum + item.minutes, 0));
      expect(next.some((item) => isOverdue(item, TODAY))).toBe(false);
      expectOrder(next);
      for (const [day, list] of Map.groupBy(next, (item) => item.day)) {
        if (day < TODAY) continue;
        expect(weekdayOf(day)).not.toBe(2);
        expect(list.reduce((sum, item) => sum + item.minutes, 0), day).toBeLessThanOrEqual(weekdayOf(day) >= 5 ? 300 : 180);
      }
    }
  });
  it("sınavdan sonraya oturum koymaz, sığmayanı en boş güne ekler", () => {
    const last = addDays(TODAY, 2);
    const items = [...ids, ...kimya].map((topicId, index) => planItem({ id: topicId, topicId, minutes: 60, day: addDays(TODAY, -20 + index) }));
    const next = rescheduleOverdue(items, TODAY, 60, [], 60, last);
    expect(next.every((item) => item.day >= TODAY && item.day <= last)).toBe(true);
    expectOrder(next);
  });
  it("kaçan deneme denemesiz ilk uygun güne gider", () => {
    const exam = (id: string, day: string) => planItem({ id, kind: "exam", topicId: null, minutes: 165, day });
    const next = rescheduleOverdue([exam("eski", "2026-12-20"), exam("pazar", "2026-12-27")], TODAY, 120, [], 240);
    expect(next.map((item) => [item.id, item.day])).toEqual([["eski", "2026-12-26"], ["pazar", "2026-12-27"]]);
  });
});

describe("bölüm numaraları", () => {
  const part = (id: string, number: number, day: string, parts = 3) => planItem({ id, part: number, parts, day });
  const items = [part("a", 1, TODAY), part("b", 2, addDays(TODAY, 1))]; // üçüncü parça programa sığmamış
  it("taşınınca güne göre yenilenir, sığmayan parça unutulmaz", () => {
    const next = arrange(items, [{ ...items[0], day: addDays(TODAY, 5) }, items[1]]);
    expect(next.map((item) => [item.id, item.part, item.parts])).toEqual([["b", 1, 3], ["a", 2, 3]]);
  });
  it("değişmeyen oturum aynı nesne kalır", () => {
    expect(arrange(items, items)).toEqual(items);
    expect(arrange(items, items)[0]).toBe(items[0]);
  });
});
