import { CalendarRange, Sparkles } from "lucide-react";
import { StudyTimeSetupForm } from "@/components/study-time-setup-form";
import { ProgramView } from "@/components/program-view";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";
import { getScheduleBuilderData } from "@/lib/schedule-data";

export default async function ProgramPage() {
  const user = await getOrCreateCurrentUser();
  if (!user) return null;

  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-7 pb-10">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>Akademik Takip</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-700">Program</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-[28px]">
            Çalışma programın
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">
            Çalışmak istediğin dersleri önceliklendir, ara vermek istediklerini
            çıkar ve kendi tempona uygun günlük programlar oluştur.
          </p>
        </div>
        <div className="flex items-start gap-2 rounded-lg border border-[color:var(--app-border)] bg-[color:var(--app-accent-soft)] px-3 py-2 text-xs leading-5 text-[color:var(--app-accent-strong)]">
          <Sparkles className="mt-0.5 size-3.5 shrink-0" />
          Tamamladığın konular programlara otomatik olarak eklenmez.
        </div>
      </header>

      {user.dailyStudyMinutes == null ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_0.72fr]">
          <StudyTimeSetupForm />
          <div className="hidden rounded-xl border border-slate-200 bg-slate-50/70 p-6 lg:block">
            <span className="grid size-10 place-items-center rounded-xl bg-[color:var(--app-card-muted)] text-[color:var(--app-accent-strong)] ring-1 ring-[color:var(--app-border)]">
              <CalendarRange className="size-5" />
            </span>
            <h2 className="mt-5 text-lg font-semibold text-slate-950">
              Sürene göre gerçekçi plan
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              İlk adımda günlük ayırabileceğin süreyi belirle. Sonraki ekranda
              gün sayısını, ders ağırlıklarını ve çalışma stratejini ayrıntılı
              olarak düzenleyebilirsin.
            </p>
          </div>
        </div>
      ) : (
        <ProgramContent
          userId={user.id}
          dailyMinutes={user.dailyStudyMinutes}
        />
      )}
    </div>
  );
}

async function ProgramContent({
  userId,
  dailyMinutes,
}: {
  userId: string;
  dailyMinutes: number;
}) {
  const data = await getScheduleBuilderData(userId);

  return (
    <ProgramView
      topics={data.topics}
      subjects={data.subjects}
      savedPlans={data.savedPlans}
      initialPreference={data.preference}
      dailyMinutes={dailyMinutes}
    />
  );
}
