"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Layers3,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CalendarBucketDialog } from "@/components/calendar-bucket-dialog";
import type { ScheduleTopic } from "@/lib/schedule";
import type { CalendarEntryData } from "@/lib/calendar-data";
import {
  addCalendarEntry,
  removeCalendarEntry,
  toggleCalendarEntryCompleted,
} from "@/lib/actions/calendar";
import type { CalendarGranularity } from "@prisma/client";

const WEEKDAY_LABELS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const SWIPE_THRESHOLD = 40;
const BUCKET_PREVIEW_LIMIT = 4;
const MONTH_PARAM = "ay";

// URL'deki "?ay=YYYY-MM" parametresini görüntülenen aya çevirir, geçersiz/eksikse null.
function parseMonthParam(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}$/.test(value)) return null;
  const [year, month] = value.split("-").map(Number);
  if (month < 1 || month > 12) return null;
  return new Date(year, month - 1, 1);
}

function formatMonthParam(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

// Takvim ızgarasındaki (yerel) Date nesnelerinden anahtar üretir.
function toDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function toMonthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

// Sunucudan gelen kayıtların tarihi hep UTC gece yarısı olarak saklanıyor
// (bkz. src/lib/actions/calendar.ts:safeDate) — bu yüzden geri okurken de
// UTC bileşenleri kullanılır, yoksa tarayıcının saat dilimine göre gün kayabilir.
function entryDateKey(iso: string) {
  const date = new Date(iso);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function entryMonthKey(iso: string) {
  const date = new Date(iso);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function buildMonthCells(viewDate: Date) {
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthStart = new Date(year, month, 1);
  const startWeekday = (monthStart.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: Date[] = [];
  for (let i = 0; i < startWeekday; i++) {
    cells.push(new Date(year, month, i - startWeekday + 1));
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day));
  }
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1];
    cells.push(new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1));
  }
  return cells;
}

interface WeekBucket {
  week: number;
  startDate: Date;
  endDate: Date;
}

// Hafta numarası, takvim ızgarasındaki satırlarla birebir eşleşir (Pzt-Paz) —
// böylece "1. Hafta"ya eklenen bir konu, ızgarada tam olarak o satırın
// günlerinde işaretlenebilir. Satır ayın 1'inden önce/sonra taşabilir
// (ör. 31 Ağustos), bu normaldir — görünen satırla birebir örtüşmesi önemli.
function buildWeekBuckets(cells: Date[]): WeekBucket[] {
  const buckets: WeekBucket[] = [];
  for (let i = 0; i < cells.length; i += 7) {
    buckets.push({
      week: buckets.length + 1,
      startDate: cells[i],
      endDate: cells[i + 6],
    });
  }
  return buckets;
}

