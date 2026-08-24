import type { ReactNode } from "react";
import { BarChart3, CalendarCheck2, GraduationCap, NotebookTabs } from "lucide-react";

function AuthStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-white/12 bg-white/7 p-3">
      <p className="text-lg font-semibold tracking-[-0.03em] text-white">
        {value}
      </p>
      <p className="mt-1 text-xs leading-5 text-slate-300">{label}</p>
    </div>
  );
}

export function AuthShell({
  children,
  title,
  description,
}: {
  children: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <main className="min-h-svh bg-[#eef4fb] px-4 py-4 text-slate-950 sm:px-6 lg:grid lg:place-items-center lg:px-8">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.13)] lg:min-h-[min(760px,calc(100svh-2rem))] lg:grid-cols-[0.95fr_1.05fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[#172033] p-8 text-white lg:flex">
          <div className="absolute inset-x-0 bottom-0 h-52 bg-[linear-gradient(180deg,rgba(23,32,51,0),rgba(56,189,248,0.12))]" />
          <div className="relative">
            <div className="inline-flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-[#4f8cff] text-white shadow-[0_12px_30px_rgba(79,140,255,0.28)]">
                <GraduationCap className="size-5" />
              </span>
              <div>
                <p className="text-lg font-semibold tracking-[-0.03em]">
                  YKS Takip
                </p>
                <p className="text-xs text-slate-400">
                  Akademik çalışma paneli
                </p>
              </div>
            </div>

            <div className="mt-12 max-w-lg">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-200">
                TYT ve AYT hazırlık alanı
              </p>
              <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.04em] xl:text-[34px]">
                Konuları, denemeleri ve çalışma ritmini tek panelde yönet.
              </h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-slate-300">
                Ders ilerlemeni, günlük programlarını, deneme sonuçlarını ve
                çalışma günlüğünü aynı yerden takip etmek için giriş yap.
              </p>
            </div>
          </div>

          <div className="relative">
            <div className="grid grid-cols-3 gap-3">
              <AuthStat value="TYT" label="Temel yeterlilik takibi" />
              <AuthStat value="AYT" label="Alan derslerine özel yapı" />
              <AuthStat value="Günlük" label="Program ve çalışma kaydı" />
            </div>
            <div className="mt-4 grid gap-2 rounded-xl border border-white/12 bg-white/7 p-3">
              {[
                [NotebookTabs, "Konu hakimiyeti ve tamamlanma durumu"],
                [CalendarCheck2, "Günlük program oluşturma ve takip"],
                [BarChart3, "Deneme sonuçlarından analiz ve öneriler"],
              ].map(([Icon, text]) => (
                <div key={text as string} className="flex items-center gap-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/10 text-sky-100">
                    <Icon className="size-3.5" />
                  </span>
                  <span className="text-sm text-slate-200">{text as string}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="relative flex items-center justify-center overflow-hidden bg-[#f8fbff] p-5 sm:p-8 lg:min-h-0">
          <div className="absolute inset-x-8 top-0 h-px bg-[linear-gradient(90deg,transparent,#bfdbfe,transparent)]" />
          <div className="absolute right-[-90px] top-[-90px] size-64 rounded-full bg-sky-100/55 blur-3xl" />
          <div className="absolute bottom-[-120px] left-[-110px] size-72 rounded-full bg-slate-200/45 blur-3xl" />
          <div className="w-full max-w-[430px]">
            <div className="mb-8 lg:hidden">
              <div className="inline-flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-[#172033] text-white">
                  <GraduationCap className="size-5" />
                </span>
                <div>
                  <p className="text-base font-semibold tracking-[-0.03em]">
                    YKS Takip
                  </p>
                  <p className="text-xs text-slate-500">
                    Akademik çalışma paneli
                  </p>
                </div>
              </div>
            </div>

            <div className="mb-5">
              <h1 className="text-2xl font-semibold tracking-[-0.04em] text-slate-950">
                {title}
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {description}
              </p>
            </div>

            <div className="relative rounded-2xl border border-slate-200/80 bg-white/82 p-3 shadow-[0_20px_70px_rgba(15,23,42,0.12)] backdrop-blur-md">
              <div className="auth-card">{children}</div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
