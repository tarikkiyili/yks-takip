import { prisma } from "@/lib/prisma";
import { subjectWhereForTrack } from "@/lib/exam-track";

export interface AnalyticsTopicProgress {
  completed: boolean;
  completedAt: string | null;
  updatedAt: string;
}

export interface AnalyticsSubject {
  id: string;
  name: string;
  examType: "TYT" | "AYT";
  category: string | null;
  totalTopics: number;
  completedTopics: number;
  progressPercent: number;
  completedEvents: AnalyticsTopicProgress[];
}

export interface AnalyticsExamSection {
  sectionKey: string;
  sectionName: string;
  net: number;
}

export interface AnalyticsExam {
  id: string;
  name: string;
  examType: "TYT" | "AYT";
  examDate: string;
  totalNet: number;
  sections: AnalyticsExamSection[];
}

export interface AnalyticsStudyLog {
  id: string;
  studyDate: string;
  durationMinutes: number;
  notes: string | null;
}

export interface AnalyticsPlanItem {
  id: string;
  subjectName: string;
  topicName: string;
  examType: "TYT" | "AYT";
  scheduledDate: string;
  estimatedMinutes: number;
  completed: boolean;
  completedAt: string | null;
}

export interface AnalyticsStudyPlan {
  id: string;
  name: string;
  status: "ACTIVE" | "ARCHIVED";
  startDate: string;
  dayCount: number;
  dailyMinutes: number;
  createdAt: string;
  items: AnalyticsPlanItem[];
}

export interface AnalyticsData {
  generatedAt: string;
  subjects: AnalyticsSubject[];
  exams: AnalyticsExam[];
  plans: AnalyticsStudyPlan[];
  studyLogs: AnalyticsStudyLog[];
}

function percent(completed: number, total: number) {
  return total > 0 ? Math.round((completed / total) * 100) : 0;
}

/**
 * Analiz ekranının ihtiyaç duyduğu ham, serileştirilebilir veriyi tek seferde
 * hazırlar. Dönem filtresi istemci tarafında uygulanır; böylece 7/30 gün ve
 * tüm zamanlar arasında geçiş yapılırken yeni bir sunucu isteği gerekmez.
 */
export async function getAnalyticsData(userId: string): Promise<AnalyticsData> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { examTrack: true },
  });
  const subjectWhere = subjectWhereForTrack(user?.examTrack ?? "SAYISAL");

  const [subjects, exams, plans, studyLogs] = await Promise.all([
    prisma.subject.findMany({
      where: subjectWhere,
      orderBy: [{ examType: "asc" }, { order: "asc" }],
      include: {
        topics: {
          select: {
            progress: {
              where: { userId },
              select: {
                completed: true,
                completedAt: true,
                updatedAt: true,
              },
            },
          },
        },
      },
    }),
    prisma.practiceExam.findMany({
      where: { userId },
      orderBy: [{ examDate: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        examType: true,
        examDate: true,
        totalNet: true,
        sections: {
          orderBy: { order: "asc" },
          select: {
            sectionKey: true,
            sectionName: true,
            net: true,
          },
        },
      },
    }),
    prisma.studyPlan.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        status: true,
        startDate: true,
        dayCount: true,
        dailyMinutes: true,
        createdAt: true,
        items: {
          orderBy: [{ scheduledDate: "asc" }, { order: "asc" }],
          select: {
            id: true,
            subjectName: true,
            topicName: true,
            examType: true,
            scheduledDate: true,
            estimatedMinutes: true,
            completed: true,
            completedAt: true,
          },
        },
      },
    }),
    prisma.studyLog.findMany({
      where: { userId },
      orderBy: [{ studyDate: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        studyDate: true,
        durationMinutes: true,
        notes: true,
      },
    }),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    subjects: subjects.map((subject) => {
      const completedEvents = subject.topics.flatMap((topic) =>
        topic.progress.filter((item) => item.completed),
      );

      return {
        id: subject.id,
        name: subject.name,
        examType: subject.examType,
        category: subject.category,
        totalTopics: subject.topics.length,
        completedTopics: completedEvents.length,
        progressPercent: percent(completedEvents.length, subject.topics.length),
        completedEvents: completedEvents.map((item) => ({
          completed: item.completed,
          completedAt: item.completedAt?.toISOString() ?? null,
          updatedAt: item.updatedAt.toISOString(),
        })),
      };
    }),
    exams: exams.map((exam) => ({
      id: exam.id,
      name: exam.name,
      examType: exam.examType,
      examDate: exam.examDate.toISOString(),
      totalNet: exam.totalNet,
      sections: exam.sections.map((section) => ({
        sectionKey: section.sectionKey,
        sectionName: section.sectionName,
        net: section.net,
      })),
    })),
    plans: plans.map((plan) => ({
      id: plan.id,
      name: plan.name,
      status: plan.status,
      startDate: plan.startDate.toISOString(),
      dayCount: plan.dayCount,
      dailyMinutes: plan.dailyMinutes,
      createdAt: plan.createdAt.toISOString(),
      items: plan.items.map((item) => ({
        id: item.id,
        subjectName: item.subjectName,
        topicName: item.topicName,
        examType: item.examType,
        scheduledDate: item.scheduledDate.toISOString(),
        estimatedMinutes: item.estimatedMinutes,
        completed: item.completed,
        completedAt: item.completedAt?.toISOString() ?? null,
      })),
    })),
    studyLogs: studyLogs.map((log) => ({
      id: log.id,
      studyDate: log.studyDate.toISOString(),
      durationMinutes: log.durationMinutes,
      notes: log.notes,
    })),
  };
}
