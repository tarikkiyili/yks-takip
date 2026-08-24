import { prisma } from "@/lib/prisma";
import type { ScheduleTopic } from "@/lib/schedule";
import { subjectWhereForTrack } from "@/lib/exam-track";
import type { ExamTrack } from "@prisma/client";

export interface ScheduleSubject {
  id: string;
  name: string;
  examType: ScheduleTopic["examType"];
  remainingTopics: number;
}

export interface StoredStudyPreference {
  strategy: string;
  defaultPlanDays: number;
  includeStudyTopics: boolean;
  includePracticeExams: boolean;
  focusSubjectIds: string[];
  excludedSubjectIds: string[];
}

export interface SavedStudyPlanItem {
  id: string;
  topicId: string;
  subjectName: string;
  topicName: string;
  examType: ScheduleTopic["examType"];
  scheduledDate: string;
  estimatedMinutes: number;
  order: number;
  completed: boolean;
}

export interface SavedStudyPlan {
  id: string;
  name: string;
  strategy: string;
  dailyMinutes: number;
  dayCount: number;
  startDate: string;
  createdAt: string;
  includeStudyTopics: boolean;
  includePracticeExams: boolean;
  focusSubjectIds: string[];
  excludedSubjectIds: string[];
  items: SavedStudyPlanItem[];
}

export async function getIncompleteTopicsForSchedule(
  userId: string,
  options: { examTrack?: ExamTrack; take?: number } = {},
): Promise<ScheduleTopic[]> {
  const examTrack =
    options.examTrack ??
    (
      await prisma.user.findUnique({
        where: { id: userId },
        select: { examTrack: true },
      })
    )?.examTrack ??
    "SAYISAL";
  const subjectWhere = subjectWhereForTrack(examTrack);

  const topics = await prisma.topic.findMany({
    where: {
      progress: { none: { userId, completed: true } },
      subject: subjectWhere,
    },
    orderBy: [{ subject: { examType: "asc" } }, { subject: { order: "asc" } }, { order: "asc" }],
    take: options.take,
    relationLoadStrategy: "join",
    include: { subject: true },
  });

  return topics.map((topic) => ({
    id: topic.id,
    name: topic.name,
    zorluk: topic.zorluk,
    uzunluk: topic.uzunluk,
    order: topic.order,
    subjectId: topic.subjectId,
    subjectName: topic.subject.name,
    examType: topic.subject.examType,
    subjectOrder: topic.subject.order,
  }));
}

export async function getScheduleBuilderData(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { examTrack: true },
  });
  const examTrack = user?.examTrack ?? "SAYISAL";
  const subjectWhere = subjectWhereForTrack(examTrack);

  const [topics, subjects, preference, savedPlans] = await Promise.all([
    getIncompleteTopicsForSchedule(userId, { examTrack }),
    prisma.subject.findMany({
      where: subjectWhere,
      orderBy: [{ examType: "asc" }, { order: "asc" }],
      include: {
        topics: {
          select: {
            progress: {
              where: { userId, completed: true },
              select: { id: true },
            },
          },
        },
      },
    }),
    prisma.studyPreference.findUnique({
      where: { userId },
      select: {
        strategy: true,
        defaultPlanDays: true,
        focusSubjectIds: true,
        excludedSubjectIds: true,
      },
    }),
    prisma.studyPlan.findMany({
      where: { userId, status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
      include: {
        items: {
          orderBy: [{ scheduledDate: "asc" }, { order: "asc" }],
        },
      },
    }),
  ]);

  const scheduleSubjects: ScheduleSubject[] = subjects
    .map((subject) => ({
      id: subject.id,
      name: subject.name,
      examType: subject.examType,
      remainingTopics: subject.topics.filter(
        (topic) => topic.progress.length === 0,
      ).length,
    }))
    .filter((subject) => subject.remainingTopics > 0);

  const mappedPreference: StoredStudyPreference | null = preference
    ? {
        ...preference,
        includeStudyTopics:
          "includeStudyTopics" in preference
            ? Boolean(preference.includeStudyTopics)
            : true,
        includePracticeExams:
          "includePracticeExams" in preference
            ? Boolean(preference.includePracticeExams)
            : false,
      }
    : null;

  const mappedPlans: SavedStudyPlan[] = savedPlans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    strategy: plan.strategy,
    dailyMinutes: plan.dailyMinutes,
    dayCount: plan.dayCount,
    startDate: plan.startDate.toISOString(),
    createdAt: plan.createdAt.toISOString(),
    includeStudyTopics:
      "includeStudyTopics" in plan ? Boolean(plan.includeStudyTopics) : true,
    includePracticeExams:
      "includePracticeExams" in plan ? Boolean(plan.includePracticeExams) : false,
    focusSubjectIds: plan.focusSubjectIds,
    excludedSubjectIds: plan.excludedSubjectIds,
    items: plan.items.map((item) => ({
      id: item.id,
      topicId: item.topicId,
      subjectName: item.subjectName,
      topicName: item.topicName,
      examType: item.examType,
      scheduledDate: item.scheduledDate.toISOString(),
      estimatedMinutes: item.estimatedMinutes,
      order: item.order,
      completed: item.completed,
    })),
  }));

  return {
    topics,
    subjects: scheduleSubjects,
    preference: mappedPreference,
    savedPlans: mappedPlans,
  };
}
