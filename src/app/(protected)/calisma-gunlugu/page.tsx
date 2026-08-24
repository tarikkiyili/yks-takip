import { StudyLogPanel } from "@/components/study-log-panel";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";
import { prisma } from "@/lib/prisma";

export default async function CalismaGunluguPage() {
  const user = await getOrCreateCurrentUser();
  if (!user) return null;

  const logs = await prisma.studyLog.findMany({
    where: { userId: user.id },
    orderBy: [{ studyDate: "desc" }, { createdAt: "desc" }],
    take: 20,
    select: {
      id: true,
      studyDate: true,
      durationMinutes: true,
      notes: true,
      createdAt: true,
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <header className="mx-auto w-full max-w-[1500px]">
        <p className="text-xs font-medium text-[color:var(--app-muted-text)]">
          Akademik Takip / Çalışma Günlüğü
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[color:var(--app-text)]">
          Çalışma günlüğü
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-[color:var(--app-muted-text)]">
          Sayacı başlat, duraklat, devam ettir ve oturumu notlarıyla birlikte
          kaydet.
        </p>
      </header>

      <StudyLogPanel
        logs={logs.map((log) => ({
          ...log,
          studyDate: log.studyDate.toISOString(),
          createdAt: log.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
