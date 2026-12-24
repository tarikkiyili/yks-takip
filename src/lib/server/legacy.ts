import { addDays, toDay, weekStart, type DayKey } from "@/lib/dates";
import { spreadReviews } from "@/lib/review";
import { emptyData } from "@/lib/store/defaults";
import { isBlank } from "@/lib/sync/merge";
import { normalize } from "@/lib/store/normalize";
import type { AppData } from "@/lib/store/types";
import { getTopic, topicIdOf } from "@/lib/yks/curriculum";
import type { Query } from "./db";

/* eslint-disable @typescript-eslint/no-explicit-any -- eski tabloların satırları */
type Old = Record<string, any>;

const istanbul = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" });
export const istanbulDay = (value: Date): DayKey => istanbul.format(value);

/** Eski tablolar anları saat dilimi yazmadan, UTC olarak tutar. */
const time = (value: string) => new Date(`${value}Z`);
const dayOf = (value: string | null) => (value ? istanbulDay(time(value)) : null);

/** Eski sürümün tablolarındaki hesabı yeni biçime çevirir; yalnızca okur. */
export async function readLegacy(query: Query, clerkId: string, today = toDay(new Date())): Promise<AppData | null> {
  const [table] = await query(`select to_regclass('public."User"')::text as name`);
  if (!table?.name) return null;
  // JSON olarak okunur: veritabanı sürücüsü saat dilimsiz anları sunucunun saatine göre kaydırabiliyor.
  const rows = async (sql: string, args: unknown[] = []) =>
    (await query(`select to_jsonb(t) as row from (${sql}) t`, args)).map((item) => item.row as Old);
  const [user] = await rows(`select * from "User" where "clerkId" = $1`, [clerkId]);
  if (!user) return null;
  const own = (name: string, order = "") => rows(`select * from "${name}" where "userId" = $1 ${order}`, [user.id]);

  const topicIds = new Map<string, string>();
  for (const row of await rows(`select t.id, t.name, s.name as subject, s."examType" as exam from "Topic" t join "Subject" s on s.id = t."subjectId"`)) {
    const id = topicIdOf(row.exam, row.subject, row.name);
    if (getTopic(id)) topicIds.set(row.id, id);
  }

  const data = emptyData();
  data.profile = { ...data.profile, name: user.name ?? "", track: user.examTrack };
  data.settings = { ...data.settings, accent: user.themeColorHex, mode: user.themeMode === "DARK" ? "dark" : "light" };
  if (user.dailyStudyMinutes) data.goals.dailyMinutes = user.dailyStudyMinutes;

  for (const row of await own("UserTopicProgress")) {
    const id = topicIds.get(row.topicId);
    if (id) data.topics[id] = { done: row.completed, doneAt: dayOf(row.completedAt), mastery: row.mastery, review: null };
  }
  data.sessions = (await own("StudyLog", `order by "studyDate"`)).map((row) => ({
    id: row.id, day: dayOf(row.studyDate)!, minutes: row.durationMinutes, subjectId: null,
    notes: row.notes ?? "", createdAt: +time(row.createdAt),
  }));
  data.calendar = (await own("CalendarEntry", `order by "date", "createdAt"`)).map((row) => {
    const day = row.date.slice(0, 10);
    return {
      id: row.id, scope: row.granularity,
      // Hafta numarası, ay ızgarasındaki satırdı: ilk satır ayın 1'ini içeren haftadır.
      day: row.granularity === "WEEK" ? addDays(weekStart(day), ((row.weekOfMonth ?? 1) - 1) * 7) : day,
      topicId: topicIds.get(row.topicId) ?? null, title: row.topicName, done: row.completed,
    };
  });
  const sections = await rows(
    `select s.* from "ExamSectionResult" s join "PracticeExam" e on e.id = s."examId" where e."userId" = $1 order by s."order"`, [user.id],
  );
  data.exams = (await own("PracticeExam", `order by "examDate"`)).map((row) => ({
    id: row.id, name: row.name, exam: row.examType, day: dayOf(row.examDate)!,
    difficulty: row.difficulty, minutes: row.durationMinutes, notes: row.notes ?? "",
    sections: sections.filter((item) => item.examId === row.id).map((item) => ({ key: item.sectionKey, correct: item.correct, wrong: item.wrong })),
    weakTopics: [], createdAt: +time(row.createdAt),
  }));
  const items = await rows(
    `select i.* from "StudyPlanItem" i join "StudyPlan" p on p.id = i."planId" where p."userId" = $1 order by i."scheduledDate", i."order"`, [user.id],
  );
  data.plans = (await own("StudyPlan", `order by status, "updatedAt" desc`)).map((row, position) => ({
    id: row.id, name: row.name, strategy: row.strategy, dailyMinutes: row.dailyMinutes, weekendMinutes: row.dailyMinutes,
    restDays: [], days: row.dayCount, start: dayOf(row.startDate)!, active: position === 0 && row.status === "ACTIVE", createdAt: +time(row.createdAt),
    items: items.filter((item) => item.planId === row.id).map((item) => ({
      id: item.id, kind: "topic", topicId: topicIds.get(item.topicId) ?? null, title: item.topicName,
      day: dayOf(item.scheduledDate)!, minutes: item.estimatedMinutes, part: 1, parts: 1,
      done: item.completed, doneAt: dayOf(item.completedAt),
    })),
  }));
  // Eski sürümde hiç kullanılmamış hesap, alanını seçmek için karşılama adımını görür.
  data.profile.onboarded = user.onboardingCompleted || !isBlank(data);
  return spreadReviews(normalize(data), today);
}
