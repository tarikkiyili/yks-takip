import { describe, expect, it } from "vitest";
import { fullExams, isFullExam, recentNets, totalNet, weakTopicCounts } from "@/lib/exams";
import { activeDays, advice, dayStats, priorities, questionsBySubject, streakOf } from "@/lib/stats";
import { dataWith, plan, planItem, TODAY, tytExam } from "../factory";

const question = (id: string, day: string, subjectId: string, correct: number, wrong: number, blank: number) =>
  ({ id, day, subjectId, topicId: null, correct, wrong, blank, createdAt: 1 });
const session = (id: string, day: string, minutes: number) => ({ id, day, minutes, subjectId: null, notes: "", createdAt: 1 });

describe("denemeler", () => {
  it("toplam net yanlışları düşer", () => {
    expect(totalNet(tytExam("1", TODAY, [30, 15, 25, 12], 4))).toBe(78);
  });
  it("eksik testli deneme branş sayılır ve eğilime girmez", () => {
    const branch = { ...tytExam("2", TODAY, [30, 0, 0, 0]), sections: [{ key: "turkce", correct: 30, wrong: 0 }] };
    const data = dataWith({ exams: [tytExam("1", "2026-12-20", [30, 15, 25, 12]), branch] });
    expect(isFullExam(branch, "SAYISAL")).toBe(false);
    expect(fullExams(data, "TYT").map((exam) => exam.id)).toEqual(["1"]);
  });
  it("son netler branş dahil son üç sonucun ortalamasıdır", () => {
    const exams = [10, 20, 30, 40].map((net, index) => tytExam(String(index), `2026-12-0${index + 1}`, [net, 10, 10, 10]));
    expect(recentNets(dataWith({ exams })).turkce).toBe(30);
  });
  it("eksik konular sıklığa göre sıralanır", () => {
    const exams = [["a", "b"], ["b"]].map((weakTopics, index) => ({ ...tytExam(String(index), TODAY, [1, 1, 1, 1]), weakTopics }));
    expect(weakTopicCounts(exams)).toEqual([{ topicId: "b", count: 2 }, { topicId: "a", count: 1 }]);
  });
});

describe("istatistik", () => {
  it("gün toplamları aralık dışını saymaz", () => {
    const data = dataWith({
      sessions: [session("1", TODAY, 50), session("2", TODAY, 30), session("3", "2026-12-01", 90)],
      questions: [question("1", TODAY, "tyt-turkce", 20, 5, 5)],
    });
    const days = dayStats(data, "2026-12-22", TODAY);
    expect(days).toHaveLength(2);
    expect(days[1]).toMatchObject({ minutes: 80, questions: 30, correct: 20 });
    expect(days[0]).toMatchObject({ minutes: 0, questions: 0 });
  });
  it("seri: bugün boşsa dünden sayar, boşlukta kopar", () => {
    const days = new Set(["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-21", "2026-12-22"]);
    expect(streakOf(days, TODAY)).toEqual({ current: 2, best: 3 });
    expect(streakOf(days, "2026-12-24")).toEqual({ current: 0, best: 3 });
    expect(streakOf(new Set(), TODAY)).toEqual({ current: 0, best: 0 });
  });
  it("seri ay ve yıl sonunu geçer", () => {
    expect(streakOf(new Set(["2026-12-31", "2027-01-01"]), "2027-01-01").current).toBe(2);
  });
  it("programdaki tamamlama da çalışılan gün sayılır", () => {
    expect(activeDays(dataWith({ plans: [plan([planItem({ done: true, doneAt: TODAY })])] })).has(TODAY)).toBe(true);
  });
  it("ders bazında başarı", () => {
    const rows = questionsBySubject([question("1", TODAY, "tyt-turkce", 8, 2, 0), question("2", TODAY, "tyt-turkce", 7, 0, 3)]);
    expect(rows[0]).toMatchObject({ total: 20, accuracy: 75 });
  });
  it("düşük başarı dersi öne taşır ve nedenini söyler", () => {
    const data = dataWith({ questions: [question("1", TODAY, "ayt-kimya", 5, 25, 0)] });
    expect(priorities(data)[0].subject.id).toBe("ayt-kimya");
    expect(priorities(data)[0].reasons.join()).toContain("soru başarısı %17");
  });
  it("öneriler: geciken oturum her şeyden önce gelir", () => {
    const data = dataWith({ plans: [plan([planItem({ day: "2026-12-20" })])] });
    expect(advice(data, TODAY)[0].id).toBe("overdue");
    expect(advice(dataWith(), TODAY)[0].id).toBe("plan");
  });
});
