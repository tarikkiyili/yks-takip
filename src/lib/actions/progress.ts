"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";

export async function updateTopicProgress(
  topicId: string,
  data: { completed?: boolean; mastery?: number | null },
) {
  const user = await getOrCreateCurrentUser();
  if (!user) throw new Error("Unauthorized");

  await prisma.userTopicProgress.upsert({
    where: { userId_topicId: { userId: user.id, topicId } },
    update: {
      ...(data.completed !== undefined && {
        completed: data.completed,
        completedAt: data.completed ? new Date() : null,
      }),
      ...(data.mastery !== undefined && { mastery: data.mastery }),
    },
    create: {
      userId: user.id,
      topicId,
      completed: data.completed ?? false,
      completedAt: data.completed ? new Date() : null,
      mastery: data.mastery ?? null,
    },
  });

  // Tamamlanan konular yeni programlara tekrar eklenmemeli.
  revalidatePath("/");
  revalidatePath("/dersler");
  revalidatePath("/program");

  return { ok: true };
}
