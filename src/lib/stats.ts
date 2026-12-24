import { addDays, daysBetween, type DayKey } from "@/lib/dates";
import { byNewest, fullExams, hasAllNets, recentNets, totalNet, weakTopicCounts } from "@/lib/exams";
import { percent } from "@/lib/format";
import { reviewQueue } from "@/lib/review";
import { isOverdue } from "@/lib/schedule";
import type { AppData, Plan } from "@/lib/store/types";
import { examsForTrack, subjectsForTrack, type ExamType, type Subject } from "@/lib/yks/curriculum";
import { estimate, TRACK_SCORE, type Nets } from "@/lib/yks/score";
import { activePlan } from "@/lib/actions";

export interface Progress {
  done: number;
  total: number;
  percent: number;
}

export interface SubjectProgress extends Progress {
  subject: Subject;
  mastery: number | null;
}

export function subjectProgress(data: AppData, subject: Subject): SubjectProgress {
  let done = 0;
  const marks: number[] = [];
  for (const topic of subject.topics) {
    const state = data.topics[topic.id];
    if (state?.done) done += 1;
    if (state?.mastery) marks.push(state.mastery);
  }
  return {
    subject, done, total: subject.topics.length, percent: percent(done, subject.topics.length),
    mastery: marks.length ? marks.reduce((sum, value) => sum + value, 0) / marks.length : null,
  };
}

export const allProgress = (data: AppData) =>
  subjectsForTrack(data.profile.track).map((subject) => subjectProgress(data, subject));

export function sumProgress(rows: Progress[]): Progress {
  const done = rows.reduce((sum, row) => sum + row.done, 0);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  return { done, total, percent: percent(done, total) };
}

export interface DayStat {
  day: DayKey;
  minutes: number;
  questions: number;
  correct: number;
  topics: number;
}

/** İstenen aralığın her günü için çalışma, soru ve biten konu sayısı. */
export function dayStats(data: AppData, from: DayKey, to: DayKey): DayStat[] {
  const map = new Map<DayKey, DayStat>(
    daysBetween(from, to).map((day) => [day, { day, minutes: 0, questions: 0, correct: 0, topics: 0 }]),
  );
  for (const item of data.sessions) {
    const stat = map.get(item.day);
    if (stat) stat.minutes += item.minutes;
  }
  for (const item of data.questions) {
    const stat = map.get(item.day);
    if (!stat) continue;
    stat.questions += item.correct + item.wrong + item.blank;
    stat.correct += item.correct;
  }
  // Denemede işaretlenen sorular ve yazılan süre de o günün çalışmasıdır.
  for (const exam of data.exams) {
    const stat = map.get(exam.day);
    if (!stat) continue;
    stat.minutes += exam.minutes ?? 0;
    for (const section of exam.sections) {
      stat.questions += section.correct + section.wrong;
      stat.correct += section.correct;
    }
  }
  for (const state of Object.values(data.topics)) {
    const stat = state.doneAt ? map.get(state.doneAt) : undefined;
    if (stat) stat.topics += 1;
  }
  return [...map.values()];
}

export function activeDays(data: AppData): Set<DayKey> {
  const days = new Set<DayKey>();
  for (const item of data.sessions) days.add(item.day);
  for (const item of data.questions) days.add(item.day);
  for (const item of data.exams) days.add(item.day);
  for (const item of data.books) if (item.last) days.add(item.last);
  for (const state of Object.values(data.topics)) {
    if (state.doneAt) days.add(state.doneAt);
    if (state.review?.last) days.add(state.review.last);
  }
  for (const plan of data.plans) {
    for (const item of plan.items) if (item.doneAt) days.add(item.doneAt);
  }
  return days;
}

