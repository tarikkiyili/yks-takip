"use server";

import type { ExamDifficulty, ExamType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";
import { examDurationMinutes } from "@/lib/exam-duration";

const SECTION_META: Record<
  string,
  { name: string; maxQuestions: number; examType: ExamType }
> = {
  turkce: { name: "Türkçe", maxQuestions: 40, examType: "TYT" },
  sosyal: { name: "Sosyal Bilimler", maxQuestions: 20, examType: "TYT" },
  tyt_matematik: { name: "Matematik", maxQuestions: 40, examType: "TYT" },
  fen: { name: "Fen Bilimleri", maxQuestions: 20, examType: "TYT" },
  ayt_matematik: { name: "AYT Matematik", maxQuestions: 40, examType: "AYT" },
  fizik: { name: "Fizik", maxQuestions: 14, examType: "AYT" },
  kimya: { name: "Kimya", maxQuestions: 13, examType: "AYT" },
  biyoloji: { name: "Biyoloji", maxQuestions: 13, examType: "AYT" },
  edebiyat: {
    name: "Türk Dili ve Edebiyatı",
    maxQuestions: 24,
    examType: "AYT",
  },
  tarih: { name: "Tarih-1", maxQuestions: 10, examType: "AYT" },
  cografya: { name: "Coğrafya-1", maxQuestions: 6, examType: "AYT" },
};

export interface ExamSectionInput {
  sectionKey: string;
  sectionName: string;
  correct: number;
  wrong: number;
  blank: number;
  order: number;
}

export interface SavePracticeExamInput {
  id?: string;
  name: string;
  examType: ExamType;
  examDate: string;
  durationMinutes?: number | null;
  difficulty?: ExamDifficulty | string | null;
  notes?: string | null;
  sections: ExamSectionInput[];
}

function calculateNet(correct: number, wrong: number) {
  return Math.round((correct - wrong / 4) * 100) / 100;
}

function safeInteger(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

function parseExamDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime()))
    throw new Error("Geçerli bir deneme tarihi seç.");
  date.setHours(12, 0, 0, 0);
  return date;
}

export async function savePracticeExam(input: SavePracticeExamInput) {
  const user = await getOrCreateCurrentUser();
  if (!user) throw new Error("Unauthorized");

  const name = input.name.trim().slice(0, 100);
  if (!name) return { ok: false, message: "Deneme adı zorunludur." };
  const examType: ExamType = input.examType === "AYT" ? "AYT" : "TYT";
  const examDate = parseExamDate(input.examDate);
  const durationMinutes =
    input.durationMinutes == null || input.durationMinutes === 0
      ? examDurationMinutes(examType)
      : Math.min(600, Math.max(1, safeInteger(input.durationMinutes)));
  const difficulty: ExamDifficulty =
    input.difficulty === "EASY" || input.difficulty === "HARD"
      ? input.difficulty
      : "MEDIUM";
  const notes = input.notes?.trim().slice(0, 1000) || null;
  const seenSectionKeys = new Set<string>();

  const sections = input.sections
    .filter((section) => {
      const meta = SECTION_META[section.sectionKey]!;
      if (
        !meta ||
        meta.examType !== examType ||
        seenSectionKeys.has(section.sectionKey)
      ) {
        return false;
      }
      seenSectionKeys.add(section.sectionKey);
      return true;
    })
    .map((section) => {
      const meta = SECTION_META[section.sectionKey]!;
      const correct = safeInteger(section.correct);
      const wrong = safeInteger(section.wrong);
      const blank = safeInteger(section.blank);
      if (correct + wrong + blank > meta.maxQuestions) {
        throw new Error(
          `${meta.name} için toplam soru sayısı ${meta.maxQuestions} değerini aşamaz.`,
        );
      }

      return {
        sectionKey: section.sectionKey,
        sectionName: meta.name,
        correct,
        wrong,
        blank,
        net: calculateNet(correct, wrong),
        order: safeInteger(section.order),
      };
    })
    .filter((section) => section.correct + section.wrong + section.blank > 0);

  if (sections.length === 0) {
    return { ok: false, message: "En az bir ders için sonuç girmelisin." };
  }

  const totalNet =
    Math.round(
      sections.reduce((total, section) => total + section.net, 0) * 100,
    ) / 100;

  let examId = input.id;
  await prisma.$transaction(async (transaction) => {
    if (input.id) {
      const existing = await transaction.practiceExam.findFirst({
        where: { id: input.id, userId: user.id },
        select: { id: true },
      });
      if (!existing) throw new Error("Deneme kaydı bulunamadı.");

      await transaction.examSectionResult.deleteMany({
        where: { examId: existing.id },
      });
      await transaction.practiceExam.update({
        where: { id: existing.id },
        data: {
          name,
          examType,
          examDate,
          durationMinutes,
          difficulty,
          notes,
          totalNet,
          sections: { create: sections },
        },
      });
      examId = existing.id;
      return;
    }

    const created = await transaction.practiceExam.create({
      data: {
        userId: user.id,
        name,
        examType,
        examDate,
        durationMinutes,
        difficulty,
        notes,
        totalNet,
        sections: { create: sections },
      },
      select: { id: true },
    });
    examId = created.id;
  });

  revalidatePath("/");
  revalidatePath("/denemeler");
  revalidatePath("/analiz");
  return { ok: true, examId };
}

export async function deletePracticeExam(examId: string) {
  const user = await getOrCreateCurrentUser();
  if (!user) throw new Error("Unauthorized");

  await prisma.practiceExam.deleteMany({
    where: { id: examId, userId: user.id },
  });
  revalidatePath("/denemeler");
  revalidatePath("/analiz");
  return { ok: true };
}
