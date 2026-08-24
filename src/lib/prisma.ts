import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

type PrismaClientWithRuntimeModel = PrismaClient & {
  _runtimeDataModel?: {
    models?: Record<string, { fields?: Array<{ name: string }> }>;
  };
};

function modelHasFields(
  client: PrismaClient,
  modelName: string,
  fields: string[],
) {
  const runtimeModel = (client as PrismaClientWithRuntimeModel)
    ._runtimeDataModel;
  const modelFields = runtimeModel?.models?.[modelName]?.fields;

  return fields.every((field) =>
    modelFields?.some((modelField) => modelField.name === field),
  );
}

function hasCurrentPrismaModels(
  client: PrismaClient | undefined,
): client is PrismaClient {
  if (!client) return false;

  return (
    "studyPreference" in client &&
    "studyPlan" in client &&
    "studyPlanItem" in client &&
    "practiceExam" in client &&
    "examSectionResult" in client &&
    "studyLog" in client &&
    modelHasFields(client, "User", [
      "examTrack",
      "themeColor",
      "sidebarTheme",
      "themeColorHex",
      "themeMode",
      "onboardingCompleted",
    ]) &&
    modelHasFields(client, "PracticeExam", [
      "difficulty",
    ]) &&
    modelHasFields(client, "StudyPreference", [
      "includeStudyTopics",
      "includePracticeExams",
    ]) &&
    modelHasFields(client, "StudyPlan", [
      "includeStudyTopics",
      "includePracticeExams",
    ])
  );
}

export const prisma = hasCurrentPrismaModels(globalForPrisma.prisma)
  ? globalForPrisma.prisma
  : new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
    });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
