import { prisma } from "@/lib/prisma";
import { buildSchedule, type ScheduleStrategy } from "@/lib/schedule";
import { getIncompleteTopicsForSchedule } from "@/lib/schedule-data";
import { subjectWhereForTrack } from "@/lib/exam-track";

export interface DashboardProgressBucket {
  completed: number;
  total: number;
  percent: number;
}

export interface DashboardSubject {
  id: string;
  name: string;
  examType: "TYT" | "AYT";
  completedTopics: number;
  totalTopics: number;
  percent: number;
}

export interface DashboardPlanItem {
  id: string;
  topicId: string;
  subjectName: string;
  topicName: string;
  examType: "TYT" | "AYT";
  estimatedMinutes: number;
  completed: boolean;
  source: "saved" | "suggested";
}

export interface DashboardDayActivity {
  date: string;
  label: string;
  planned: number;
  completed: number;
  completedMinutes: number;
}

export interface DashboardExamSummary {
  id: string;
  name: string;
  examType: "TYT" | "AYT";
  examDate: string;
  totalNet: number;
}

export interface DashboardData {
  progress: {
    overall: DashboardProgressBucket;
    TYT: DashboardProgressBucket;
    AYT: DashboardProgressBucket;
  };
  subjects: DashboardSubject[];
  today: {
    date: string;
    planName: string | null;
    source: "saved" | "suggested" | "empty";
    items: DashboardPlanItem[];
    totalMinutes: number;
    completedItems: number;
  };
  week: {
    days: DashboardDayActivity[];
    plannedSessions: number;
    completedSessions: number;
    completedMinutes: number;
    completedTopics: number;
    compliancePercent: number;
  };
  latestExam: DashboardExamSummary | null;
  previousComparableExam: DashboardExamSummary | null;
  recentExamNets: number[];
}

const VALID_STRATEGIES = new Set<ScheduleStrategy>([
  "balanced",
  "focus-first",
  "difficulty-first",
  "short-first",
]);

function percent(completed: number, total: number) {
  return total > 0 ? Math.round((completed / total) * 100) : 0;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function dashboardDayBounds() {
  const now = new Date();
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: "year" | "month" | "day") =>
    dateParts.find((item) => item.type === type)?.value ?? "";
  const todayKey = `${part("year")}-${part("month")}-${part("day")}`;
  const today = new Date(`${todayKey}T00:00:00.000Z`);
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const weekStart = new Date(today);
  weekStart.setUTCDate(weekStart.getUTCDate() - 6);

  return { today, tomorrow, weekStart };
}

function examSummary(exam: {
  id: string;
  name: string;
  examType: "TYT" | "AYT";
  examDate: Date;
  totalNet: number;
}): DashboardExamSummary {
  return {
    id: exam.id,
    name: exam.name,
    examType: exam.examType,
    examDate: exam.examDate.toISOString(),
    totalNet: exam.totalNet,
  };
}

