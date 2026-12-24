import { describe, expect, it } from "vitest";
import { addDays, weekdayOf } from "@/lib/dates";
import { buildSchedule, rescheduleOverdue, STRATEGIES, topicMinutes, type ScheduleOptions } from "@/lib/schedule";
import type { PlanItem } from "@/lib/store/types";
import { getTopic, subjectsForTrack } from "@/lib/yks/curriculum";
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
