"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  Circle,
  Clock3,
  Sparkles,
} from "lucide-react";
import { updateStudyPlanItem } from "@/lib/actions/study-preference";
import { updateTopicProgress } from "@/lib/actions/progress";
import type { DashboardPlanItem } from "@/lib/dashboard";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function DashboardPlanList({
  items,
  planName,
  source,
}: {
  items: DashboardPlanItem[];
  planName: string | null;
  source: "saved" | "suggested" | "empty";
}) {
  const [localSnapshot, setLocalSnapshot] = useState<{
    sourceItems: DashboardPlanItem[];
    items: DashboardPlanItem[];
  }>({ sourceItems: items, items });
  const [pendingId, setPendingId] = useState<string | null>(null);
  const router = useRouter();
  const localItems =
    localSnapshot.sourceItems === items ? localSnapshot.items : items;

  const summary = useMemo(() => {
    const completed = localItems.filter((item) => item.completed).length;
    const minutes = localItems.reduce(
      (total, item) => total + item.estimatedMinutes,
      0,
    );
    return {
      completed,
      minutes,
      percent: localItems.length
        ? Math.round((completed / localItems.length) * 100)
        : 0,
    };
  }, [localItems]);

  async function toggleItem(item: DashboardPlanItem) {
    if (pendingId) return;
    const nextCompleted = !item.completed;
    setPendingId(item.id);
    setLocalSnapshot({
      sourceItems: items,
      items: localItems.map((currentItem) =>
        currentItem.id === item.id
          ? { ...currentItem, completed: nextCompleted }
          : currentItem,
      ),
    });

    try {
      if (item.source === "saved") {
        await updateStudyPlanItem(item.id, { completed: nextCompleted });
      } else {
        await updateTopicProgress(item.topicId, { completed: nextCompleted });
      }
      router.refresh();
    } catch {
      setLocalSnapshot({
        sourceItems: items,
        items: localItems.map((currentItem) =>
          currentItem.id === item.id
            ? { ...currentItem, completed: item.completed }
            : currentItem,
        ),
      });
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">
              Bugünkü program
            </p>
            {source === "suggested" && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[color:var(--app-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[color:var(--app-accent-strong)] ring-1 ring-[color:var(--app-border)]">
                <Sparkles className="size-3" />
                Akıllı öneri
              </span>
            )}
          </div>
          <h2 className="mt-1 text-base font-semibold tracking-[-0.02em] text-slate-950">
            {planName ?? "Bugün için çalışma planı"}
          </h2>
          {localItems.length > 0 && (
            <p className="mt-1 text-xs text-slate-500">
              {summary.completed}/{localItems.length} oturum tamamlandı ·
              yaklaşık {summary.minutes} dakika
            </p>
          )}
        </div>
        <Link
          href="/program"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-[color:var(--app-accent-strong)]"
        >
          Programı aç
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {localItems.length === 0 ? (
        <div className="grid min-h-[300px] place-items-center px-6 py-10 text-center">
          <div className="max-w-sm">
            <span className="mx-auto grid size-11 place-items-center rounded-xl bg-slate-100 text-slate-500">
              <CalendarCheck2 className="size-5" />
            </span>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">
              Bugün için oturum bulunamadı
            </h3>
            <p className="mt-1.5 text-xs leading-5 text-slate-500">
              Günlük çalışma süreni belirleyip yeni bir program oluşturduğunda
              oturumların burada görünecek.
            </p>
            <Link
              href="/program"
              className="mt-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[color:var(--app-accent)] px-4 text-xs font-semibold text-[color:var(--app-accent-foreground)] transition hover:brightness-95"
            >
              Program oluştur
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div>
          <div className="px-5 pt-4">
            <div className="mb-2 flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-500">
                Günlük tamamlanma
              </span>
              <span className="font-semibold text-slate-700">
                %{summary.percent}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[color:var(--app-accent)] transition-all duration-500"
                style={{ width: `${summary.percent}%` }}
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 px-5 pb-2 pt-3">
            {localItems.map((item, index) => (
              <div
                key={item.id}
                className="group flex items-center gap-3 py-3.5"
              >
                <button
                  type="button"
                  disabled={pendingId !== null}
                  onClick={() => toggleItem(item)}
                  aria-label={`${item.topicName} oturumunu ${item.completed ? "bekliyor" : "tamamlandı"} olarak işaretle`}
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent)] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60",
                    item.completed
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-white text-slate-400 hover:border-[color:var(--app-accent)] hover:bg-[color:var(--app-accent-soft)] hover:text-[color:var(--app-accent-strong)]",
                  )}
                >
                  {item.completed ? (
                    <Check className="size-4" strokeWidth={2.2} />
                  ) : (
                    <Circle className="size-3.5" strokeWidth={1.8} />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "rounded-md px-1.5 py-0.5 text-[9px] font-bold",
                        item.examType === "TYT"
                          ? "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                          : "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]",
                      )}
                    >
                      {item.examType}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {item.subjectName}
                    </span>
                  </div>
                  <p
                    className={cn(
                      "mt-1 truncate text-sm font-medium text-slate-900",
                      item.completed && "text-slate-400 line-through",
                    )}
                  >
                    {item.topicName}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="hidden text-[10px] font-medium text-slate-400 sm:block">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <Clock3 className="size-3.5 text-slate-400" />
                    {item.estimatedMinutes} dk
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
