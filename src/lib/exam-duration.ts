import type { ExamType } from "@prisma/client";

export const EXAM_DURATIONS: Record<ExamType, number> = {
  TYT: 165,
  AYT: 180,
};

export function examDurationMinutes(examType: ExamType) {
  return EXAM_DURATIONS[examType];
}
