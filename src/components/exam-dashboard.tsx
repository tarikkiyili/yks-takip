"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { ExamDifficulty, ExamTrack, ExamType } from "@prisma/client";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Edit3,
  FilePlus2,
  Gauge,
  Minus,
  Search,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { PracticeExamRecord } from "@/lib/exams";
import { deletePracticeExam, savePracticeExam } from "@/lib/actions/exams";
import { examDurationMinutes } from "@/lib/exam-duration";

type ExamFilter = "ALL" | ExamType;

interface SectionDefinition {
  key: string;
  name: string;
  maxQuestions: number;
}

interface SectionFormValue {
  correct: string;
  wrong: string;
}

interface ExamFormState {
  id?: string;
  name: string;
  examType: ExamType;
  examDate: string;
  difficulty: ExamDifficulty;
  notes: string;
  sections: Record<string, SectionFormValue>;
}

const TYT_SECTIONS: SectionDefinition[] = [
  { key: "turkce", name: "Türkçe", maxQuestions: 40 },
  { key: "sosyal", name: "Sosyal Bilimler", maxQuestions: 20 },
  { key: "tyt_matematik", name: "Matematik", maxQuestions: 40 },
  { key: "fen", name: "Fen Bilimleri", maxQuestions: 20 },
];

const AYT_SECTIONS: SectionDefinition[] = [
  { key: "ayt_matematik", name: "AYT Matematik", maxQuestions: 40 },
  { key: "fizik", name: "Fizik", maxQuestions: 14 },
  { key: "kimya", name: "Kimya", maxQuestions: 13 },
  { key: "biyoloji", name: "Biyoloji", maxQuestions: 13 },
  { key: "edebiyat", name: "Türk Dili ve Edebiyatı", maxQuestions: 24 },
  { key: "tarih", name: "Tarih-1", maxQuestions: 10 },
  { key: "cografya", name: "Coğrafya-1", maxQuestions: 6 },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function localDateInput(date = new Date()) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function sectionDefinitions(examType: ExamType, examTrack: ExamTrack) {
  if (examType === "TYT") return TYT_SECTIONS;

  const allowedByTrack: Record<ExamTrack, string[]> = {
    SAYISAL: ["ayt_matematik", "fizik", "kimya", "biyoloji"],
    ESIT_AGIRLIK: ["ayt_matematik", "edebiyat", "tarih", "cografya"],
    SOZEL: ["edebiyat", "tarih", "cografya"],
    DIL: [],
  };

  const allowed = new Set(allowedByTrack[examTrack]);
  return AYT_SECTIONS.filter((section) => allowed.has(section.key));
}

function emptySections(examType: ExamType, examTrack: ExamTrack) {
  return Object.fromEntries(
    sectionDefinitions(examType, examTrack).map((section) => [
      section.key,
      { correct: "", wrong: "" },
    ]),
  );
}

function initialForm(
  examTrack: ExamTrack,
  examType: ExamType = "TYT",
): ExamFormState {
  return {
    name: "",
    examType,
    examDate: localDateInput(),
    difficulty: "MEDIUM",
    notes: "",
    sections: emptySections(examType, examTrack),
  };
}

function examFormState(
  examTrack: ExamTrack,
  initialValue?: PracticeExamRecord,
): ExamFormState {
  if (!initialValue) return initialForm(examTrack);

  const sections = emptySections(initialValue.examType, examTrack);
  for (const section of initialValue.sections) {
    if (!(section.sectionKey in sections)) continue;
    sections[section.sectionKey] = {
      correct: String(section.correct),
      wrong: String(section.wrong),
    };
  }

  return {
    id: initialValue.id,
    name: initialValue.name,
    examType: initialValue.examType,
    examDate: initialValue.examDate.slice(0, 10),
    difficulty: initialValue.difficulty,
    notes: initialValue.notes ?? "",
    sections,
  };
}

function serializeExamForm(form: ExamFormState) {
  return JSON.stringify({
    ...form,
    name: form.name.trim(),
    notes: form.notes.trim(),
  });
}

function numberValue(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0;
}

function calculateNet(correct: number, wrong: number) {
  return Math.round((correct - wrong / 4) * 100) / 100;
}

function formatNet(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function difficultyLabel(value: ExamDifficulty) {
  if (value === "EASY") return "Kolay";
  if (value === "HARD") return "Zor";
  return "Orta";
}

function average(values: number[]) {
  if (values.length === 0) return 0;
  return values.reduce((total, value) => total + value, 0) / values.length;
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
  tone: "blue" | "violet" | "emerald" | "amber" | "slate";
}) {
  const tones = {
    blue: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    violet: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    emerald: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    amber: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    slate: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
  };

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-slate-500">{label}</p>
          <p className="mt-2 truncate text-2xl font-semibold tracking-[-0.04em] text-slate-950">
            {value}
          </p>
          <p className="mt-1 truncate text-xs text-slate-500">{detail}</p>
        </div>
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-lg ring-1",
            tones[tone],
          )}
        >
          <Icon className="size-4" strokeWidth={1.9} />
        </span>
      </div>
    </div>
  );
}

