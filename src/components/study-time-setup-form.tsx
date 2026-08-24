"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Clock3 } from "lucide-react";
import { setDailyStudyMinutes } from "@/lib/actions/study-preference";

const PRESETS = [1.5, 2, 3, 4, 5, 6];

export function StudyTimeSetupForm() {
  const [hours, setHours] = useState("3");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsedHours = Number(hours);

    if (
      !Number.isFinite(parsedHours) ||
      parsedHours < 0.5 ||
      parsedHours > 12
    ) {
      setError("Lütfen 0,5 ile 12 saat arasında bir süre gir.");
      return;
    }

    setError("");
    startTransition(async () => {
      await setDailyStudyMinutes(Math.round(parsedHours * 60));
      router.refresh();
    });
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="border-b border-slate-100 p-5 sm:p-6">
        <span className="grid size-10 place-items-center rounded-xl bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]">
          <Clock3 className="size-5" />
        </span>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.1em] text-[color:var(--app-accent-strong)]">
          İlk kurulum · 1/2
        </p>
        <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-slate-950">
          Bir günde ne kadar zaman ayırabilirsin?
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
          Gerçekçi bir ortalama seç. Her programı oluştururken bu süreyi ayrıca
          değiştirebileceksin.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-5 sm:p-6">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setHours(String(preset))}
              className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent)] focus-visible:ring-offset-2 ${
                Number(hours) === preset
                  ? "border-[color:var(--app-accent)] bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {String(preset).replace(".", ",")} saat
            </button>
          ))}
        </div>

        <div className="mt-5">
          <label htmlFor="hours" className="text-sm font-medium text-slate-700">
            Ya da özel süre gir
          </label>
          <div className="mt-2 flex max-w-xs items-center rounded-lg border border-slate-200 bg-white focus-within:border-[color:var(--app-accent)] focus-within:ring-2 focus-within:ring-[color:var(--app-border)]">
            <input
              id="hours"
              type="number"
              min={0.5}
              max={12}
              step={0.5}
              value={hours}
              onChange={(event) => setHours(event.target.value)}
              className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm font-medium text-slate-900 outline-none"
              aria-describedby={error ? "study-time-error" : undefined}
            />
            <span className="border-l border-slate-200 px-3 text-sm text-slate-500">
              saat / gün
            </span>
          </div>
          {error && (
            <p id="study-time-error" className="mt-2 text-sm text-rose-600">
              {error}
            </p>
          )}
        </div>

        <div className="mt-6 grid gap-2 sm:grid-cols-3">
          {[
            "Ders ağırlığı seçebilirsin",
            "İstemediğin dersleri çıkarabilirsin",
            "Programı sonradan düzenleyebilirsin",
          ].map((item) => (
            <div
              key={item}
              className="flex items-start gap-2 text-xs leading-5 text-slate-500"
            >
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
              {item}
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-5 text-sm font-semibold text-[color:var(--app-accent-foreground)] shadow-sm transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent)] focus-visible:ring-offset-2"
        >
          {isPending ? "Hazırlanıyor..." : "Program oluşturucuya geç"}
          {!isPending && <ArrowRight className="size-4" />}
        </button>
      </form>
    </section>
  );
}
