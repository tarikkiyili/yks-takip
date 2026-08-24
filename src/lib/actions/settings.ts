"use server";

import type { ExamTrack, ThemeMode } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";
import { normalizeExamTrack } from "@/lib/exam-track";

function safeHexColor(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : "#7c3aed";
}

export async function saveThemeSettings(input: {
  themeColorHex: string;
  themeMode: string;
}) {
  const user = await getOrCreateCurrentUser();
  if (!user) throw new Error("Unauthorized");

  const themeColorHex = safeHexColor(input.themeColorHex);
  const themeMode: ThemeMode = input.themeMode === "DARK" ? "DARK" : "LIGHT";

  await prisma.user.update({
    where: { id: user.id },
    data: { themeColorHex, themeMode },
  });

  revalidatePath("/ayarlar");

  return { ok: true };
}

export async function saveExamTrackSettings(input: { examTrack: string }) {
  const user = await getOrCreateCurrentUser();
  if (!user) throw new Error("Unauthorized");

  const examTrack: ExamTrack = normalizeExamTrack(input.examTrack);

  await prisma.user.update({
    where: { id: user.id },
    data: { examTrack },
  });

  revalidatePath("/");
  revalidatePath("/dersler");
  revalidatePath("/program");
  revalidatePath("/analiz");
  revalidatePath("/ayarlar");

  return { ok: true };
}

export async function completeOnboarding(input: { examTrack: string }) {
  const user = await getOrCreateCurrentUser();
  if (!user) throw new Error("Unauthorized");

  const examTrack: ExamTrack = normalizeExamTrack(input.examTrack);

  await prisma.user.update({
    where: { id: user.id },
    data: { examTrack, onboardingCompleted: true },
  });

  revalidatePath("/");
  revalidatePath("/dersler");
  revalidatePath("/program");
  revalidatePath("/analiz");
  revalidatePath("/ayarlar");

  return { ok: true };
}
