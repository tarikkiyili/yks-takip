"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";
import type { ScheduleStrategy } from "@/lib/schedule";

const VALID_STRATEGIES = new Set<ScheduleStrategy>([
  "balanced",
  "focus-first",
  "difficulty-first",
  "short-first",
]);

function uniqueIds(ids: string[], limit = 100) {
  return [...new Set(ids.filter(Boolean))].slice(0, limit);
}

function safeDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Geçersiz tarih");
  date.setHours(0, 0, 0, 0);
  return date;
}

async function currentUser() {
  const user = await getOrCreateCurrentUser();
  if (!user) throw new Error("Unauthorized");
  return user;
}

function supportsPlanContentFields() {
  const runtimeModel = (
    prisma as unknown as {
      _runtimeDataModel?: {
        models?: Record<string, { fields?: Array<{ name: string }> }>;
      };
    }
  )._runtimeDataModel;
  const preferenceFields =
    runtimeModel?.models?.StudyPreference?.fields?.map((field) => field.name) ??
    [];
  const planFields =
    runtimeModel?.models?.StudyPlan?.fields?.map((field) => field.name) ?? [];

  return (
    preferenceFields.includes("includeStudyTopics") &&
    preferenceFields.includes("includePracticeExams") &&
    planFields.includes("includeStudyTopics") &&
    planFields.includes("includePracticeExams")
  );
}

export async function setDailyStudyMinutes(minutes: number) {
  const user = await currentUser();
  const clamped = Math.min(720, Math.max(30, Math.round(minutes)));

  await prisma.user.update({
    where: { id: user.id },
    data: { dailyStudyMinutes: clamped },
  });

  revalidatePath("/");
  revalidatePath("/program");
  return { ok: true };
}

export interface StudyPreferenceInput {
  strategy: ScheduleStrategy;
  defaultPlanDays: number;
  includeStudyTopics?: boolean;
  includePracticeExams?: boolean;
  focusSubjectIds: string[];
  excludedSubjectIds: string[];
}

export async function saveStudyPreference(input: StudyPreferenceInput) {
  const user = await currentUser();
  const strategy = VALID_STRATEGIES.has(input.strategy)
    ? input.strategy
    : "balanced";
  const defaultPlanDays = Math.min(
    90,
    Math.max(1, Math.round(input.defaultPlanDays)),
  );
  const focusSubjectIds = uniqueIds(input.focusSubjectIds);
  const excludedSubjectIds = uniqueIds(input.excludedSubjectIds).filter(
    (subjectId) => !focusSubjectIds.includes(subjectId),
  );
  const includeStudyTopics = input.includeStudyTopics ?? true;
  const includePracticeExams = input.includePracticeExams ?? false;
  const contentFields = supportsPlanContentFields()
    ? { includeStudyTopics, includePracticeExams }
    : {};

  await prisma.studyPreference.upsert({
    where: { userId: user.id },
    update: {
      strategy,
      defaultPlanDays,
      ...contentFields,
      focusSubjectIds,
      excludedSubjectIds,
    },
    create: {
      userId: user.id,
      strategy,
      defaultPlanDays,
      ...contentFields,
      focusSubjectIds,
      excludedSubjectIds,
    },
  });

  revalidatePath("/program");
  return { ok: true };
}

export interface StudyPlanItemInput {
  topicId: string;
  scheduledDate: string;
  estimatedMinutes: number;
  order: number;
}

export interface SaveStudyPlanInput extends StudyPreferenceInput {
  id?: string;
  name: string;
  dailyMinutes: number;
  startDate: string;
  items: StudyPlanItemInput[];
}