function TrendChart({ exams }: { exams: PracticeExamRecord[] }) {
  const points = [...exams].slice(0, 10).reverse();
  if (points.length < 2) {
    return (
      <div className="grid h-52 place-items-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-6 text-center">
        <div>
          <TrendingUp className="mx-auto size-5 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            Trend için bir kayıt daha gerekli
          </p>
          <p className="mt-1 text-xs text-slate-500">
            En az iki deneme eklediğinde net değişimini burada göreceksin.
          </p>
        </div>
      </div>
    );
  }

  const values = points.map((exam) => exam.totalNet);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const coordinates = points.map((exam, index) => ({
    exam,
    x: 28 + (index * 544) / Math.max(1, points.length - 1),
    y: 132 - ((exam.totalNet - min) / range) * 92,
  }));
  const polyline = coordinates
    .map((point) => `${point.x},${point.y}`)
    .join(" ");

  return (
    <div>
      <svg
        viewBox="0 0 600 165"
        className="h-52 w-full"
        role="img"
        aria-label="Son denemelerde toplam net gelişimi"
      >
        {[40, 86, 132].map((y) => (
          <line
            key={y}
            x1="28"
            x2="572"
            y1={y}
            y2={y}
            stroke="currentColor"
            className="text-slate-100"
            strokeWidth="1"
          />
        ))}
        <polyline
          points={polyline}
          fill="none"
          stroke="currentColor"
          className="text-[color:var(--app-accent-strong)]"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coordinates.map((point) => (
          <g key={point.exam.id}>
            <circle
              cx={point.x}
              cy={point.y}
              r="5"
              className="fill-white stroke-[color:var(--app-accent)]"
              strokeWidth="3"
            />
            <text
              x={point.x}
              y={Math.max(16, point.y - 11)}
              textAnchor="middle"
              className="fill-slate-600 text-[10px] font-semibold"
            >
              {formatNet(point.exam.totalNet)}
            </text>
          </g>
        ))}
      </svg>
      <div className="flex justify-between gap-3 px-1 text-[11px] text-slate-400">
        <span>{formatDate(points[0].examDate)}</span>
        <span>{formatDate(points.at(-1)!.examDate)}</span>
      </div>
    </div>
  );
}

