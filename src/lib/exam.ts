import type { ExamDifficulty, ExamType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface ExamSectionRecord {
  id: string;
  sectionKey: string;
  sectionName: string;
  correct: number;
  wrong: number;
  blank: number;
  net: number;
  order: number;
}

export interface PracticeExamRecord {
  id: string;
  name: string;
  examType: ExamType;
  examDate: string;
  durationMinutes: number | null;
  difficulty: ExamDifficulty;
  notes: string | null;
  totalNet: number;
  createdAt: string;
  sections: ExamSectionRecord[];
}

export async function getUserPracticeExams(
  userId: string,
): Promise<PracticeExamRecord[]> {
  const exams = await prisma.practiceExam.findMany({
    where: { userId },
    orderBy: [{ examDate: "desc" }, { createdAt: "desc" }],
    include: { sections: { orderBy: { order: "asc" } } },
  });

  return exams.map((exam) => ({
    id: exam.id,
    name: exam.name,
    examType: exam.examType,
    examDate: exam.examDate.toISOString(),
    durationMinutes: exam.durationMinutes,
    difficulty: exam.difficulty,
    notes: exam.notes,
    totalNet: exam.totalNet,
    createdAt: exam.createdAt.toISOString(),
    sections: exam.sections.map((section) => ({
      id: section.id,
      sectionKey: section.sectionKey,
      sectionName: section.sectionName,
      correct: section.correct,
      wrong: section.wrong,
      blank: section.blank,
      net: section.net,
      order: section.order,
    })),
  }));
}
