"use server";

import { revalidatePath } from "next/cache";
import type { CalendarGranularity } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";

async function currentUser() {
  const user = await getOrCreateCurrentUser();
  if (!user) throw new Error("Unauthorized");
  return user;
}

/**
 * Bir "YYYY-MM-DD" (veya bu şekilde başlayan bir ISO metni) alır ve o takvim
 * gününü, çalıştığı sunucunun saat dilimine bakılmaksızın hep aynı UTC ani
 * (gece yarısı UTC) olarak üretir. Yerel saat diliminden `setHours(0,0,0,0)`
 * ile sıfırlamak, sunucunun saat dilimine göre günü kaydırabilir.
 */
function safeDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) throw new Error("Geçersiz tarih");
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (Number.isNaN(date.getTime())) throw new Error("Geçersiz tarih");
  return date;
}

export async function addCalendarEntry(
  topicId: string,
  date: string,
  granularity: CalendarGranularity,
  weekOfMonth?: number
) {
  const user = await currentUser();

  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    include: { subject: true },
  });
  if (!topic) throw new Error("Konu bulunamadı");

  const entryDate = safeDate(date);
  if (granularity !== "DAY") entryDate.setUTCDate(1);

  const safeWeekOfMonth =
    granularity === "WEEK" && weekOfMonth
      ? Math.min(5, Math.max(1, Math.round(weekOfMonth)))
      : null;

  const created = await prisma.calendarEntry.create({
    data: {
      userId: user.id,
      topicId: topic.id,
      subjectName: topic.subject.name,
      topicName: topic.name,
      examType: topic.subject.examType,
      date: entryDate,
      granularity,
      weekOfMonth: safeWeekOfMonth,
    },
  });

  revalidatePath("/takvim");
  return {
    ok: true,
    entry: {
      id: created.id,
      topicId: created.topicId,
      subjectName: created.subjectName,
      topicName: created.topicName,
      examType: created.examType,
      date: created.date.toISOString(),
      granularity: created.granularity,
      weekOfMonth: created.weekOfMonth,
      completed: created.completed,
    },
  };
}

export async function removeCalendarEntry(id: string) {
  const user = await currentUser();
  await prisma.calendarEntry.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/takvim");
  return { ok: true };
}

export async function toggleCalendarEntryCompleted(
  id: string,
  completed: boolean
) {
  const user = await currentUser();
  const entry = await prisma.calendarEntry.findFirst({
    where: { id, userId: user.id },
    select: { id: true, topicId: true },
  });
  if (!entry) throw new Error("Takvim kaydı bulunamadı");

  const completedAt = completed ? new Date() : null;

  await prisma.$transaction([
    prisma.calendarEntry.update({
      where: { id: entry.id },
      data: { completed, completedAt },
    }),
    prisma.userTopicProgress.upsert({
      where: { userId_topicId: { userId: user.id, topicId: entry.topicId } },
      update: { completed, completedAt },
      create: {
        userId: user.id,
        topicId: entry.topicId,
        completed,
        completedAt,
      },
    }),
  ]);

  revalidatePath("/takvim");
  revalidatePath("/dersler");
  revalidatePath("/");
  revalidatePath("/analiz");
  return { ok: true };
}
