import { emptyData } from "@/lib/store/defaults";
import type { AppData, Plan, PlanItem, PracticeExam } from "@/lib/store/types";

export const TODAY = "2026-12-23"; // çarşamba

export const dataWith = (change: Partial<AppData> = {}): AppData => ({ ...emptyData(), ...change });

export const planItem = (change: Partial<PlanItem> = {}): PlanItem => ({
  id: "o1", kind: "topic", topicId: "tyt-matematik--rasyonel-sayilar", title: "Rasyonel Sayılar", day: TODAY,
  minutes: 40, part: 1, parts: 1, done: false, doneAt: null, ...change,
});

export const plan = (items: PlanItem[], change: Partial<Plan> = {}): Plan => ({
  id: "p1", name: "Program", strategy: "balanced", dailyMinutes: 120, weekendMinutes: 120, restDays: [], days: 7, start: TODAY, active: true, createdAt: 1, items, ...change,
});

export const tytExam = (id: string, day: string, correct: [number, number, number, number], wrong = 0): PracticeExam => ({
  id, name: `Deneme ${id}`, exam: "TYT", day, difficulty: "MEDIUM", minutes: null, notes: "", weakTopics: [], createdAt: 1,
  sections: ["turkce", "sosyal", "tyt_matematik", "fen"].map((key, index) => ({ key, correct: correct[index], wrong })),
});
