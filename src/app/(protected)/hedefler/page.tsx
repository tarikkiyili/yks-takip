import { Lock, Target } from "lucide-react";

export default function HedeflerPage() {
  return (
    <div className="mx-auto grid min-h-[calc(100svh-7rem)] w-full max-w-4xl place-items-center">
      <section className="w-full overflow-hidden rounded-2xl border border-[color:var(--app-border)] bg-white/90 shadow-[0_20px_70px_rgba(15,23,42,0.08)]">
        <div className="border-b border-[color:var(--app-border)] bg-[color:var(--app-accent-soft)] px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-[color:var(--app-accent)] text-[color:var(--app-accent-foreground)]">
              <Target className="size-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--app-accent-strong)]">
                Yakında
              </p>
              <h1 className="text-xl font-semibold tracking-[-0.03em] text-slate-950">
                Hedefler modülü hazırlanıyor
              </h1>
            </div>
          </div>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-[1fr_0.78fr]">
          <div>
            <p className="max-w-xl text-sm leading-6 text-slate-600">
              Bu alan şimdilik kullanıma kapalı. Açıldığında hedef üniversite,
              bölüm, net hedefleri ve haftalık çalışma hedefleri tek bir
              ekrandan takip edilecek.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                "Hedef net takibi",
                "Üniversite ve bölüm hedefi",
                "Haftalık çalışma hedefleri",
                "Hedefe kalan fark analizi",
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm font-medium text-slate-700"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[color:var(--app-border)] bg-[color:var(--app-accent)] p-5 text-[color:var(--app-accent-foreground)]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[color:var(--app-accent-foreground)]/80">
              <Lock className="size-4" />
              Kullanim kapali
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-300">
              Menüden pasif hale getirildi; hazır olduğunda aktif navigasyona
              tekrar eklenecek.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
