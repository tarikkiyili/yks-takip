/**
 * Eski sürümün Neon veritabanındaki verisini, uygulamaya yüklenebilen yedek
 * dosyalarına çevirir. Veritabanında hiçbir şeyi değiştirmez.
 *
 *   npx tsx --env-file=.env.local scripts/neon-yedek-al.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { Client } from "pg";
import { spreadReviews } from "../src/lib/review";
import { toDay } from "../src/lib/dates";
import { emptyData } from "../src/lib/store/defaults";
import { normalize } from "../src/lib/store/normalize";
import { getSection } from "../src/lib/yks/sections";
import { getTopic, subjectIdOf, topicIdOf } from "../src/lib/yks/curriculum";

type Row = Record<string, never>;
/** Eski sürüm günleri UTC gece yarısı veya öğlen olarak tutuyordu. */
const istanbul = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" });
const dayOf = (value: Date | null) => (value ? istanbul.format(value) : null);

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query("SET default_transaction_read_only = on");
  const rows = async (sql: string, args: unknown[] = []) =>
    (await client.query(sql, args)).rows as Row[];

  const topicIds = new Map<string, string>();
  const missing = new Set<string>();
  for (const row of await rows(
    `select t.id, t.name, s.name as subject, s."examType" as exam from "Topic" t join "Subject" s on s.id = t."subjectId"`,
  )) {
    const id = topicIdOf(row.exam, row.subject, row.name);
    if (getTopic(id)) topicIds.set(row.id, id);
    else missing.add(`${row.exam} ${row.subject}: ${row.name}`);
  }
  if (missing.size) console.warn("Eşleşmeyen konular:", [...missing]);

  mkdirSync("yedekler", { recursive: true });
  let index = 0;
  for (const user of await rows(`select * from "User" order by "createdAt"`)) {
    index += 1;
    const data = emptyData();
    data.profile = {
      ...data.profile, name: user.name ?? "", track: user.examTrack,
      onboarded: true,
    };
    data.settings = {
      ...data.settings, accent: user.themeColorHex, mode: user.themeMode === "DARK" ? "dark" : "light",
    };
    if (user.dailyStudyMinutes) data.goals.dailyMinutes = user.dailyStudyMinutes;

    for (const row of await rows(`select * from "UserTopicProgress" where "userId" = $1`, [user.id])) {
      const id = topicIds.get(row.topicId);
      if (!id) continue;
      data.topics[id] = {
        done: row.completed, doneAt: dayOf(row.completedAt), mastery: row.mastery, review: null,
      };
    }
    for (const row of await rows(`select * from "StudyLog" where "userId" = $1`, [user.id])) {
      data.sessions.push({
        id: row.id, day: dayOf(row.studyDate)!, minutes: row.durationMinutes, subjectId: null,
        notes: row.notes ?? "", createdAt: +new Date(row.createdAt),
      });
    }
    for (const row of await rows(`select * from "CalendarEntry" where "userId" = $1`, [user.id])) {
      const day = (row.date as Date).toISOString().slice(0, 10);
      const { addDays, weekStart } = await import("../src/lib/dates");
      data.calendar.push({
        id: row.id, scope: row.granularity,
        day: row.granularity === "WEEK"
          ? addDays(weekStart(day), ((row.weekOfMonth ?? 1) - 1) * 7) : day,
        topicId: topicIds.get(row.topicId) ?? null, title: row.topicName, done: row.completed,
      });
    }
    for (const row of await rows(`select * from "PracticeExam" where "userId" = $1`, [user.id])) {
      const sections = await rows(`select * from "ExamSectionResult" where "examId" = $1`, [row.id]);
      data.exams.push({
        id: row.id, name: row.name, exam: row.examType, day: dayOf(row.examDate)!,
        difficulty: row.difficulty, minutes: row.durationMinutes, notes: row.notes ?? "",
        sections: sections.filter((item) => getSection(item.sectionKey))
          .map((item) => ({ key: item.sectionKey, correct: item.correct, wrong: item.wrong })),
        weakTopics: [], createdAt: +new Date(row.createdAt),
      });
    }
    const plans = await rows(
      `select * from "StudyPlan" where "userId" = $1 order by "updatedAt" desc`, [user.id],
    );
    for (const [position, row] of plans.entries()) {
      const items = await rows(
        `select * from "StudyPlanItem" where "planId" = $1 order by "scheduledDate", "order"`, [row.id],
      );
      data.plans.push({
        id: row.id, name: row.name, strategy: row.strategy, dailyMinutes: row.dailyMinutes, weekendMinutes: row.dailyMinutes, restDays: [],
        days: row.dayCount, start: dayOf(row.startDate)!, active: position === 0,
        createdAt: +new Date(row.createdAt),
        items: items.map((item) => ({
          id: item.id, kind: "topic", topicId: topicIds.get(item.topicId) ?? null,
          title: item.topicName, day: dayOf(item.scheduledDate)!, minutes: item.estimatedMinutes,
          part: 1, parts: 1, done: item.completed, doneAt: dayOf(item.completedAt),
        })),
      });
    }

    const clean = spreadReviews(normalize(data), toDay(new Date()));
    const file = `yedekler/neon-hesap-${index}.json`;
    writeFileSync(file, JSON.stringify({ app: "yks-takip", data: clean, images: {} }, null, 1));
    const done = Object.values(clean.topics).filter((item) => item.done).length;
    console.log(
      `${file} (${subjectIdOf("alan", clean.profile.track)}): ${done} konu, ${clean.sessions.length} çalışma, ` +
        `${clean.calendar.length} takvim, ${clean.exams.length} deneme, ${clean.plans.length} program`,
    );
  }
  await client.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
