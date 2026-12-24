import { describe, expect, it } from "vitest";
import { fullExams, goalTotal, hasAllNets, isBranchExam, isFullExam, recentNets, totalNet, weakTopicCounts } from "@/lib/exams";
import { activeDays, advice, dayStats, planProgress, priorities, questionsBySubject, streakOf, trackEstimate } from "@/lib/stats";
import { TRACKS } from "@/lib/yks/curriculum";
import { possibleNets, sectionsFor } from "@/lib/yks/sections";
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

const examOf = (id: string, type: "TYT" | "AYT" | "YDT", sections: Array<[string, number, number]>, day = TODAY) =>
  ({ ...tytExam(id, day, [0, 0, 0, 0]), exam: type, sections: sections.map(([key, correct, wrong]) => ({ key, correct, wrong })) });
const SAY_AYT: Array<[string, number, number]> = [["ayt_matematik", 25, 0], ["fizik", 8, 0], ["kimya", 8, 0], ["biyoloji", 8, 0]];

describe("ortalama ve kapsam", () => {
  it("ortalama, o testte çıkabilecek bir nettir", () => {
    const exams = [[6, 0], [5, 0], [5, 1]].map(([correct, wrong], index) => examOf(String(index), "AYT", [["cografya", correct, wrong]]));
    const net = recentNets(dataWith({ exams })).cografya;
    expect(possibleNets(6)).toContain(net);
    expect(net).toBe(5);
  });
  it("eksi ortalama sıfıra çekilmez", () => {
    expect(recentNets(dataWith({ exams: [examOf("1", "AYT", [["din", 0, 6]])] })).din).toBe(-1.5);
  });
  it("bir testin neti bilinmiyorsa sıra tahmin edilmez", () => {
    const tyt = tytExam("1", TODAY, [30, 12, 25, 12]);
    expect(trackEstimate(dataWith({ exams: [tyt, examOf("2", "AYT", [["fizik", 10, 0]])] }))).toBeNull();
    expect(trackEstimate(dataWith({ exams: [tyt, examOf("3", "AYT", SAY_AYT)] }))).not.toBeNull();
    expect(hasAllNets("TYT", recentNets(dataWith({ exams: [tyt] })))).toBe(true);
  });
  it.each(TRACKS.map((track) => track.value))("%s: kendi alanının denemesi branş sayılmaz", (track) => {
    for (const type of ["TYT", "AYT", "YDT"] as const) {
      const defs = sectionsFor(type, track);
      if (defs.length) expect(isBranchExam(examOf("1", type, defs.map((def) => [def.key, 1, 0])))).toBe(false);
    }
    expect(isBranchExam(examOf("2", "AYT", [["fizik", 1, 0]]))).toBe(true);
  });
  it("sayısal denemesi eşit ağırlık eğilimine karışmaz", () => {
    const data = dataWith({ exams: [examOf("1", "AYT", SAY_AYT)] });
    expect(fullExams(data, "AYT")).toHaveLength(1);
    expect(fullExams({ ...data, profile: { ...data.profile, track: "ESIT_AGIRLIK" } }, "AYT")).toEqual([]);
  });
  it("toplam hedef ancak bütün testlere hedef yazılınca vardır", () => {
    expect(goalTotal({ turkce: 34 }, "TYT", "SAYISAL")).toBeNull();
    expect(goalTotal({ turkce: 34, sosyal: 14, tyt_matematik: 30.25, fen: 0 }, "TYT", "SAYISAL")).toBe(78.25);
    expect(goalTotal({}, "AYT", "DIL")).toBeNull();
  });
});

describe("denemelerin çalışmaya katkısı", () => {
  it("deneme süresi ve işaretlenen sorular bir kez sayılır, süresiz deneme süre eklemez", () => {
    const timed = { ...tytExam("1", TODAY, [30, 10, 20, 10], 2), minutes: 165 };
    const [day] = dayStats(dataWith({ exams: [timed, tytExam("2", TODAY, [1, 0, 0, 0])], sessions: [session("s", TODAY, 40)] }), TODAY, TODAY);
    expect(day).toMatchObject({ minutes: 205, questions: 79, correct: 71 });
  });
  it("kaçırılan rutinler program ilerlemesini düşürmez", () => {
    const routine = (id: string, day: string, done = false) => planItem({ id, kind: "routine", topicId: null, day, done });
    const list = plan([routine("a", "2026-12-20"), routine("b", "2026-12-21", true), routine("c", TODAY), planItem({ day: "2026-12-20" })]);
    expect(planProgress(list, TODAY)).toMatchObject({ done: 1, total: 3 });
  });
});
