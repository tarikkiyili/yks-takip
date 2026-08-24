"use client";

import { useState, useTransition } from "react";
import type { ExamTrack } from "@prisma/client";
import { useRouter } from "next/navigation";
import { Check, GraduationCap } from "lucide-react";
import { completeOnboarding } from "@/lib/actions/settings";

const options: Array<{
  value: ExamTrack;
  label: string;
  description: string;
}> = [
  {
    value: "SAYISAL",
    label: "Sayısal",
    description: "Matematik, fizik, kimya ve biyoloji ağırlıklı ilerle.",
  },
  {
    value: "ESIT_AGIRLIK",
    label: "Eşit ağırlık",
    description: "Matematik, edebiyat, tarih-1 ve coğrafya-1 odaklı çalış.",
  },
  {
    value: "SOZEL",
    label: "Sözel",
    description: "Edebiyat, tarih, coğrafya ve sözel alan derslerini öne al.",
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function OnboardingModal({
  initialExamTrack,
}: {
  initialExamTrack: ExamTrack;
}) {
  const [examTrack, setExamTrack] = useState<ExamTrack>(
    initialExamTrack === "DIL" ? "SAYISAL" : initialExamTrack,
  );
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function submit() {
    startTransition(async () => {
      await completeOnboarding({ examTrack });
      router.refresh();
    });
  }

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm">
      <section className="w-full max-w-2xl overflow-hidden rounded-xl border border-[color:var(--app-border)] bg-[color:var(--app-card)] shadow-2xl shadow-slate-950/20">
        <div className="border-b border-[color:var(--app-border)] p-5 sm:p-6">
          <span className="grid size-11 place-items-center rounded-xl bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]">
            <GraduationCap className="size-5" />
          </span>
          <h2 className="mt-4 text-xl font-semibold tracking-[-0.03em] text-[color:var(--app-text)]">
            Hangi alandan hazırlanıyorsun?
          </h2>
          <p className="mt-1 text-sm leading-6 text-[color:var(--app-muted-text)]">
            Ders listesi, program ve deneme ekranları bu seçime göre düzenlenir.
          </p>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-3 sm:p-6">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setExamTrack(option.value)}
              className={cn(
                "rounded-xl border p-4 text-left transition",
                examTrack === option.value
                  ? "border-[color:var(--app-accent)] bg-[color:var(--app-accent-soft)] ring-1 ring-[color:var(--app-accent)]"
                  : "border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] hover:brightness-[0.98]",
              )}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-[color:var(--app-text)]">
                  {option.label}
                </span>
                {examTrack === option.value && (
                  <Check className="size-4 text-[color:var(--app-accent-strong)]" />
                )}
              </span>
              <span className="mt-2 block text-xs leading-5 text-[color:var(--app-muted-text)]">
                {option.description}
              </span>
            </button>
          ))}
        </div>

        <div className="flex justify-end border-t border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={submit}
            disabled={isPending}
            className="inline-flex h-10 items-center rounded-lg bg-[color:var(--app-accent)] px-4 text-sm font-semibold text-[color:var(--app-accent-foreground)] transition hover:brightness-95 disabled:opacity-60"
          >
            {isPending ? "Kaydediliyor..." : "Devam et"}
          </button>
        </div>
      </section>
    </div>
  );
}