export async function getDashboardData(
  userId: string,
  dailyStudyMinutes: number | null,
): Promise<DashboardData> {
  const { today, tomorrow, weekStart } = dashboardDayBounds();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { examTrack: true },
  });
  const examTrack = user?.examTrack ?? "SAYISAL";
  const subjectWhere = subjectWhereForTrack(examTrack);

  const [subjects, activePlan, recentExams] = await Promise.all([
    prisma.subject.findMany({
      where: subjectWhere,
      orderBy: [{ examType: "asc" }, { order: "asc" }],
      select: {
        id: true,
        name: true,
        examType: true,
        topics: {
          select: {
            progress: {
              where: { userId, completed: true },
              select: { completedAt: true, updatedAt: true },
            },
          },
        },
      },
    }),
    prisma.studyPlan.findFirst({
      where: { userId, status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        strategy: true,
        dailyMinutes: true,
        items: {
          where: {
            scheduledDate: { gte: weekStart, lt: tomorrow },
          },
          orderBy: [{ scheduledDate: "asc" }, { order: "asc" }],
          select: {
            id: true,
            topicId: true,
            subjectName: true,
            topicName: true,
            examType: true,
            scheduledDate: true,
            estimatedMinutes: true,
            completed: true,
          },
        },
      },
    }),
    prisma.practiceExam.findMany({
      where: { userId },
      orderBy: [{ examDate: "desc" }, { createdAt: "desc" }],
      take: 8,
      select: {
        id: true,
        name: true,
        examType: true,
        examDate: true,
        totalNet: true,
      },
    }),
  ]);

  const subjectRows: DashboardSubject[] = subjects.map((subject) => {
    const completedTopics = subject.topics.filter(
      (topic) => topic.progress.length > 0,
    ).length;

    return {
      id: subject.id,
      name: subject.name,
      examType: subject.examType,
      completedTopics,
      totalTopics: subject.topics.length,
      percent: percent(completedTopics, subject.topics.length),
    };
  });

  const bucket = (examType?: "TYT" | "AYT"): DashboardProgressBucket => {
    const selected = examType
      ? subjectRows.filter((subject) => subject.examType === examType)
      : subjectRows;
    const completed = selected.reduce(
      (total, subject) => total + subject.completedTopics,
      0,
    );
    const total = selected.reduce(
      (sum, subject) => sum + subject.totalTopics,
      0,
    );
    return { completed, total, percent: percent(completed, total) };
  };

  const savedTodayItems: DashboardPlanItem[] = (activePlan?.items ?? [])
    .filter((item) => dateKey(item.scheduledDate) === dateKey(today))
    .map((item) => ({
      id: item.id,
      topicId: item.topicId,
      subjectName: item.subjectName,
      topicName: item.topicName,
      examType: item.examType,
      estimatedMinutes: item.estimatedMinutes,
      completed: item.completed,
      source: "saved",
    }));

  let todayItems = savedTodayItems;
  let todaySource: DashboardData["today"]["source"] = savedTodayItems.length
    ? "saved"
    : "empty";
  let planName = savedTodayItems.length ? (activePlan?.name ?? null) : null;

  if (todayItems.length === 0 && dailyStudyMinutes !== null) {
    const topics = await getIncompleteTopicsForSchedule(userId, {
      examTrack,
      take: 120,
    });
    const strategy =
      activePlan &&
      VALID_STRATEGIES.has(activePlan.strategy as ScheduleStrategy)
        ? (activePlan.strategy as ScheduleStrategy)
        : "balanced";
    const suggestedDay = buildSchedule(
      topics,
      strategy,
      activePlan?.dailyMinutes ?? dailyStudyMinutes,
      { dayCount: 1, startDate: today },
    )[0];

    if (suggestedDay) {
      todayItems = suggestedDay.topics.map((topic) => ({
        id: `suggested-${topic.id}`,
        topicId: topic.id,
        subjectName: topic.subjectName,
        topicName: topic.name,
        examType: topic.examType,
        estimatedMinutes: topic.estimatedMinutes,
        completed: false,
        source: "suggested",
      }));
      todaySource = "suggested";
      planName = "Bugün için akıllı öneri";
    }
  }

  const planItems = activePlan?.items ?? [];
  const weekDays: DashboardDayActivity[] = Array.from(
    { length: 7 },
    (_, index) => {
      const date = new Date(weekStart);
      date.setUTCDate(date.getUTCDate() + index);
      const key = dateKey(date);
      const items = planItems.filter(
        (item) => dateKey(item.scheduledDate) === key,
      );
      const completedItems = items.filter((item) => item.completed);

      return {
        date: key,
        label: new Intl.DateTimeFormat("tr-TR", {
          weekday: "short",
          timeZone: "UTC",
        }).format(date),
        planned: items.length,
        completed: completedItems.length,
        completedMinutes: completedItems.reduce(
          (total, item) => total + item.estimatedMinutes,
          0,
        ),
      };
    },
  );

  const plannedSessions = weekDays.reduce((sum, day) => sum + day.planned, 0);
  const completedSessions = weekDays.reduce(
    (sum, day) => sum + day.completed,
    0,
  );
  const completedMinutes = weekDays.reduce(
    (sum, day) => sum + day.completedMinutes,
    0,
  );
  const completedTopics = subjects.reduce(
    (total, subject) =>
      total +
      subject.topics.filter((topic) =>
        topic.progress.some((progress) => {
          const completedAt = progress.completedAt ?? progress.updatedAt;
          return completedAt >= weekStart && completedAt < tomorrow;
        }),
      ).length,
    0,
  );

  const latestExam = recentExams[0] ?? null;
  const previousComparableExam = latestExam
    ? (recentExams
        .slice(1)
        .find((exam) => exam.examType === latestExam.examType) ?? null)
    : null;

  return {
    progress: {
      overall: bucket(),
      TYT: bucket("TYT"),
      AYT: bucket("AYT"),
    },
    subjects: subjectRows,
    today: {
      date: today.toISOString(),
      planName,
      source: todaySource,
      items: todayItems,
      totalMinutes: todayItems.reduce(
        (total, item) => total + item.estimatedMinutes,
        0,
      ),
      completedItems: todayItems.filter((item) => item.completed).length,
    },
    week: {
      days: weekDays,
      plannedSessions,
      completedSessions,
      completedMinutes,
      completedTopics,
      compliancePercent: percent(completedSessions, plannedSessions),
    },
    latestExam: latestExam ? examSummary(latestExam) : null,
    previousComparableExam: previousComparableExam
      ? examSummary(previousComparableExam)
      : null,
    recentExamNets: [...recentExams].reverse().map((exam) => exam.totalNet),
  };
}