function formatShortDate(date: Date) {
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

interface CalendarViewProps {
  initialEntries: CalendarEntryData[];
  topics: ScheduleTopic[];
}

interface BucketTarget {
  date: Date;
  granularity: CalendarGranularity;
  weekOfMonth?: number;
}

function BucketEntryPreview({ entries }: { entries: CalendarEntryData[] }) {
  if (entries.length === 0) return null;
  const visible = entries.slice(0, BUCKET_PREVIEW_LIMIT);
  const remaining = entries.length - visible.length;

  return (
    <ul className="mt-1.5 flex flex-col gap-0.5">
      {visible.map((entry) => (
        <li
          key={entry.id}
          className={[
            "truncate text-xs",
            entry.completed ? "text-slate-400 line-through" : "text-slate-600",
          ].join(" ")}
        >
          <span className="mr-1 text-slate-300">•</span>
          {entry.subjectName} — {entry.topicName}
        </li>
      ))}
      {remaining > 0 && (
        <li className="text-xs text-slate-400">+{remaining} daha</li>
      )}
    </ul>
  );
}

export function CalendarView({ initialEntries, topics }: CalendarViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [entries, setEntries] = useState(initialEntries);
  const [viewDate, setViewDate] = useState(() => {
    const fromUrl = parseMonthParam(searchParams.get(MONTH_PARAM));
    if (fromUrl) return fromUrl;
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [dialogTarget, setDialogTarget] = useState<BucketTarget | null>(null);
  const [, startTransition] = useTransition();
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const today = useMemo(() => new Date(), []);
  const todayKey = toDateKey(today);
  const cells = useMemo(() => buildMonthCells(viewDate), [viewDate]);
  const weekBuckets = useMemo(() => buildWeekBuckets(cells), [cells]);
  const currentMonthKey = toMonthKey(viewDate);

  const entriesByDay = useMemo(() => {
    const map = new Map<string, CalendarEntryData[]>();
    for (const entry of entries) {
      if (entry.granularity !== "DAY") continue;
      const key = entryDateKey(entry.date);
      const list = map.get(key) ?? [];
      list.push(entry);
      map.set(key, list);
    }
    return map;
  }, [entries]);

  const entriesByWeek = useMemo(() => {
    const map = new Map<number, CalendarEntryData[]>();
    for (const entry of entries) {
      if (entry.granularity !== "WEEK" || !entry.weekOfMonth) continue;
      if (entryMonthKey(entry.date) !== currentMonthKey) continue;
      const list = map.get(entry.weekOfMonth) ?? [];
      list.push(entry);
      map.set(entry.weekOfMonth, list);
    }
    return map;
  }, [entries, currentMonthKey]);

  const monthEntries = useMemo(
    () =>
      entries.filter(
        (entry) =>
          entry.granularity === "MONTH" &&
          entryMonthKey(entry.date) === currentMonthKey
      ),
    [entries, currentMonthKey]
  );

  // "Bu Ayın Planı" panelindeki hafta satırları, o haftanın TÜM programını
  // gösteren genel bir yer olduğu için hem o haftaya özel (WEEK) hem de o
  // haftanın günlerine tek tek eklenmiş (DAY) konuları bir araya getirir —
  // bir güne konu eklemek, otomatik olarak ilgili hafta satırına da yansır.
  const weekRollup = useMemo(() => {
    const map = new Map<number, CalendarEntryData[]>();
    for (const bucket of weekBuckets) {
      const startKey = toDateKey(bucket.startDate);
      const endKey = toDateKey(bucket.endDate);
      const list: CalendarEntryData[] = [];
      for (const entry of entries) {
        if (entry.granularity === "WEEK") {
          if (entry.weekOfMonth === bucket.week && entryMonthKey(entry.date) === currentMonthKey) {
            list.push(entry);
          }
        } else if (entry.granularity === "DAY") {
          const dayKey = entryDateKey(entry.date);
          if (dayKey >= startKey && dayKey <= endKey) {
            list.push(entry);
          }
        }
      }
      map.set(bucket.week, list);
    }
    return map;
  }, [entries, weekBuckets, currentMonthKey]);

  // "Ay Programı" satırı, o ayın TÜM programını (gün/hafta/ay bazlı, hepsi
  // birlikte) kapsar — ama liste çok uzun olabileceğinden yalnızca sayı
  // olarak gösterilir, tam liste sadece dialog açılınca görünür.
  const monthRollup = useMemo(
    () => entries.filter((entry) => entryMonthKey(entry.date) === currentMonthKey),
    [entries, currentMonthKey]
  );

  // Bir gün dialogu açıldığında, o güne özel konularla birlikte o haftaya ve
  // o aya (tarihe bağlı olmadan) atanmış konular da aynı listede, ayrı bir
  // başlık altına ayrılmadan birlikte gösterilir.
  const dialogEntries = useMemo(() => {
    if (!dialogTarget) return [];
    if (dialogTarget.granularity === "DAY") {
      const dayIndex = cells.findIndex(
        (cell) => toDateKey(cell) === toDateKey(dialogTarget.date)
      );
      const weekNumber = dayIndex >= 0 ? Math.floor(dayIndex / 7) + 1 : null;
      const dayEntries = entriesByDay.get(toDateKey(dialogTarget.date)) ?? [];
      const weekEntries = weekNumber ? entriesByWeek.get(weekNumber) ?? [] : [];
      return [...dayEntries, ...weekEntries, ...monthEntries];
    }
    if (dialogTarget.granularity === "WEEK" && dialogTarget.weekOfMonth) {
      return weekRollup.get(dialogTarget.weekOfMonth) ?? [];
    }
    return monthRollup;
  }, [dialogTarget, cells, entriesByDay, entriesByWeek, weekRollup, monthEntries, monthRollup]);

  function handleAdd(topicId: string) {
    if (!dialogTarget) return;
    const { date, granularity, weekOfMonth } = dialogTarget;
    startTransition(async () => {
      const result = await addCalendarEntry(
        topicId,
        toDateKey(date),
        granularity,
        weekOfMonth
      );
      if (result.ok) {
        setEntries((prev) => [...prev, result.entry]);
      }
    });
  }

  function handleRemove(id: string) {
    setEntries((prev) => prev.filter((entry) => entry.id !== id));
    startTransition(async () => {
      await removeCalendarEntry(id);
    });
  }

  function handleToggleComplete(id: string, completed: boolean) {
    setEntries((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, completed } : entry))
    );
    startTransition(async () => {
      await toggleCalendarEntryCompleted(id, completed);
    });
  }

  // Görüntülenen ay değiştikçe URL'i de günceller (?ay=YYYY-MM) — böylece
  // sayfa yenilendiğinde bugünün ayına değil, en son bakılan aya döner.
  function updateViewDate(next: Date) {
    setViewDate(next);
    const params = new URLSearchParams(searchParams);
    params.set(MONTH_PARAM, formatMonthParam(next));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function goToMonth(offset: number) {
    updateViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + offset, 1));
  }

  function goToToday() {
    const now = new Date();
    updateViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  function handleTouchStart(e: React.TouchEvent) {
    const touch = e.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return;
    goToMonth(dx < 0 ? 1 : -1);
  }

  const monthLabel = viewDate.toLocaleDateString("tr-TR", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label="Önceki ay"
              onClick={() => goToMonth(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <h2 className="min-w-[9ch] text-center text-base font-semibold capitalize tracking-[-0.01em] text-slate-950">
              {monthLabel}
            </h2>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label="Sonraki ay"
              onClick={() => goToMonth(1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={goToToday}>
            Bugün
          </Button>
        </div>

        <div
          className="p-4 touch-pan-y"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-400 sm:text-xs">
            {WEEKDAY_LABELS.map((label) => (
              <div key={label} className="py-1">
                {label}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((date, index) => {
              const key = toDateKey(date);
              const dayEntries = entriesByDay.get(key) ?? [];
              const inCurrentMonth = date.getMonth() === viewDate.getMonth();
              const isToday = key === todayKey;
              const weekNumber = Math.floor(index / 7) + 1;
              const weekEntries = entriesByWeek.get(weekNumber) ?? [];
              // Gün kutusunda hem o güne özel konular hem de o haftaya
              // (tarihe bağlı olmadan) atanmış konular metin olarak görünür —
              // sadece bir gösterge/rozetle yetinmiyoruz.
              const cellEntries = [...dayEntries, ...weekEntries];
              const visibleEntries = cellEntries.slice(0, 2);
              const remaining = cellEntries.length - visibleEntries.length;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDialogTarget({ date, granularity: "DAY" })}
                  className={[
                    "flex min-h-[4.5rem] flex-col items-start gap-0.5 rounded-lg border p-1.5 text-left transition-colors sm:min-h-24 sm:p-2",
                    inCurrentMonth
                      ? "border-slate-200/80 bg-white hover:border-[color:var(--app-accent)]"
                      : "border-transparent bg-slate-50 text-slate-400 hover:border-slate-200",
                    isToday && "ring-2 ring-[color:var(--app-accent)]",
                  ].join(" ")}
                >
                  <span className="text-xs font-medium text-slate-700 sm:text-sm">
                    {date.getDate()}
                  </span>
                  {visibleEntries.length > 0 && (
                    <div className="flex w-full flex-col gap-0.5">
                      {visibleEntries.map((entry) => (
                        <span
                          key={entry.id}
                          className={[
                            "w-full truncate rounded px-1 py-0.5 text-[10px] leading-tight sm:text-[11px]",
                            entry.completed
                              ? "bg-slate-100 text-slate-400 line-through"
                              : "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]",
                          ].join(" ")}
                        >
                          {entry.topicName}
                        </span>
                      ))}
                      {remaining > 0 && (
                        <span className="px-1 text-[10px] text-slate-400">
                          +{remaining} daha
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-center text-[11px] text-slate-400 sm:hidden">
            Ay değiştirmek için sağa/sola kaydır
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center gap-2.5 border-b border-slate-100 p-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-1 ring-[color:var(--app-border)]">
            <Layers3 className="size-4" strokeWidth={1.9} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-950">Bu Ayın Planı</h2>
            <p className="text-xs text-slate-500">
              Güne bağlamadan, hafta veya ay bazında konu ata.
            </p>
          </div>
        </div>

        <div className="flex flex-col divide-y divide-slate-100">
          {weekBuckets.map((bucket) => {
            const bucketEntries = weekRollup.get(bucket.week) ?? [];
            const completedCount = bucketEntries.filter((e) => e.completed).length;
            return (
              <button
                key={bucket.week}
                type="button"
                onClick={() =>
                  setDialogTarget({
                    date: viewDate,
                    granularity: "WEEK",
                    weekOfMonth: bucket.week,
                  })
                }
                className="flex flex-col items-stretch gap-1 p-4 text-left transition-colors hover:bg-slate-50"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      {bucket.week}. Hafta
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatShortDate(bucket.startDate)} – {formatShortDate(bucket.endDate)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {bucketEntries.length > 0 && (
                      <Badge
                        variant={
                          completedCount === bucketEntries.length
                            ? "secondary"
                            : "outline"
                        }
                      >
                        {completedCount}/{bucketEntries.length} konu
                      </Badge>
                    )}
                    <Plus className="size-4 text-slate-400" />
                  </div>
                </div>
                <BucketEntryPreview entries={bucketEntries} />
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setDialogTarget({ date: viewDate, granularity: "MONTH" })}
            className="flex flex-col items-stretch gap-1 p-4 text-left transition-colors hover:bg-slate-50"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <CalendarRange className="size-4 shrink-0 text-slate-400" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">Ay Programı</p>
                  <p className="text-xs text-slate-500">
                    Bu ayın tüm programı — listesi uzun olabileceğinden sadece açınca görünür
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {monthRollup.length > 0 && (
                  <Badge
                    variant={
                      monthRollup.filter((e) => e.completed).length ===
                      monthRollup.length
                        ? "secondary"
                        : "outline"
                    }
                  >
                    {monthRollup.filter((e) => e.completed).length}/
                    {monthRollup.length} konu
                  </Badge>
                )}
                <Plus className="size-4 text-slate-400" />
              </div>
            </div>
          </button>
        </div>
      </section>

      {dialogTarget && (
        <CalendarBucketDialog
          open={Boolean(dialogTarget)}
          onOpenChange={(open) => !open && setDialogTarget(null)}
          title={
            dialogTarget.granularity === "DAY"
              ? dialogTarget.date.toLocaleDateString("tr-TR", {
                  day: "numeric",
                  month: "long",
                  weekday: "long",
                })
              : dialogTarget.granularity === "WEEK"
                ? `${dialogTarget.weekOfMonth}. Hafta — ${monthLabel}`
                : `${monthLabel} — Ay Programı`
          }
          description={
            dialogTarget.granularity === "DAY"
              ? "Bu güne çalışmak istediğin konuları ekle veya işaretle."
              : dialogTarget.granularity === "WEEK"
                ? "Bu haftanın tüm programını (güne özel eklenenler dahil) burada görürsün. Buradan eklediğin konular belirli bir güne bağlanmaz."
                : "Bu ayın tüm programını (gün, hafta ve ay bazlı) burada görürsün. Buradan eklediğin konular belirli bir haftaya bağlanmaz."
          }
          entries={dialogEntries}
          topics={topics}
          onAdd={handleAdd}
          onRemove={handleRemove}
          onToggleComplete={handleToggleComplete}
        />
      )}
    </div>
  );
}
