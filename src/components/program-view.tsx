"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Edit3,
  Flame,
  Layers3,
  ListChecks,
  Minus,
  MoveRight,
  Plus,
  Save,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  buildSchedule,
  type DayPlan,
  type ScheduleStrategy,
  type ScheduleTopic,
  type SubjectStudyMode,
} from "@/lib/schedule";
import type {
  SavedStudyPlan,
  ScheduleSubject,
  StoredStudyPreference,
} from "@/lib/schedule-data";
import {
  deleteStudyPlan,
  saveStudyPlan,
  updateStudyPlanItem,
} from "@/lib/actions/study-preference";

const STRATEGIES: Array<{
  value: ScheduleStrategy;
  label: string;
  description: string;
}> = [
  {
    value: "balanced",
    label: "Dengeli dağılım",
    description: "Dersleri günlere dönüşümlü dağıtır.",
  },
  {
    value: "focus-first",
    label: "Odak dersleri önce",
    description: "Ağırlık verdiğin derslere daha sık yer verir.",
  },
  {
    value: "difficulty-first",
    label: "Zor konular önce",
    description: "Enerjin yüksekken zor konuları öne alır.",
  },
  {
    value: "short-first",
    label: "Hızlı kazanım",
    description: "Kısa konularla ivme oluşturur.",
  },
];

const DAY_OPTIONS = [1, 3, 7];

interface ProgramViewProps {
  topics: ScheduleTopic[];
  subjects: ScheduleSubject[];
  savedPlans: SavedStudyPlan[];
  initialPreference: StoredStudyPreference | null;
  dailyMinutes: number;
}

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function localDateInput(date = new Date()) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function formatShortDate(date: Date | string) {
  return new Date(date).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
  });
}

