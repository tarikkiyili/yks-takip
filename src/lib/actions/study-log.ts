"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";

function safeDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Geçerli bir tarih seç.");
  date.setHours(12, 0, 0, 0);
  return date;
}

export async function saveStudyLog(input: {
  studyDate: string;
  durationMinutes: number;
  notes?: string | null;
}) {
  const user = await getOrCreateCurrentUser();
  if (!user) throw new Error("Unauthorized");

  const durationMinutes = Math.min(
    1440,
    Math.max(1, Math.round(input.durationMinutes || 0)),
  );
  const notes = input.notes?.trim().slice(0, 4000) || null;

  await prisma.studyLog.create({
    data: {
      userId: user.id,
      studyDate: safeDate(input.studyDate),
      durationMinutes,
      notes,
    },
  });

  revalidatePath("/");
  revalidatePath("/calisma-gunlugu");
  revalidatePath("/analiz");

  return { ok: true };
}

export async function deleteStudyLog(logId: string) {
  const user = await getOrCreateCurrentUser();
  if (!user) throw new Error("Unauthorized");

  await prisma.studyLog.deleteMany({ where: { id: logId, userId: user.id } });
  revalidatePath("/calisma-gunlugu");
  revalidatePath("/analiz");
  return { ok: true };
}
