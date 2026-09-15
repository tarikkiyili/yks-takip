import type { ExamTrack, ExamType, Prisma } from "@prisma/client";

const sayisalAyt = ["Matematik", "Geometri", "Fizik", "Kimya", "Biyoloji"];
const esitAgirlikAyt = [
  "Matematik",
  "Geometri",
  "Türk Dili ve Edebiyatı",
  "Tarih-1",
  "Coğrafya-1",
];
const sozelAyt = [
  "Türk Dili ve Edebiyatı",
  "Tarih-1",
  "Coğrafya-1",
  "Tarih-2",
  "Coğrafya-2",
];

export function aytSubjectsForTrack(track: ExamTrack) {
  if (track === "ESIT_AGIRLIK") return esitAgirlikAyt;
  if (track === "SOZEL") return sozelAyt;
  if (track === "DIL") return [];
  return sayisalAyt;
}

export function subjectWhereForTrack(
  track: ExamTrack,
): Prisma.SubjectWhereInput {
  const aytSubjects = aytSubjectsForTrack(track);

  return {
    OR: [
      { examType: "TYT" },
      ...(aytSubjects.length
        ? [{ examType: "AYT" as ExamType, name: { in: aytSubjects } }]
        : []),
    ],
  };
}

export function normalizeExamTrack(value: string | null | undefined): ExamTrack {
  if (
    value === "SAYISAL" ||
    value === "ESIT_AGIRLIK" ||
    value === "SOZEL" ||
    value === "DIL"
  ) {
    return value;
  }

  return "SAYISAL";
}