function formatMinutes(minutes: number) {
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded} dk`;
  const hours = Math.floor(rounded / 60);
  const remainder = rounded % 60;
  return remainder ? `${hours} sa ${remainder} dk` : `${hours} saat`;
}

function clampDailyMinutes(value: number) {
  return Math.min(720, Math.max(30, Math.round(value || 30)));
}

function daysBetween(startDate: Date | string, endDate = new Date()) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000);
}

function normalizeStrategy(value: string): ScheduleStrategy {
  return STRATEGIES.some((strategy) => strategy.value === value)
    ? (value as ScheduleStrategy)
    : "balanced";
}

function recalculateDays(days: DayPlan[]) {
  return days
    .map((day, dayIndex) => ({
      ...day,
      dayIndex,
      topics: day.topics.map((topic) => ({ ...topic })),
      totalMinutes: day.topics.reduce(
        (total, topic) => total + topic.estimatedMinutes,
        0,
      ),
    }))
    .filter((day) => day.topics.length > 0);
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone: "blue" | "violet" | "emerald" | "amber";
}) {
  const tones = {
    blue: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    violet: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    emerald: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    amber: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
  };

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-slate-950">
            {value}
          </p>
          <p className="mt-1 text-xs text-slate-500">{detail}</p>
        </div>
        <span
          className={cn(
            "grid size-8 place-items-center rounded-lg ring-1",
            tones[tone],
          )}
        >
          <Icon className="size-4" strokeWidth={1.9} />
        </span>
      </div>
    </div>
  );
}

export function ProgramView({
  topics,
  subjects,
  savedPlans,
  initialPreference,
  dailyMinutes,
}: ProgramViewProps) {
  const [view, setView] = useState<"builder" | "plans">("builder");
  const [strategy, setStrategy] = useState<ScheduleStrategy>(
    normalizeStrategy(initialPreference?.strategy ?? "balanced"),
  );
  const [planDays, setPlanDays] = useState(
    initialPreference?.defaultPlanDays ?? 7,
  );
  const [minutes, setMinutes] = useState(dailyMinutes);
  const [startDate, setStartDate] = useState(localDateInput());
  const [includeStudyTopics, setIncludeStudyTopics] = useState(
    initialPreference?.includeStudyTopics ?? true,
  );
  const [includePracticeExams, setIncludePracticeExams] = useState(false);
  const [planName, setPlanName] = useState("7 Günlük Odak Programı");
  const [generationSeed, setGenerationSeed] = useState(0);
  const [manualDays, setManualDays] = useState<DayPlan[] | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | undefined>();
  const [notice, setNotice] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const [subjectModes, setSubjectModes] = useState<
    Record<string, SubjectStudyMode>
  >(() => {
    const focus = new Set(initialPreference?.focusSubjectIds ?? []);
    const excluded = new Set(initialPreference?.excludedSubjectIds ?? []);
    return Object.fromEntries(
      subjects.map((subject) => [
        subject.id,
        focus.has(subject.id)
          ? "focus"
          : excluded.has(subject.id)
            ? "exclude"
            : "normal",
      ]),
    );
  });

  const subjectWeights = useMemo(
    () =>
      Object.fromEntries(
        subjects.map((subject) => {
          const mode = subjectModes[subject.id] ?? "normal";
          return [
            subject.id,
            mode === "focus" ? 3 : mode === "exclude" ? 0 : 1,
          ];
        }),
      ),
    [subjectModes, subjects],
  );

  const generatedDays = useMemo(
    () =>
      buildSchedule(includeStudyTopics ? topics : [], strategy, minutes, {
        dayCount: planDays,
        startDate,
        subjectWeights,
        generationSeed,
      }),
    [
      generationSeed,
      minutes,
      planDays,
      startDate,
      strategy,
      subjectWeights,
      includeStudyTopics,
      topics,
    ],
  );
  const previewDays = manualDays ?? generatedDays;
  const previewTopics = previewDays.reduce(
    (total, day) => total + day.topics.length,
    0,
  );
  const previewMinutes = previewDays.reduce(
    (total, day) => total + day.totalMinutes,
    0,
  );
  const focusSubjectIds = subjects
    .filter((subject) => subjectModes[subject.id] === "focus")
    .map((subject) => subject.id);
  const excludedSubjectIds = subjects
    .filter((subject) => subjectModes[subject.id] === "exclude")
    .map((subject) => subject.id);
  const activeSubjects = subjects.length - excludedSubjectIds.length;

  function invalidateManualDraft() {
    setManualDays(null);
    setNotice("");
  }

  function updateDayCount(value: number) {
    const safeValue = Math.min(90, Math.max(1, Math.round(value || 1)));
    setPlanDays(safeValue);
    if (!editingPlanId) {
      setPlanName(
        safeValue === 1
          ? "Günlük Çalışma Programı"
          : `${safeValue} Günlük Odak Programı`,
      );
    }
    invalidateManualDraft();
  }

  function updateDailyMinutes(value: number) {
    setMinutes(clampDailyMinutes(value));
    invalidateManualDraft();
  }

  function updateSubjectMode(subjectId: string, mode: SubjectStudyMode) {
    setSubjectModes((current) => ({ ...current, [subjectId]: mode }));
    invalidateManualDraft();
  }


  function beginDailyPlan() {
    setView("builder");
    setEditingPlanId(undefined);
    setPlanDays(1);
    setPlanName("Günlük Çalışma Programı");
    setStartDate(localDateInput());
    setGenerationSeed((current) => current + 1);
    setManualDays(null);
    setEditMode(false);
    setNotice("");
  }

  function changeTopicDuration(
    dayIndex: number,
    topicId: string,
    change: number,
  ) {
    setManualDays(() =>
      recalculateDays(
        previewDays.map((day) =>
          day.dayIndex === dayIndex
            ? {
                ...day,
                topics: day.topics.map((topic) =>
                  topic.id === topicId
                    ? {
                        ...topic,
                        estimatedMinutes: Math.min(
                          240,
                          Math.max(10, topic.estimatedMinutes + change),
                        ),
                      }
                    : topic,
                ),
              }
            : day,
        ),
      ),
    );
  }

  function removeTopic(dayIndex: number, topicId: string) {
    setManualDays(() =>
      recalculateDays(
        previewDays.map((day) =>
          day.dayIndex === dayIndex
            ? {
                ...day,
                topics: day.topics.filter((topic) => topic.id !== topicId),
              }
            : day,
        ),
      ),
    );
  }

  function moveTopic(dayIndex: number, topicId: string) {
    if (dayIndex >= previewDays.length - 1) return;
    const nextDays = previewDays.map((day) => ({
      ...day,
      topics: day.topics.map((topic) => ({ ...topic })),
    }));
    const source = nextDays[dayIndex];
    const target = nextDays[dayIndex + 1];
    const topicIndex = source.topics.findIndex((topic) => topic.id === topicId);
    if (topicIndex < 0) return;
    const [topic] = source.topics.splice(topicIndex, 1);
    target.topics.push(topic);
    setManualDays(recalculateDays(nextDays));
  }

  function handleSave() {
    if (!includeStudyTopics && !includePracticeExams) {
      setNotice("Program icin en az bir icerik turu secmelisin.");
      return;
    }

    if (previewTopics === 0 && !includePracticeExams) {
      setNotice("Kaydetmek için en az bir çalışma oturumu olmalı.");
      return;
    }

    setNotice("");
    startTransition(async () => {
      const result = await saveStudyPlan({
        id: editingPlanId,
        name: planName,
        strategy,
        dailyMinutes: minutes,
        defaultPlanDays: planDays,
        startDate,
        includeStudyTopics,
        includePracticeExams,
        focusSubjectIds,
        excludedSubjectIds,
        items: previewDays.flatMap((day) =>
          day.topics.map((topic, order) => ({
            topicId: topic.id,
            scheduledDate: day.date.toISOString(),
            estimatedMinutes: topic.estimatedMinutes,
            order,
          })),
        ),
      });

      if (!result.ok) {
        setNotice(result.message ?? "Program kaydedilemedi.");
        return;
      }

      setEditingPlanId(undefined);
      setEditMode(false);
      setNotice(
        "Program kaydedildi. Kayıtlı programlar bölümünden takip edebilirsin.",
      );
      router.refresh();
    });
  }

  function hydratePlan(plan: SavedStudyPlan, asCopy = false) {
    const topicMap = new Map(topics.map((topic) => [topic.id, topic]));
    const grouped = new Map<string, DayPlan>();

    for (const item of plan.items) {
      if (!item.topicId) continue;
      const topic = topicMap.get(item.topicId);
      if (!topic) continue;
      const key = item.scheduledDate.slice(0, 10);
      const existing = grouped.get(key) ?? {
        dayIndex: grouped.size,
        date: new Date(item.scheduledDate),
        topics: [],
        totalMinutes: 0,
      };
      existing.topics.push({
        ...topic,
        estimatedMinutes: item.estimatedMinutes,
      });
      existing.totalMinutes += item.estimatedMinutes;
      grouped.set(key, existing);
    }

    const modes = Object.fromEntries(
      subjects.map((subject) => [subject.id, "normal"]),
    );
    for (const subjectId of plan.focusSubjectIds) modes[subjectId] = "focus";
    for (const subjectId of plan.excludedSubjectIds)
      modes[subjectId] = "exclude";

    setSubjectModes(modes as Record<string, SubjectStudyMode>);
    setStrategy(normalizeStrategy(plan.strategy));
    setMinutes(plan.dailyMinutes);
    setPlanDays(plan.dayCount);
    setStartDate(plan.startDate.slice(0, 10));
    setIncludeStudyTopics(plan.includeStudyTopics);
    setIncludePracticeExams(plan.includePracticeExams);
    setPlanName(asCopy ? `${plan.name} - Kopya` : plan.name);
    setEditingPlanId(asCopy ? undefined : plan.id);
    setManualDays(recalculateDays([...grouped.values()]));
    setEditMode(true);
    setView("builder");
    setNotice(
      asCopy
        ? "Program kopyalandı. Düzenleyip yeni bir program olarak kaydedebilirsin."
        : "Kayıtlı program düzenleme modunda açıldı.",
    );
  }

  function handleDelete(planId: string) {
    if (!window.confirm("Bu programı silmek istediğine emin misin?")) return;
    startTransition(async () => {
      await deleteStudyPlan(planId);
      router.refresh();
    });
  }

  function handleStoredItemToggle(itemId: string, completed: boolean) {
    startTransition(async () => {
      await updateStudyPlanItem(itemId, { completed });
      router.refresh();
    });
  }

  if (topics.length === 0) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-6 py-12 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-xl bg-white text-emerald-700 ring-1 ring-emerald-200">
          <CheckCircle2 className="size-6" />
        </span>
        <h2 className="mt-4 text-lg font-semibold text-slate-950">
          Tüm konular tamamlandı
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-600">
          Yeni program oluşturulabilecek tamamlanmamış konu kalmadı. Deneme ve
          tekrar programları için ileride ayrı bir plan türü ekleyebiliriz.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Program özeti"
      >
        <MetricCard
          label="Günlük kapasite"
          value={formatMinutes(minutes)}
          detail="Program bazında değiştirilebilir"
          icon={Clock3}
          tone="blue"
        />
        <MetricCard
          label="Programa açık ders"
          value={String(activeSubjects)}
          detail={`${focusSubjectIds.length} ders öncelikli`}
          icon={BookOpen}
          tone="violet"
        />
        <MetricCard
          label="Kalan konu"
          value={String(topics.length)}
          detail="Tamamlananlar otomatik elendi"
          icon={Target}
          tone="amber"
        />
        <MetricCard
          label="Kayıtlı program"
          value={String(savedPlans.length)}
          detail="İstediğin kadar oluşturabilirsin"
          icon={Layers3}
          tone="emerald"
        />
      </section>

      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <nav
          className="inline-flex w-fit rounded-lg bg-slate-100 p-1"
          aria-label="Program görünümü"
        >
          <button
            type="button"
            onClick={() => setView("builder")}
            className={cn(
              "rounded-md px-3.5 py-1.5 text-sm font-medium transition",
              view === "builder"
                ? "bg-white text-slate-950 shadow-sm"
                : "text-slate-500 hover:text-slate-800",
            )}
          >
            Program oluştur
          </button>
          <button
            type="button"
            onClick={() => setView("plans")}
            className={cn(
              "rounded-md px-3.5 py-1.5 text-sm font-medium transition",
              view === "plans"
                ? "bg-white text-slate-950 shadow-sm"
                : "text-slate-500 hover:text-slate-800",
            )}
          >
            Kayıtlı programlar
            {savedPlans.length > 0 && (
              <span className="ml-1.5 text-xs text-slate-400">
                {savedPlans.length}
              </span>
            )}
          </button>
        </nav>

        <button
          type="button"
          onClick={beginDailyPlan}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-3.5 text-sm font-medium text-[color:var(--app-accent-foreground)] transition hover:brightness-95"
        >
          <Plus className="size-4" />
          Yeni günlük program
        </button>
      </div>

      {view === "builder" ? (
        <div className="grid items-start gap-5 xl:grid-cols-[350px_minmax(0,1fr)]">
          <aside className="overflow-hidden rounded-xl border border-slate-200/80 bg-white xl:sticky xl:top-5">
            <div className="border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-[color:var(--app-accent-strong)]" />
                <h2 className="text-sm font-semibold text-slate-950">
                  Program ayarları
                </h2>
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Seçimlerini değiştirerek planı anında yeniden şekillendir.
              </p>
            </div>

            <div className="max-h-[calc(100vh-190px)] space-y-6 overflow-y-auto p-5">
              <fieldset>
                <legend className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                  Program süresi
                </legend>
                <div className="mt-3 flex flex-nowrap items-center gap-1.5">
                  {DAY_OPTIONS.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => updateDayCount(day)}
                      className={cn(
                        "h-9 flex-1 rounded-lg border px-2 text-xs font-semibold transition",
                        planDays === day
                          ? "border-[color:var(--app-accent)] bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50",
                      )}
                    >
                      {day} gün
                    </button>
                  ))}
                  <label className="flex h-9 min-w-28 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5">
                    <span className="text-xs font-semibold text-slate-500">
                      Özel
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={planDays}
                      onChange={(event) =>
                        updateDayCount(Number(event.target.value))
                      }
                      className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-900 outline-none"
                      aria-label="Özel program günü"
                    />
                  </label>
                </div>
              </fieldset>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-medium text-slate-600">
                  Başlangıç
                  <input
                    type="date"
                    value={startDate}
                    onChange={(event) => {
                      setStartDate(event.target.value);
                      invalidateManualDraft();
                    }}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm text-slate-900 outline-none focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-border)]"
                  />
                </label>
                <label className="text-xs font-medium text-slate-600">
                  Günlük süre
                  <input
                    type="number"
                    min={0.5}
                    max={12}
                    step={0.25}
                    value={Math.round((minutes / 60) * 100) / 100}
                    onChange={(event) =>
                      updateDailyMinutes(Number(event.target.value) * 60)
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-border)]"
                  />
                </label>
              </div>

              <fieldset>
                <legend className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                  Çalışma stratejisi
                </legend>
                <div className="mt-3 space-y-2">
                  {STRATEGIES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => {
                        setStrategy(item.value);
                        invalidateManualDraft();
                      }}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-lg border p-3 text-left transition",
                        strategy === item.value
                          ? "border-[color:var(--app-accent)] bg-[color:var(--app-accent-soft)]"
                          : "border-slate-200 hover:bg-slate-50",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border",
                          strategy === item.value
                            ? "border-[color:var(--app-accent)] bg-[color:var(--app-accent)] text-[color:var(--app-accent-foreground)]"
                            : "border-slate-300",
                        )}
                      >
                        {strategy === item.value && (
                          <Check className="size-2.5" />
                        )}
                      </span>
                      <span>
                        <span className="block text-xs font-semibold text-slate-800">
                          {item.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">
                          {item.description}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <div>
                <div className="flex items-end justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                    Ders ağırlıkları
                  </p>
                  <span className="text-[11px] text-slate-400">
                    {subjects.length} aktif ders
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {subjects.map((subject) => {
                    const mode = subjectModes[subject.id] ?? "normal";
                    return (
                      <div
                        key={subject.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "text-[10px] font-bold",
                                subject.examType === "TYT"
                                  ? "text-[color:var(--app-accent-strong)]"
                                  : "text-[color:var(--app-accent-strong)]",
                              )}
                            >
                              {subject.examType}
                            </span>
                            <span className="truncate text-xs font-semibold text-slate-800">
                              {subject.name}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {subject.remainingTopics} konu kaldı
                          </p>
                        </div>
                        <select
                          aria-label={`${subject.name} çalışma ağırlığı`}
                          value={mode}
                          onChange={(event) =>
                            updateSubjectMode(
                              subject.id,
                              event.target.value as SubjectStudyMode,
                            )
                          }
                          className={cn(
                            "h-8 rounded-md border px-2 text-[11px] font-semibold outline-none",
                            mode === "focus"
                              ? "border-amber-200 bg-amber-50 text-[color:var(--app-accent-strong)]"
                              : mode === "exclude"
                                ? "border-slate-200 bg-slate-100 text-slate-500"
                                : "border-slate-200 bg-white text-slate-600",
                          )}
                        >
                          <option value="focus">Ağırlık ver</option>
                          <option value="normal">Normal</option>
                          <option value="exclude">Şimdilik çıkar</option>
                        </select>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-[11px] leading-4 text-emerald-800">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
                  Tüm konuları biten dersler bu listede ve yeni programlarda
                  gösterilmez.
                </div>
              </div>
            </div>
          </aside>

          <main className="min-w-0 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
            <div className="border-b border-slate-200 p-4 sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="plan-name"
                    className="text-xs font-medium text-slate-500"
                  >
                    Program adı
                  </label>
                  <input
                    id="plan-name"
                    value={planName}
                    onChange={(event) => setPlanName(event.target.value)}
                    className="mt-1 block w-full max-w-lg border-0 bg-transparent p-0 text-lg font-semibold tracking-[-0.02em] text-slate-950 outline-none placeholder:text-slate-300"
                    placeholder="Programına bir ad ver"
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{previewDays.length} gün</span>
                    <span className="text-slate-300">·</span>
                    <span>{previewTopics} çalışma oturumu</span>
                    <span className="text-slate-300">·</span>
                    <span>{formatMinutes(previewMinutes)} toplam</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setEditMode((current) => !current)}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition",
                      editMode
                        ? "border-[color:var(--app-accent)] bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    {editMode ? (
                      <X className="size-3.5" />
                    ) : (
                      <Edit3 className="size-3.5" />
                    )}
                    {editMode
                      ? "Otomatik programa don"
                      : "Kendi özel programını oluştur"}
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={isPending || (previewTopics === 0 && !includePracticeExams)}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-3.5 text-xs font-semibold text-[color:var(--app-accent-foreground)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Save className="size-3.5" />
                    {editingPlanId
                      ? "Değişiklikleri kaydet"
                      : "Programı kaydet"}
                  </button>
                </div>
              </div>

              {notice && (
                <div className="mt-4 flex items-start gap-2 rounded-lg bg-[color:var(--app-accent-soft)] px-3 py-2.5 text-xs leading-5 text-[color:var(--app-accent-strong)]">
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                  {notice}
                </div>
              )}
            </div>

            {previewDays.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <span className="mx-auto grid size-11 place-items-center rounded-xl bg-slate-100 text-slate-500">
                  <ListChecks className="size-5" />
                </span>
                <h3 className="mt-4 text-sm font-semibold text-slate-900">
                  Programa eklenecek konu kalmadı
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">
                  En az bir dersi “Normal” veya “Ağırlık ver” olarak seçerek
                  tekrar dene.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {previewDays.map((day) => {
                  const fillRate = Math.round(
                    (day.totalMinutes / minutes) * 100,
                  );
                  return (
                    <article
                      key={`${day.dayIndex}-${day.date.toISOString()}`}
                      className="grid sm:grid-cols-[118px_minmax(0,1fr)]"
                    >
                      <div className="border-b border-slate-100 bg-slate-50/70 p-4 sm:border-b-0 sm:border-r sm:p-5">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                          {day.dayIndex + 1}. gün
                        </p>
                        <p className="mt-1.5 text-sm font-semibold capitalize text-slate-900">
                          {formatShortDate(day.date)}
                        </p>
                        <p className="mt-0.5 text-xs capitalize text-slate-500">
                          {new Date(day.date).toLocaleDateString("tr-TR", {
                            weekday: "long",
                          })}
                        </p>
                        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              fillRate > 100 ? "bg-rose-500" : "bg-[color:var(--app-accent)]",
                            )}
                            style={{ width: `${Math.min(100, fillRate)}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-slate-500">
                          {formatMinutes(day.totalMinutes)}
                        </p>
                      </div>

                      <div className="p-3 sm:p-4">
                        <div className="divide-y divide-slate-100">
                          {day.topics.map((topic) => (
                            <div
                              key={topic.id}
                              className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between"
                            >
                              <div className="flex min-w-0 items-start gap-3">
                                <span
                                  className={cn(
                                    "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg text-xs font-bold",
                                    topic.examType === "TYT"
                                      ? "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                                      : "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]",
                                  )}
                                >
                                  {topic.examType}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-medium text-slate-500">
                                    {topic.subjectName}
                                  </p>
                                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                                    {topic.name}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-2 pl-11 lg:justify-end lg:pl-0">
                                {editMode ? (
                                  <>
                                    <div className="inline-flex items-center rounded-md border border-slate-200">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          changeTopicDuration(
                                            day.dayIndex,
                                            topic.id,
                                            -10,
                                          )
                                        }
                                        className="grid size-8 place-items-center text-slate-500 hover:bg-slate-50"
                                        aria-label={`${topic.name} süresini azalt`}
                                      >
                                        <Minus className="size-3.5" />
                                      </button>
                                      <span className="min-w-14 border-x border-slate-200 px-2 text-center text-xs font-medium text-slate-600">
                                        {topic.estimatedMinutes} dk
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          changeTopicDuration(
                                            day.dayIndex,
                                            topic.id,
                                            10,
                                          )
                                        }
                                        className="grid size-8 place-items-center text-slate-500 hover:bg-slate-50"
                                        aria-label={`${topic.name} süresini artır`}
                                      >
                                        <Plus className="size-3.5" />
                                      </button>
                                    </div>
                                    {day.dayIndex < previewDays.length - 1 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          moveTopic(day.dayIndex, topic.id)
                                        }
                                        className="grid size-8 place-items-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50"
                                        aria-label={`${topic.name} konusunu sonraki güne taşı`}
                                      >
                                        <MoveRight className="size-3.5" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        removeTopic(day.dayIndex, topic.id)
                                      }
                                      className="grid size-8 place-items-center rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50"
                                      aria-label={`${topic.name} konusunu programdan çıkar`}
                                    >
                                      <Trash2 className="size-3.5" />
                                    </button>
                                  </>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                                    <Clock3 className="size-3.5" />
                                    {topic.estimatedMinutes} dk
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      ) : (
        <section>
          {savedPlans.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-xl bg-slate-100 text-slate-500">
                <CalendarDays className="size-5" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Henüz kayıtlı programın yok
              </h2>
              <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">
                Tek günlük veya çok günlük ilk programını oluşturup daha sonra
                buradan düzenleyebilirsin.
              </p>
              <button
                type="button"
                onClick={beginDailyPlan}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-4 text-sm font-medium text-[color:var(--app-accent-foreground)]"
              >
                İlk programı oluştur
                <ArrowRight className="size-4" />
              </button>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {savedPlans.map((plan) => {
                const completed = plan.items.filter(
                  (item) => item.completed,
                ).length;
                const progress = plan.items.length
                  ? Math.round((completed / plan.items.length) * 100)
                  : 0;
                const subjectCount = new Set(
                  plan.items.map((item) => item.subjectName),
                ).size;
                const dayOffset = daysBetween(plan.startDate);
                const currentPlanDay = dayOffset + 1;
                const planDayLabel =
                  dayOffset < 0
                    ? "Henuz baslamadi"
                    : dayOffset >= plan.dayCount
                      ? "Eski program"
                      : `${currentPlanDay}. gun`;

                return (
                  <article
                    key={plan.id}
                    className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                  >
                    <div className="border-b border-slate-100 p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              Aktif
                            </span>
                            <span className="text-xs text-slate-400">
                              {formatShortDate(plan.startDate)} başlangıç
                            </span>
                          </div>
                          <h2 className="mt-2.5 text-base font-semibold text-slate-950">
                            {plan.name}
                          </h2>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                              {planDayLabel}
                            </span>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                              {formatShortDate(plan.createdAt)} olusturuldu
                            </span>
                            {plan.includeStudyTopics && (
                              <span className="rounded-md bg-[color:var(--app-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[color:var(--app-accent-strong)]">
                                Konu
                              </span>
                            )}
                            {plan.includePracticeExams && (
                              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-[color:var(--app-accent-strong)]">
                                Deneme
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(plan.id)}
                          disabled={isPending}
                          className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`${plan.name} programını sil`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div>
                          <p className="text-[11px] text-slate-400">Süre</p>
                          <p className="mt-1 text-xs font-semibold text-slate-700">
                            {plan.dayCount} gün
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400">Gunluk</p>
                          <p className="mt-1 text-xs font-semibold text-slate-700">
                            {formatMinutes(plan.dailyMinutes)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400">Ders</p>
                          <p className="mt-1 text-xs font-semibold text-slate-700">
                            {subjectCount} ders
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400">Oturum</p>
                          <p className="mt-1 text-xs font-semibold text-slate-700">
                            {plan.items.length} konu
                          </p>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-500">
                            Tamamlanma
                          </span>
                          <span className="font-semibold text-slate-700">
                            %{progress}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto px-5">
                      {plan.items.slice(0, 12).map((item) => (
                        <label
                          key={item.id}
                          className="flex cursor-pointer items-start gap-3 py-3"
                        >
                          <input
                            type="checkbox"
                            checked={item.completed}
                            onChange={(event) =>
                              handleStoredItemToggle(
                                item.id,
                                event.target.checked,
                              )
                            }
                            disabled={isPending}
                            className="mt-0.5 size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="min-w-0 flex-1">
                            <span
                              className={cn(
                                "block truncate text-sm font-medium",
                                item.completed
                                  ? "text-slate-400 line-through"
                                  : "text-slate-800",
                              )}
                            >
                              {item.topicName}
                            </span>
                            <span className="mt-0.5 block text-xs text-slate-400">
                              {formatShortDate(item.scheduledDate)} ·{" "}
                              {item.subjectName} · {item.estimatedMinutes} dk
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/50 p-4">
                      <button
                        type="button"
                        onClick={() => hydratePlan(plan)}
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <Edit3 className="size-3.5" />
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => hydratePlan(plan, true)}
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <Copy className="size-3.5" />
                        Kopyala
                      </button>
                      <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-slate-400">
                        <Flame className="size-3.5" />
                        {completed}/{plan.items.length} tamamlandı
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