function ExamForm({
  initialValue,
  examTrack,
  onClose,
}: {
  initialValue?: PracticeExamRecord;
  examTrack: ExamTrack;
  onClose: () => void;
}) {
  const [initialFormState] = useState(() =>
    examFormState(examTrack, initialValue),
  );
  const [form, setForm] = useState<ExamFormState>(initialFormState);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const definitions = sectionDefinitions(form.examType, examTrack);
  const formIsDirty =
    serializeExamForm(form) !== serializeExamForm(initialFormState);

  const sectionNets = definitions.map((definition) => {
    const value = form.sections[definition.key] ?? {
      correct: "",
      wrong: "",
    };
    return calculateNet(numberValue(value.correct), numberValue(value.wrong));
  });
  const totalNet = sectionNets.reduce((total, value) => total + value, 0);

  function changeExamType(examType: ExamType) {
    setForm((current) => ({
      ...current,
      examType,
      sections: emptySections(examType, examTrack),
    }));
    setError("");
  }

  function updateSection(
    sectionKey: string,
    field: keyof SectionFormValue,
    value: string,
  ) {
    if (value && (!/^\d+$/.test(value) || Number(value) > 100)) return;
    setForm((current) => ({
      ...current,
      sections: {
        ...current.sections,
        [sectionKey]: {
          ...(current.sections[sectionKey] ?? {
            correct: "",
            wrong: "",
          }),
          [field]: value,
        },
      },
    }));
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (!form.name.trim()) {
      setError("Deneme adını yazmalısın.");
      return;
    }

    for (const definition of definitions) {
      const value = form.sections[definition.key];
      const total =
        numberValue(value?.correct ?? "") + numberValue(value?.wrong ?? "");
      if (total > definition.maxQuestions) {
        setError(
          `${definition.name} için doğru ve yanlış toplamı ${definition.maxQuestions} soruyu aşamaz.`,
        );
        return;
      }
    }

    startTransition(async () => {
      try {
        const result = await savePracticeExam({
          id: form.id,
          name: form.name,
          examType: form.examType,
          examDate: form.examDate,
          durationMinutes: examDurationMinutes(form.examType),
          difficulty: form.difficulty,
          notes: form.notes,
          sections: definitions.map((definition, order) => {
            const value = form.sections[definition.key];
            const correct = numberValue(value?.correct ?? "");
            const wrong = numberValue(value?.wrong ?? "");
            return {
              sectionKey: definition.key,
              sectionName: definition.name,
              correct,
              wrong,
              blank: Math.max(0, definition.maxQuestions - correct - wrong),
              order,
            };
          }),
        });

        if (!result.ok) {
          setError(result.message ?? "Deneme kaydedilemedi.");
          return;
        }

        onClose();
        router.refresh();
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : "Deneme kaydedilemedi.",
        );
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-3 backdrop-blur-[2px] sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !formIsDirty) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exam-form-title"
        className="mx-auto my-3 max-w-5xl overflow-hidden rounded-xl bg-white shadow-2xl shadow-slate-950/20 sm:my-8"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[color:var(--app-accent-strong)]">
              {form.id ? "Denemeyi düzenle" : "Yeni sonuç"}
            </p>
            <h2
              id="exam-form-title"
              className="mt-1 text-lg font-semibold text-slate-950"
            >
              Deneme sonucunu kaydet
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100"
            aria-label="Formu kapat"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="space-y-5">
              <fieldset>
                <legend className="text-sm font-semibold text-slate-800">
                  Sınav türü
                </legend>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(["TYT", "AYT"] as const).map((examType) => (
                    <button
                      key={examType}
                      type="button"
                      onClick={() => changeExamType(examType)}
                      className={cn(
                        "flex h-11 items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition",
                        form.examType === examType
                          ? examType === "TYT"
                            ? "border-[color:var(--app-accent)] bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                            : "border-[color:var(--app-accent)] bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50",
                      )}
                    >
                      {form.examType === examType && (
                        <Check className="size-4" />
                      )}
                      {examType}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="block text-sm font-medium text-slate-700">
                Deneme adı
                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  maxLength={100}
                  placeholder="Örn. Türkiye Geneli TYT 4"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-border)]"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Tarih
                <input
                  type="date"
                  value={form.examDate}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      examDate: event.target.value,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm text-slate-900 outline-none focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-border)]"
                />
              </label>

              <fieldset>
                <legend className="text-sm font-medium text-slate-700">
                  Zorluk
                </legend>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {(
                    [
                      ["EASY", "Kolay"],
                      ["MEDIUM", "Orta"],
                      ["HARD", "Zor"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          difficulty: value,
                        }))
                      }
                      className={cn(
                        "h-10 rounded-lg border text-sm font-semibold transition",
                        form.difficulty === value
                          ? "border-[color:var(--app-accent)] bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="block text-sm font-medium text-slate-700">
                Notlar
                <textarea
                  value={form.notes}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      notes: event.target.value,
                    }))
                  }
                  maxLength={1000}
                  rows={5}
                  placeholder="Süre yönetimi, dikkat hataları, tekrar edilecek konular..."
                  className="mt-1.5 w-full resize-none rounded-lg border border-slate-200 px-3 py-2.5 text-sm leading-5 text-slate-900 outline-none placeholder:text-slate-400 focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-border)]"
                />
                <span className="mt-1 block text-right text-[11px] text-slate-400">
                  {form.notes.length}/1000
                </span>
              </label>
            </div>

            <div>
              <div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-800">
                    Ders sonuçları
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {form.examType === "AYT"
                      ? "AYT dersleri seçili sınav alanına göre gösterilir."
                      : "Her ders için doğru ve yanlış sayılarını gir."}
                  </p>
                </div>
              </div>

              <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                <div className="hidden grid-cols-[minmax(130px,1fr)_74px_74px_74px_74px] gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400 sm:grid">
                  <span>Ders</span>
                  <span className="text-center">Doğru</span>
                  <span className="text-center">Yanlış</span>
                  <span className="text-center">Boş</span>
                  <span className="text-right">Net</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {definitions.map((definition, index) => {
                    const value = form.sections[definition.key] ?? {
                      correct: "",
                      wrong: "",
                    };
                    const rowNet = sectionNets[index];
                    const rowTotal =
                      numberValue(value.correct) + numberValue(value.wrong);
                    const blank = Math.max(
                      0,
                      definition.maxQuestions - rowTotal,
                    );
                    const invalid = rowTotal > definition.maxQuestions;

                    return (
                      <div
                        key={definition.key}
                        className={cn(
                          "grid gap-2 px-3 py-3 sm:grid-cols-[minmax(130px,1fr)_74px_74px_74px_74px] sm:items-center",
                          invalid && "bg-rose-50/70",
                        )}
                      >
                        <div>
                          <span className="text-sm font-medium text-slate-800">
                            {definition.name}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:contents">
                          {(["correct", "wrong"] as const).map(
                            (field) => (
                              <label key={field}>
                                <span className="mb-1 block text-center text-[10px] uppercase text-slate-400 sm:hidden">
                                  {field === "correct"
                                    ? "D"
                                    : "Y"}
                                </span>
                                <input
                                  inputMode="numeric"
                                  value={value[field]}
                                  onChange={(event) =>
                                    updateSection(
                                      definition.key,
                                      field,
                                      event.target.value,
                                    )
                                  }
                                  placeholder="0"
                                  aria-label={`${definition.name} ${field}`}
                                  className={cn(
                                    "h-9 w-full rounded-md border px-2 text-center text-sm font-medium outline-none focus:ring-2",
                                    invalid
                                      ? "border-rose-300 focus:border-rose-400 focus:ring-rose-100"
                                      : "border-slate-200 focus:border-[color:var(--app-accent)] focus:ring-[color:var(--app-border)]",
                                  )}
                                />
                              </label>
                            ),
                          )}
                          <div className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50 px-2 py-2 text-sm font-semibold text-slate-500 sm:h-9 sm:justify-center sm:bg-transparent sm:px-0 sm:py-0">
                            <span className="text-[10px] uppercase text-slate-400 sm:hidden">
                              B
                            </span>
                            {blank}
                          </div>
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-100 pt-2 sm:block sm:border-0 sm:pt-0 sm:text-right">
                          <span className="text-xs text-slate-400 sm:hidden">
                            Ders neti
                          </span>
                          <span className="text-sm font-semibold text-slate-800">
                            {formatNet(rowNet)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] px-4 py-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  Toplam net
                </p>
                <p className="mt-1 text-4xl font-semibold tracking-[-0.04em] text-[color:var(--app-accent-strong)]">
                  {formatNet(totalNet)}
                </p>
              </div>
            </div>
          </div>

          <div className="sticky bottom-0 flex flex-col gap-3 border-t border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              {error ? (
                <p className="flex items-start gap-2 text-sm text-rose-600">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  {error}
                </p>
              ) : (
                <p className="text-xs text-slate-500" />
              )}
            </div>
            <div className="flex gap-2 sm:shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="h-10 flex-1 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-600 transition hover:bg-slate-50 sm:flex-none"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-4 text-sm font-semibold text-[color:var(--app-accent-foreground)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
              >
                {isPending
                  ? "Kaydediliyor..."
                  : form.id
                    ? "Değişiklikleri kaydet"
                    : "Denemeyi kaydet"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ExamDashboard({
  exams,
  examTrack,
}: {
  exams: PracticeExamRecord[];
  examTrack: ExamTrack;
}) {
  const [filter, setFilter] = useState<ExamFilter>("ALL");
  const [query, setQuery] = useState("");
  const [expandedExamId, setExpandedExamId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const searchParams = useSearchParams();
  const modal = searchParams.get("modal");
  const modalExamId = searchParams.get("id");
  const formExam =
    modal === "new"
      ? null
      : modal === "edit" && modalExamId
        ? (exams.find((exam) => exam.id === modalExamId) ?? undefined)
        : undefined;

  const filteredExams = useMemo(
    () => exams.filter((exam) => filter === "ALL" || exam.examType === filter),
    [exams, filter],
  );
  const visibleExams = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("tr-TR");
    if (!normalized) return filteredExams;
    return filteredExams.filter(
      (exam) =>
        exam.name.toLocaleLowerCase("tr-TR").includes(normalized) ||
        exam.notes?.toLocaleLowerCase("tr-TR").includes(normalized),
    );
  }, [filteredExams, query]);

  const lastExam = filteredExams[0];
  const bestExam = filteredExams.reduce<PracticeExamRecord | undefined>(
    (best, exam) => (!best || exam.totalNet > best.totalNet ? exam : best),
    undefined,
  );
  const averageNet = average(filteredExams.map((exam) => exam.totalNet));
  const lastFiveAverage = average(
    filteredExams.slice(0, 5).map((exam) => exam.totalNet),
  );
  const change =
    filteredExams.length > 1
      ? filteredExams[0].totalNet - filteredExams[1].totalNet
      : 0;

  const sectionAnalysis = useMemo(() => {
    const sectionMap = new Map<
      string,
      { name: string; total: number; count: number }
    >();
    for (const exam of filteredExams) {
      for (const section of exam.sections) {
        const current = sectionMap.get(section.sectionKey) ?? {
          name: section.sectionName,
          total: 0,
          count: 0,
        };
        current.total += section.net;
        current.count += 1;
        sectionMap.set(section.sectionKey, current);
      }
    }
    return [...sectionMap.values()]
      .map((section) => ({
        ...section,
        average: section.total / section.count,
      }))
      .sort((a, b) => b.average - a.average);
  }, [filteredExams]);
  const strongest = sectionAnalysis[0];
  const weakest = sectionAnalysis.at(-1);
  const maxSectionAverage = Math.max(
    1,
    ...sectionAnalysis.map((section) => section.average),
  );

  function openCreate() {
    router.push("/denemeler?modal=new", { scroll: false });
  }

  function openEdit(examId: string) {
    router.push(`/denemeler?modal=edit&id=${examId}`, { scroll: false });
  }

  function closeModal() {
    router.replace("/denemeler", { scroll: false });
  }

  function handleDelete(exam: PracticeExamRecord) {
    if (!window.confirm(`“${exam.name}” kaydını silmek istediğine emin misin?`))
      return;
    startTransition(async () => {
      await deletePracticeExam(exam.id);
      router.refresh();
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-7 pb-10">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>Akademik Takip</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-700">Denemeler</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-[28px]">
            Deneme performansın
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">
            TYT ve AYT sonuçlarını kaydet, net değişimini izle ve sonraki
            çalışman için güçlü ve zayıf alanlarını belirle.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-4 text-sm font-semibold text-[color:var(--app-accent-foreground)] shadow-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent)] focus-visible:ring-offset-2"
        >
          <FilePlus2 className="size-4" />
          Yeni deneme ekle
        </button>
      </header>

      <section
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
        aria-label="Deneme özeti"
      >
        <MetricCard
          label="Toplam deneme"
          value={String(filteredExams.length)}
          detail={
            filter === "ALL"
              ? `${exams.filter((exam) => exam.examType === "TYT").length} TYT · ${exams.filter((exam) => exam.examType === "AYT").length} AYT`
              : `${filter} kayıtları`
          }
          icon={BarChart3}
          tone="slate"
        />
        <MetricCard
          label="Son deneme"
          value={lastExam ? formatNet(lastExam.totalNet) : "—"}
          detail={lastExam?.name ?? "Henüz sonuç yok"}
          icon={Gauge}
          tone="blue"
        />
        <MetricCard
          label="En iyi net"
          value={bestExam ? formatNet(bestExam.totalNet) : "—"}
          detail={bestExam?.name ?? "Henüz sonuç yok"}
          icon={Award}
          tone="amber"
        />
        <MetricCard
          label="Ortalama net"
          value={filteredExams.length ? formatNet(averageNet) : "—"}
          detail={`${filteredExams.length} deneme ortalaması`}
          icon={Target}
          tone="violet"
        />
        <MetricCard
          label="Son 5 ortalaması"
          value={filteredExams.length ? formatNet(lastFiveAverage) : "—"}
          detail={
            change === 0
              ? "Karşılaştırma bekleniyor"
              : `${change > 0 ? "+" : ""}${formatNet(change)} son değişim`
          }
          icon={TrendingUp}
          tone="emerald"
        />
      </section>

      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <nav
          className="inline-flex w-fit rounded-lg bg-slate-100 p-1"
          aria-label="Sınav türüne göre filtrele"
        >
          {(
            [
              ["ALL", "Tümü"],
              ["TYT", "TYT"],
              ["AYT", "AYT"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={cn(
                "rounded-md px-3.5 py-1.5 text-sm font-medium transition",
                filter === value
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-500 hover:text-slate-800",
              )}
            >
              {label}
            </button>
          ))}
        </nav>
        <label className="relative block sm:w-64">
          <span className="sr-only">Denemelerde ara</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Deneme veya not ara..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-border)]"
          />
        </label>
      </div>

      <section className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="size-4 text-[color:var(--app-accent-strong)]" />
                <h2 className="text-base font-semibold text-slate-950">
                  Toplam net trendi
                </h2>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Son 10 denemedeki değişim
              </p>
            </div>
            {filteredExams.length > 1 && (
              <span
                className={cn(
                  "inline-flex w-fit items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold",
                  change > 0
                    ? "bg-emerald-50 text-emerald-700"
                    : change < 0
                      ? "bg-rose-50 text-rose-700"
                      : "bg-slate-100 text-slate-600",
                )}
              >
                {change > 0 ? (
                  <ArrowUpRight className="size-3.5" />
                ) : change < 0 ? (
                  <ArrowDownRight className="size-3.5" />
                ) : (
                  <Minus className="size-3.5" />
                )}
                {change > 0 ? "+" : ""}
                {formatNet(change)} net
              </span>
            )}
          </div>
          <div className="mt-4">
            <TrendChart exams={filteredExams} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-[color:var(--app-accent-strong)]" />
            <h2 className="text-base font-semibold text-slate-950">
              Ders analizi
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Ders bazlı ortalama netler
          </p>

          {sectionAnalysis.length > 0 ? (
            <>
              <div className="mt-5 max-h-52 space-y-3 overflow-y-auto pr-1">
                {sectionAnalysis.map((section) => (
                  <div key={section.name}>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="truncate font-medium text-slate-600">
                        {section.name}
                      </span>
                      <span className="shrink-0 font-semibold text-slate-800">
                        {formatNet(section.average)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[color:var(--app-accent)]"
                        style={{
                          width: `${Math.max(4, (section.average / maxSectionAverage) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
                <div className="rounded-lg bg-emerald-50 p-3">
                  <p className="text-[11px] font-medium text-emerald-700">
                    En güçlü
                  </p>
                  <p className="mt-1 truncate text-xs font-semibold text-slate-800">
                    {strongest?.name}
                  </p>
                </div>
                <div className="rounded-lg bg-amber-50 p-3">
                  <p className="text-[11px] font-medium text-[color:var(--app-accent-strong)]">
                    Odak alanı
                  </p>
                  <p className="mt-1 truncate text-xs font-semibold text-slate-800">
                    {weakest?.name}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="mt-5 grid h-52 place-items-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-5 text-center text-sm text-slate-500">
              Ders analizi için ilk deneme sonucunu ekle.
            </div>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-4 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-5">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold text-slate-950">
                Deneme geçmişi
              </h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                {visibleExams.length}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Sonuç ayrıntılarını açabilir, düzenleyebilir veya silebilirsin.
            </p>
          </div>
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-xs font-semibold text-[color:var(--app-accent-strong)] hover:text-[color:var(--app-accent)]"
            >
              Aramayı temizle
            </button>
          )}
        </div>

        {visibleExams.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-xl bg-slate-100 text-slate-500">
              <BarChart3 className="size-5" />
            </span>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">
              {exams.length === 0
                ? "Henüz deneme kaydı yok"
                : "Filtreye uygun sonuç bulunamadı"}
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">
              {exams.length === 0
                ? "İlk sonucunu eklediğinde gelişim analizi otomatik olarak oluşacak."
                : "Sınav türünü veya arama metnini değiştirerek tekrar deneyebilirsin."}
            </p>
            {exams.length === 0 && (
              <button
                type="button"
                onClick={openCreate}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-4 text-sm font-medium text-[color:var(--app-accent-foreground)]"
              >
                İlk denemeyi ekle
                <FilePlus2 className="size-4" />
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[920px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">
                    <th className="px-5 py-3">Tarih / Deneme</th>
                    <th className="px-3 py-3">Tür</th>
                    <th className="px-3 py-3">Ders netleri</th>
                    <th className="px-3 py-3 text-right">Toplam net</th>
                    <th className="px-3 py-3 text-right">Süre</th>
                    <th className="px-5 py-3 text-right">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleExams.map((exam) => {
                    const expanded = expandedExamId === exam.id;
                    return (
                      <Fragment key={exam.id}>
                        <tr
                          className="cursor-pointer transition hover:bg-slate-50/70"
                          onClick={() =>
                            setExpandedExamId(expanded ? null : exam.id)
                          }
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-start gap-3">
                              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                                <CalendarDays className="size-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900">
                                  {exam.name}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-400">
                                  {formatDate(exam.examDate)}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-4">
                            <div className="flex flex-wrap gap-1.5">
                              <span className="rounded-md bg-[color:var(--app-accent-soft)] px-2 py-1 text-[11px] font-semibold text-[color:var(--app-accent-strong)]">
                                {exam.examType}
                              </span>
                              <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
                                {difficultyLabel(exam.difficulty)}
                              </span>
                            </div>
                          </td>
                          <td className="max-w-[360px] px-3 py-4">
                            <div className="flex flex-wrap gap-x-3 gap-y-1">
                              {exam.sections.slice(0, 4).map((section) => (
                                <span
                                  key={section.id}
                                  className="text-xs text-slate-500"
                                >
                                  {section.sectionName}{" "}
                                  <strong className="font-semibold text-slate-700">
                                    {formatNet(section.net)}
                                  </strong>
                                </span>
                              ))}
                              {exam.sections.length > 4 && (
                                <span className="text-xs text-slate-400">
                                  +{exam.sections.length - 4}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-4 text-right text-base font-semibold text-slate-950">
                            {formatNet(exam.totalNet)}
                          </td>
                          <td className="px-3 py-4 text-right text-xs text-slate-500">
                            {exam.durationMinutes
                              ? `${exam.durationMinutes} dk`
                              : "—"}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  openEdit(exam.id);
                                }}
                                className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-[color:var(--app-accent-soft)] hover:text-[color:var(--app-accent-strong)]"
                                aria-label={`${exam.name} kaydını düzenle`}
                              >
                                <Edit3 className="size-4" />
                              </button>
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleDelete(exam);
                                }}
                                className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                                aria-label={`${exam.name} kaydını sil`}
                              >
                                <Trash2 className="size-4" />
                              </button>
                              <span className="grid size-8 place-items-center text-slate-400">
                                <ChevronDown
                                  className={cn(
                                    "size-4 transition",
                                    expanded && "rotate-180",
                                  )}
                                />
                              </span>
                            </div>
                          </td>
                        </tr>
                        {expanded && (
                          <tr>
                            <td
                              colSpan={6}
                              className="bg-slate-50/70 px-5 py-4"
                            >
                              <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
                                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                                  {exam.sections.map((section) => (
                                    <div
                                      key={section.id}
                                      className="rounded-lg border border-slate-200 bg-white p-3"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <p className="truncate text-xs font-semibold text-slate-700">
                                          {section.sectionName}
                                        </p>
                                        <span className="text-sm font-semibold text-[color:var(--app-accent-strong)]">
                                          {formatNet(section.net)}
                                        </span>
                                      </div>
                                      <p className="mt-2 text-[11px] text-slate-400">
                                        <span className="text-emerald-600">
                                          {section.correct}D
                                        </span>{" "}
                                        ·{" "}
                                        <span className="text-rose-600">
                                          {section.wrong}Y
                                        </span>{" "}
                                        · {section.blank}B
                                      </p>
                                    </div>
                                  ))}
                                </div>
                                <div className="rounded-lg border border-slate-200 bg-white p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">
                                    Deneme notu
                                  </p>
                                  <p className="mt-2 text-xs leading-5 text-slate-600">
                                    {exam.notes ||
                                      "Bu deneme için not eklenmemiş."}
                                  </p>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 md:hidden">
              {visibleExams.map((exam) => (
                <article key={exam.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="rounded-md bg-[color:var(--app-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[color:var(--app-accent-strong)]"
                        >
                          {exam.examType}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {difficultyLabel(exam.difficulty)}
                        </span>
                        <span className="text-xs text-slate-400">
                          {formatDate(exam.examDate)}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-semibold text-slate-900">
                        {exam.name}
                      </h3>
                    </div>
                    <span className="text-xl font-semibold tracking-[-0.03em] text-slate-950">
                      {formatNet(exam.totalNet)}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {exam.sections.map((section) => (
                      <span
                        key={section.id}
                        className="rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-600"
                      >
                        {section.sectionName} {formatNet(section.net)}
                      </span>
                    ))}
                  </div>
                  {exam.notes && (
                    <p className="mt-3 line-clamp-2 text-xs leading-5 text-slate-500">
                      {exam.notes}
                    </p>
                  )}
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                      <Clock3 className="size-3.5" />
                      {exam.durationMinutes
                        ? `${exam.durationMinutes} dk`
                        : "Süre girilmedi"}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(exam.id)}
                        className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-[color:var(--app-accent-soft)] hover:text-[color:var(--app-accent-strong)]"
                        aria-label="Düzenle"
                      >
                        <Edit3 className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(exam)}
                        disabled={isPending}
                        className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Sil"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {formExam !== undefined && (
        <ExamForm
          initialValue={formExam ?? undefined}
          examTrack={examTrack}
          onClose={closeModal}
        />
      )}
    </div>
  );
}
