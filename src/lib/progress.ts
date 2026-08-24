import { prisma } from "@/lib/prisma";
import { subjectWhereForTrack } from "@/lib/exam-track";

function percentOf(completed: number, total: number) {
  return total > 0 ? Math.round((completed / total) * 100) : 0;
}

export async function getSubjectsWithProgress(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { examTrack: true },
  });
  const subjectWhere = subjectWhereForTrack(user?.examTrack ?? "SAYISAL");

  const [subjects, completedProgress] = await Promise.all([
    prisma.subject.findMany({
      where: subjectWhere,
      orderBy: [{ examType: "asc" }, { order: "asc" }],
      include: {
        _count: {
          select: { topics: true },
        },
      },
    }),
    prisma.userTopicProgress.findMany({
      where: { userId, completed: true, topic: { subject: subjectWhere } },
      select: {
        topic: {
          select: { subjectId: true },
        },
      },
    }),
  ]);

  const completedBySubject = new Map<string, number>();
  for (const progress of completedProgress) {
    const subjectId = progress.topic.subjectId;
    completedBySubject.set(
      subjectId,
      (completedBySubject.get(subjectId) ?? 0) + 1,
    );
  }

  return subjects.map((subject) => {
    const { _count, ...subjectData } = subject;
    const totalTopics = _count.topics;
    const completedTopics = completedBySubject.get(subject.id) ?? 0;

    return {
      ...subjectData,
      totalTopics,
      completedTopics,
      percent: percentOf(completedTopics, totalTopics),
    };
  });
}

export type SubjectWithProgress = Awaited<
  ReturnType<typeof getSubjectsWithProgress>
>[number];

export async function getSubjectWithProgress(userId: string, subjectId: string) {
  const subject = await prisma.subject.findUnique({
    where: { id: subjectId },
    relationLoadStrategy: "join",
    include: {
      topics: {
        orderBy: { order: "asc" },
        include: {
          progress: { where: { userId } },
        },
      },
    },
  });
  if (!subject) return null;

  const topics = subject.topics.map((topic) => ({
    ...topic,
    progress: topic.progress[0] ?? null,
  }));
  const completedTopics = topics.filter((t) => t.progress?.completed).length;

  return {
    ...subject,
    topics,
    totalTopics: topics.length,
    completedTopics,
    percent: percentOf(completedTopics, topics.length),
  };
}

interface ProgressBucket {
  completed: number;
  total: number;
  percent: number;
}

/**
 * Lightweight aggregate-only version of summarizeProgress — uses count()
 * queries instead of fetching every topic row. Use this whenever only the
 * percentages are needed (not the full per-subject topic list).
 */
export async function getProgressSummary(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { examTrack: true },
  });
  const subjectWhere = subjectWhereForTrack(user?.examTrack ?? "SAYISAL");

  const [tytTotal, aytTotal, tytCompleted, aytCompleted] = await Promise.all([
    prisma.topic.count({
      where: { subject: { AND: [subjectWhere, { examType: "TYT" }] } },
    }),
    prisma.topic.count({
      where: { subject: { AND: [subjectWhere, { examType: "AYT" }] } },
    }),
    prisma.userTopicProgress.count({
      where: {
        userId,
        completed: true,
        topic: { subject: { AND: [subjectWhere, { examType: "TYT" }] } },
      },
    }),
    prisma.userTopicProgress.count({
      where: {
        userId,
        completed: true,
        topic: { subject: { AND: [subjectWhere, { examType: "AYT" }] } },
      },
    }),
  ]);

  const toBucket = (completed: number, total: number): ProgressBucket => ({
    completed,
    total,
    percent: percentOf(completed, total),
  });

  return {
    overall: toBucket(tytCompleted + aytCompleted, tytTotal + aytTotal),
    TYT: toBucket(tytCompleted, tytTotal),
    AYT: toBucket(aytCompleted, aytTotal),
  };
}

export function summarizeProgress(subjects: SubjectWithProgress[]) {
  const buckets: Record<"TYT" | "AYT", { completed: number; total: number }> = {
    TYT: { completed: 0, total: 0 },
    AYT: { completed: 0, total: 0 },
  };

  for (const subject of subjects) {
    buckets[subject.examType].completed += subject.completedTopics;
    buckets[subject.examType].total += subject.totalTopics;
  }

  const toBucket = (b: { completed: number; total: number }): ProgressBucket => ({
    ...b,
    percent: percentOf(b.completed, b.total),
  });

  const overall = {
    completed: buckets.TYT.completed + buckets.AYT.completed,
    total: buckets.TYT.total + buckets.AYT.total,
  };

  return {
    overall: toBucket(overall),
    TYT: toBucket(buckets.TYT),
    AYT: toBucket(buckets.AYT),
  };
}
