import { prisma } from "@/lib/prisma";
import type { CalendarGranularity, ExamType } from "@prisma/client";

export interface CalendarEntryData {
  id: string;
  topicId: string;
  subjectName: string;
  topicName: string;
  examType: ExamType;
  date: string;
  granularity: CalendarGranularity;
  weekOfMonth: number | null;
  completed: boolean;
}

export async function getCalendarEntries(
  userId: string
): Promise<CalendarEntryData[]> {
  const entries = await prisma.calendarEntry.findMany({
    where: { userId },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });

  return entries.map((entry) => ({
    id: entry.id,
    topicId: entry.topicId,
    subjectName: entry.subjectName,
    topicName: entry.topicName,
    examType: entry.examType,
    date: entry.date.toISOString(),
    granularity: entry.granularity,
    weekOfMonth: entry.weekOfMonth,
    completed: entry.completed,
  }));
}