/** Art arda çalışılan gün. Bugün henüz boşsa dünden sayar, seri bozulmaz. */
export function streakOf(days: Set<DayKey>, today: DayKey) {
  let cursor = days.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (days.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  let best = 0;
  let run = 0;
  let previous = "";
  for (const day of [...days].sort()) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { current, best };
}

export function todayPlanItems(data: AppData, today: DayKey) {
  const plan = activePlan(data);
  return {
    plan,
    items: plan?.items.filter((item) => item.day === today) ?? [],
    overdue: plan?.items.filter((item) => isOverdue(item, today)) ?? [],
  };
}

/** Program ilerlemesi. Kaçırılmış rutinler telafi edilmediği için sayılmaz. */
export function planProgress(plan: Plan, today: DayKey): Progress {
  const counted = plan.items.filter((item) => item.kind !== "routine" || item.done || item.day >= today);
  const done = counted.filter((item) => item.done).length;
  return { done, total: counted.length, percent: percent(done, counted.length) };
}

/** Adayın puan türünde tahmin; bir testin neti hiç bilinmiyorsa null. */
export function trackEstimate(data: AppData, nets: Nets = recentNets(data)) {
  const { track, diploma, placedLastYear } = data.profile;
  const type = TRACK_SCORE[track];
  return hasAllNets(type, nets) ? estimate(type, nets, diploma, placedLastYear) : null;
}

export interface SubjectQuestions {
  subjectId: string;
  correct: number;
  wrong: number;
  blank: number;
  total: number;
  accuracy: number;
}

export function questionsBySubject(logs: AppData["questions"]): SubjectQuestions[] {
  const map = new Map<string, SubjectQuestions>();
  for (const log of logs) {
    const row = map.get(log.subjectId) ?? {
      subjectId: log.subjectId, correct: 0, wrong: 0, blank: 0, total: 0, accuracy: 0,
    };
    row.correct += log.correct;
    row.wrong += log.wrong;
    row.blank += log.blank;
    row.total = row.correct + row.wrong + row.blank;
    row.accuracy = percent(row.correct, row.total);
    map.set(log.subjectId, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export interface Priority {
  subject: Subject;
  score: number;
  reasons: string[];
}

/** Hangi derse öncelik verilmeli: konu eksiği, soru başarısı ve denemelerdeki eksikler. */
export function priorities(data: AppData): Priority[] {
  const accuracy = new Map(questionsBySubject(data.questions).map((row) => [row.subjectId, row]));
  const weak = weakTopicCounts([...data.exams].sort(byNewest).slice(0, 8));
  return allProgress(data)
    .map(({ subject, percent: done, total, done: count }) => {
      const reasons: string[] = [];
      let score = (100 - done) * 0.6;
      if (count < total) reasons.push(`${total - count} konu kaldı`);
      const questions = accuracy.get(subject.id);
      if (questions && questions.total >= 20 && questions.accuracy < 70) {
        score += (70 - questions.accuracy) * 0.6;
        reasons.push(`soru başarısı %${questions.accuracy}`);
      }
      const misses = weak
        .filter((item) => item.topicId.startsWith(`${subject.id}--`))
        .reduce((sum, item) => sum + item.count, 0);
      if (misses) {
        score += Math.min(30, misses * 6);
        reasons.push(`denemelerde ${misses} eksik`);
      }
      return { subject, score, reasons };
    })
    .filter((item) => item.reasons.length > 0)
    .sort((a, b) => b.score - a.score);
}

export interface Advice {
  id: string;
  title: string;
  detail: string;
  href: string;
  tone: "accent" | "good" | "warn" | "bad";
}

/** Ana sayfadaki öneriler; en acil olan başta. */
export function advice(data: AppData, today: DayKey): Advice[] {
  const list: Advice[] = [];
  const { plan, items, overdue } = todayPlanItems(data, today);
  if (overdue.length) {
    list.push({
      id: "overdue", tone: "warn", href: "/program",
      title: `${overdue.length} oturum gecikti`,
      detail: "Tek dokunuşla önündeki günlere dağıtabilirsin.",
    });
  }
  const due = reviewQueue(data).filter((item) => item.review.next <= today).length;
  if (due) {
    list.push({
      id: "review", tone: "accent", href: "/tekrar",
      title: `${due} konunun tekrar günü geldi`,
      detail: "Kısa bir tekrar, unutmadan önce en çok işe yarayan şey.",
    });
  }
  for (const exam of examsForTrack(data.profile.track) as ExamType[]) {
    const [previous, last] = fullExams(data, exam).slice(-2);
    if (!previous || !last) continue;
    const delta = Math.round((totalNet(last) - totalNet(previous)) * 100) / 100;
    if (Math.abs(delta) < 2) continue;
    list.push({
      id: `trend-${exam}`, tone: delta > 0 ? "good" : "bad", href: "/analiz",
      title: delta > 0 ? `${exam} netin yükseliyor` : `Son ${exam} denemende düşüş var`,
      detail: delta > 0
        ? `Bir önceki denemeye göre ${String(delta).replace(".", ",")} net fazla.`
        : `Bir önceki denemeden ${String(-delta).replace(".", ",")} net az. Eksik konularına bak.`,
    });
  }
  if (!plan) {
    list.push({
      id: "plan", tone: "accent", href: "/program",
      title: "Çalışma programını oluştur",
      detail: "Günlük süreni söyle, kalan konuların günlere dağıtılsın.",
    });
  } else if (items.length && items.every((item) => item.done)) {
    list.push({
      id: "done", tone: "good", href: "/tekrar",
      title: "Bugünkü programı bitirdin",
      detail: "Yeni konu açmak yerine tekrar yapıp günü kapatabilirsin.",
    });
  }
  const top = priorities(data)[0];
  if (top) {
    list.push({
      id: "priority", tone: "accent", href: `/dersler/${top.subject.id}`,
      title: `Öncelik: ${top.subject.exam} ${top.subject.name}`,
      detail: `${top.reasons.join(", ")}.`,
    });
  }
  return list;
}