export async function saveStudyPlan(input: SaveStudyPlanInput) {
  const user = await currentUser();
  const name = input.name.trim().slice(0, 80) || "Yeni çalışma programı";
  const strategy = VALID_STRATEGIES.has(input.strategy)
    ? input.strategy
    : "balanced";
  const dailyMinutes = Math.min(
    720,
    Math.max(30, Math.round(input.dailyMinutes)),
  );
  const dayCount = Math.min(90, Math.max(1, Math.round(input.defaultPlanDays)));
  const startDate = safeDate(input.startDate);
  const focusSubjectIds = uniqueIds(input.focusSubjectIds);
  const excludedSubjectIds = uniqueIds(input.excludedSubjectIds).filter(
    (subjectId) => !focusSubjectIds.includes(subjectId),
  );
  const includeStudyTopics = input.includeStudyTopics ?? true;
  const includePracticeExams = input.includePracticeExams ?? false;
  const contentFields = supportsPlanContentFields()
    ? { includeStudyTopics, includePracticeExams }
    : {};
  const requestedItems = includeStudyTopics ? input.items.slice(0, 600) : [];
  const topicIds = uniqueIds(
    requestedItems.map((item) => item.topicId),
    600,
  );

  if (topicIds.length === 0 && !includePracticeExams) {
    return { ok: false, message: "Kaydedilecek çalışma oturumu bulunamadı." };
  }

  const topics = await prisma.topic.findMany({
    where: {
      id: { in: topicIds },
      progress: { none: { userId: user.id, completed: true } },
    },
    include: { subject: true },
  });
  const allowedTopics = new Map(topics.map((topic) => [topic.id, topic]));

  const items = requestedItems.flatMap((item) => {
    const topic = allowedTopics.get(item.topicId);
    if (!topic || excludedSubjectIds.includes(topic.subjectId)) return [];

    return [
      {
        topicId: topic.id,
        subjectName: topic.subject.name,
        topicName: topic.name,
        examType: topic.subject.examType,
        scheduledDate: safeDate(item.scheduledDate),
        estimatedMinutes: Math.min(
          240,
          Math.max(10, Math.round(item.estimatedMinutes)),
        ),
        order: Math.max(0, Math.round(item.order)),
      },
    ];
  });

  if (items.length === 0 && !includePracticeExams) {
    return {
      ok: false,
      message: "Seçtiğin konular artık tamamlanmış veya kullanılamıyor.",
    };
  }

  let planId = input.id;

  await prisma.$transaction(async (transaction) => {
    if (input.id) {
      const existing = await transaction.studyPlan.findFirst({
        where: { id: input.id, userId: user.id },
        select: { id: true },
      });
      if (!existing) throw new Error("Program bulunamadı");

      await transaction.studyPlanItem.deleteMany({
        where: { planId: existing.id },
      });
      await transaction.studyPlan.update({
        where: { id: existing.id },
        data: {
          name,
          strategy,
          dailyMinutes,
          dayCount,
          startDate,
          status: "ACTIVE",
          ...contentFields,
          focusSubjectIds,
          excludedSubjectIds,
          items: { create: items },
        },
      });
      planId = existing.id;
      return;
    }

    const created = await transaction.studyPlan.create({
      data: {
        userId: user.id,
        name,
        strategy,
        dailyMinutes,
        dayCount,
        startDate,
        ...contentFields,
        focusSubjectIds,
        excludedSubjectIds,
        items: { create: items },
      },
      select: { id: true },
    });
    planId = created.id;
  });

  await Promise.all([
    prisma.user.update({
      where: { id: user.id },
      data: { dailyStudyMinutes: dailyMinutes },
    }),
    prisma.studyPreference.upsert({
      where: { userId: user.id },
      update: {
        strategy,
        defaultPlanDays: dayCount,
        ...contentFields,
        focusSubjectIds,
        excludedSubjectIds,
      },
      create: {
        userId: user.id,
        strategy,
        defaultPlanDays: dayCount,
        ...contentFields,
        focusSubjectIds,
        excludedSubjectIds,
      },
    }),
  ]);

  revalidatePath("/");
  revalidatePath("/program");
  return { ok: true, planId };
}

export async function updateStudyPlanItem(
  itemId: string,
  data: {
    completed?: boolean;
    estimatedMinutes?: number;
    scheduledDate?: string;
  },
) {
  const user = await currentUser();
  const item = await prisma.studyPlanItem.findFirst({
    where: { id: itemId, plan: { userId: user.id } },
    select: { id: true, topicId: true },
  });
  if (!item) throw new Error("Program öğesi bulunamadı");

  const completedAt = data.completed ? new Date() : null;

  await prisma.$transaction([
    prisma.studyPlanItem.update({
      where: { id: item.id },
      data: {
        ...(data.completed !== undefined && {
          completed: data.completed,
          completedAt,
        }),
        ...(data.estimatedMinutes !== undefined && {
          estimatedMinutes: Math.min(
            240,
            Math.max(10, Math.round(data.estimatedMinutes)),
          ),
        }),
        ...(data.scheduledDate && {
          scheduledDate: safeDate(data.scheduledDate),
        }),
      },
    }),
    ...(data.completed !== undefined
      ? [
          prisma.userTopicProgress.upsert({
            where: { userId_topicId: { userId: user.id, topicId: item.topicId } },
            update: {
              completed: data.completed,
              completedAt,
            },
            create: {
              userId: user.id,
              topicId: item.topicId,
              completed: data.completed,
              completedAt,
            },
          }),
        ]
      : []),
  ]);

  revalidatePath("/");
  revalidatePath("/dersler");
  revalidatePath("/analiz");
  revalidatePath("/program");
  return { ok: true };
}

export async function deleteStudyPlan(planId: string) {
  const user = await currentUser();
  await prisma.studyPlan.deleteMany({ where: { id: planId, userId: user.id } });
  revalidatePath("/program");
  return { ok: true };
}
