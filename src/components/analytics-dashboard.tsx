"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookCheck,
  BrainCircuit,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  FileChartColumn,
  Gauge,
  Lightbulb,
  Minus,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type {
  AnalyticsData,
  AnalyticsExam,
  AnalyticsExamSection,
  AnalyticsSubject,
} from "@/lib/analytics";

type Period = "7" | "30" | "all";
type ExamFilter = "ALL" | "TYT" | "AYT";
type RiskLevel = "low" | "medium" | "high";

interface SubjectAnalysis {
  subject: AnalyticsSubject;
  examAverage: number | null;
  examMax: number | null;
  programRate: number | null;
  plannedSessions: number;
  completedSessions: number;
  riskScore: number;
  riskLevel: RiskLevel;
  explanation: string;
}

const SECTION_MAX: Record<string, number> = {
  turkce: 40,
  sosyal: 20,
  tyt_matematik: 40,
  fen: 20,
  ayt_matematik: 40,
  fizik: 14,
  kimya: 13,
  biyoloji: 13,
  edebiyat: 24,
  tarih: 10,
  cografya: 6,
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function average(values: number[]) {
  if (values.length === 0) return 0;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function round(value: number, digits = 1) {
  const multiplier = 10 ** digits;
  return Math.round(value * multiplier) / multiplier;
}

function formatNet(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: 2,
    minimumFractionDigits: value % 1 === 0 ? 0 : 1,
  }).format(value);
}

function formatStudyHours(minutes: number) {
  if (!minutes) return "0 sa";
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${remainder} dk`;
  return remainder ? `${hours} sa ${remainder} dk` : `${hours} saat`;
}

function normalize(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function getPeriodStart(period: Period, anchor: Date) {
  if (period === "all") return null;
  const start = new Date(anchor);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (Number(period) - 1));
  return start;
}

function inPeriod(value: string, start: Date | null) {
  return start === null || new Date(value) >= start;
}

function matchesSubject(
  subject: AnalyticsSubject,
  section: AnalyticsExamSection,
) {
  const subjectName = normalize(subject.name);
  const sectionName = normalize(section.sectionName);
  const sectionKey = normalize(section.sectionKey);

  if (subject.examType === "TYT") {
    if (subjectName.includes("turkce")) return sectionKey === "turkce";
    if (subjectName.includes("sosyal")) return sectionKey === "sosyal";
    if (subjectName.includes("matematik")) return sectionKey === "tytmatematik";
    if (subjectName.includes("fen")) return sectionKey === "fen";
  }

  if (subjectName.includes("matematik")) return sectionKey === "aytmatematik";
  if (subjectName.includes("fizik")) return sectionKey === "fizik";
  if (subjectName.includes("kimya")) return sectionKey === "kimya";
  if (subjectName.includes("biyoloji")) return sectionKey === "biyoloji";
  if (subjectName.includes("edebiyat")) return sectionKey === "edebiyat";
  if (subjectName.includes("tarih")) return sectionKey === "tarih";
  if (subjectName.includes("cografya")) return sectionKey === "cografya";

  return subjectName.includes(sectionName) || sectionName.includes(subjectName);
}

function getRiskLevel(score: number): RiskLevel {
  if (score >= 55) return "high";
  if (score >= 30) return "medium";
  return "low";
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
  tone: "blue" | "violet" | "emerald" | "amber" | "rose" | "slate";
}) {
  const tones = {
    blue: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    violet: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    emerald: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    amber: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
    slate: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
  };

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-slate-500">{label}</p>
          <p className="mt-2 truncate text-[25px] font-semibold tracking-[-0.04em] text-slate-950">
            {value}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500">{detail}</p>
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

function PanelHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">
            {eyebrow}
          </p>
        )}
        <h2
          className={cn(
            "font-semibold tracking-[-0.02em] text-slate-950",
            eyebrow ? "mt-1" : "",
          )}
        >
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
  href,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="grid min-h-52 place-items-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-6 text-center">
      <div className="max-w-sm">
        <Icon className="mx-auto size-5 text-slate-400" />
        <p className="mt-2 text-sm font-medium text-slate-700">{title}</p>
        <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
        {href && action && (
          <Link
            href={href}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[color:var(--app-accent-strong)] transition hover:text-[color:var(--app-accent-strong)]"
          >
            {action}
            <ArrowRight className="size-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}

function TrendChart({
  exams,
  examFilter,
}: {
  exams: AnalyticsExam[];
  examFilter: ExamFilter;
}) {
  const visibleTypes: Array<"TYT" | "AYT"> =
    examFilter === "ALL" ? ["TYT", "AYT"] : [examFilter];
  const series = visibleTypes
    .map((type) => ({
      type,
      exams: exams.filter((exam) => exam.examType === type).slice(-8),
    }))
    .filter((item) => item.exams.length > 0);
  const values = series.flatMap((item) =>
    item.exams.map((exam) => exam.totalNet),
  );

  if (values.length === 0) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="Bu dönem için deneme verisi yok"
        description="Deneme ekledikçe TYT ve AYT net eğrilerini burada ayrı ayrı görebilirsin."
        href="/denemeler"
        action="Deneme ekle"
      />
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = Math.max(4, (max - min) * 0.18);
  const lower = Math.max(0, min - padding);
  const upper = max + padding;
  const range = Math.max(1, upper - lower);
  const colors = { TYT: "#2563eb", AYT: "#7c3aed" };

  return (
    <div>
      <div className="flex items-center gap-4 px-1 pb-2 text-[11px] font-medium text-slate-500">
        {series.map((item) => (
          <span key={item.type} className="inline-flex items-center gap-1.5">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: colors[item.type] }}
            />
            {item.type} · {item.exams.length} kayıt
          </span>
        ))}
      </div>
      <svg
        viewBox="0 0 680 215"
        className="h-[230px] w-full"
        role="img"
        aria-label="TYT ve AYT toplam net gelişimi"
      >
        {[36, 86, 136, 186].map((y, index) => {
          const label = upper - (index * range) / 3;
          return (
            <g key={y}>
              <line
                x1="48"
                x2="660"
                y1={y}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="4 5"
              />
              <text x="4" y={y + 4} fontSize="10" fill="#94a3b8">
                {formatNet(round(label, 0))}
              </text>
            </g>
          );
        })}

        {series.map((item) => {
          const points = item.exams.map((exam, index) => ({
            exam,
            x: 52 + (index * 596) / Math.max(1, item.exams.length - 1),
            y: 186 - ((exam.totalNet - lower) / range) * 150,
          }));
          const polyline = points
            .map((point) => `${point.x},${point.y}`)
            .join(" ");

          return (
            <g key={item.type}>
              {points.length > 1 && (
                <polyline
                  points={polyline}
                  fill="none"
                  stroke={colors[item.type]}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {points.map((point, index) => (
                <g key={point.exam.id}>
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r="4"
                    fill="white"
                    stroke={colors[item.type]}
                    strokeWidth="3"
                  />
                  {(index === points.length - 1 || points.length <= 3) && (
                    <text
                      x={point.x}
                      y={point.y - 11}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill={colors[item.type]}
                    >
                      {formatNet(point.exam.totalNet)}
                    </text>
                  )}
                </g>
              ))}
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex justify-between border-t border-slate-100 pt-2 text-[10px] text-slate-400">
        <span>Daha eski</span>
        <span>Son deneme</span>
      </div>
    </div>
  );
}

function RiskBadge({ level }: { level: RiskLevel }) {
  const labels = {
    low: "Düşük risk",
    medium: "Orta risk",
    high: "Yüksek risk",
  };
  const styles = {
    low: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    medium: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    high: "bg-rose-50 text-rose-700 ring-rose-100",
  };

  return (
    <span
      className={cn(
        "inline-flex shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[10px] font-semibold ring-1",
        styles[level],
      )}
    >
      {labels[level]}
    </span>
  );
}

function ProgressBar({
  value,
  tone = "blue",
}: {
  value: number;
  tone?: "blue" | "violet" | "emerald" | "amber" | "rose";
}) {
  const safe = Math.min(100, Math.max(0, value));
  const tones = {
    blue: "bg-[color:var(--app-accent)]",
    violet: "bg-[color:var(--app-accent)]",
    emerald: "bg-emerald-600",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
  };

  return (
    <div
      className="h-1.5 overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-valuenow={safe}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all duration-500",
          tones[tone],
        )}
        style={{ width: `${safe}%` }}
      />
    </div>
  );
}

export function AnalyticsDashboard({ data }: { data: AnalyticsData }) {
  const [period, setPeriod] = useState<Period>("30");
  const [examFilter, setExamFilter] = useState<ExamFilter>("ALL");

  const report = useMemo(() => {
    const anchor = new Date(data.generatedAt);
    const periodStart = getPeriodStart(period, anchor);
    const periodExams = data.exams.filter((exam) =>
      inPeriod(exam.examDate, periodStart),
    );
    const selectedExams = periodExams.filter(
      (exam) => examFilter === "ALL" || exam.examType === examFilter,
    );
    const sortedExams = [...selectedExams].sort(
      (a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime(),
    );
    const nets = sortedExams.map((exam) => exam.totalNet);
    const latestExam = sortedExams.at(-1) ?? null;
    const previousExam = latestExam
      ? ([...sortedExams]
          .slice(0, -1)
          .reverse()
          .find((exam) => exam.examType === latestExam.examType) ?? null)
      : null;
    const bestExam = sortedExams.length
      ? sortedExams.reduce((best, exam) =>
          exam.totalNet > best.totalNet ? exam : best,
        )
      : null;
    const worstExam = sortedExams.length
      ? sortedExams.reduce((worst, exam) =>
          exam.totalNet < worst.totalNet ? exam : worst,
        )
      : null;
    const delta =
      latestExam && previousExam
        ? round(latestExam.totalNet - previousExam.totalNet, 2)
        : null;

    const periodPlanItems = data.plans.flatMap((plan) =>
      plan.items
        .filter((item) => inPeriod(item.scheduledDate, periodStart))
        .map((item) => ({ ...item, planStatus: plan.status, planId: plan.id })),
    );
    const completedPlanItems = periodPlanItems.filter((item) => item.completed);
    const programRate = periodPlanItems.length
      ? Math.round((completedPlanItems.length / periodPlanItems.length) * 100)
      : 0;
    const completedTopicCount = data.subjects.reduce((total, subject) => {
      return (
        total +
        subject.completedEvents.filter((item) =>
          inPeriod(item.completedAt ?? item.updatedAt, periodStart),
        ).length
      );
    }, 0);
    const periodStudyLogs = data.studyLogs.filter((log) =>
      inPeriod(log.studyDate, periodStart),
    );
    const periodStudyMinutes = periodStudyLogs.reduce(
      (total, log) => total + log.durationMinutes,
      0,
    );
    const totalStudyMinutes = data.studyLogs.reduce(
      (total, log) => total + log.durationMinutes,
      0,
    );
    const studyDayCount = new Set(
      periodStudyLogs.map((log) => log.studyDate.slice(0, 10)),
    ).size;
    const averageStudyMinutes = studyDayCount
      ? Math.round(periodStudyMinutes / studyDayCount)
      : 0;

    const subjectAnalysis: SubjectAnalysis[] = data.subjects.map((subject) => {
      const relevantExams = periodExams.filter(
        (exam) => exam.examType === subject.examType,
      );
      const sectionResults = relevantExams.flatMap((exam) =>
        exam.sections.filter((section) => matchesSubject(subject, section)),
      );
      const sectionNets = sectionResults.map((section) => section.net);
      const maxValues = sectionResults
        .map((section) => SECTION_MAX[section.sectionKey])
        .filter((value): value is number => typeof value === "number");
      const examAverage = sectionNets.length
        ? round(average(sectionNets), 1)
        : null;
      const examMax = maxValues.length ? Math.max(...maxValues) : null;
      const relatedPlanItems = periodPlanItems.filter(
        (item) =>
          item.examType === subject.examType &&
          normalize(item.subjectName) === normalize(subject.name),
      );
      const relatedCompleted = relatedPlanItems.filter(
        (item) => item.completed,
      ).length;
      const subjectProgramRate = relatedPlanItems.length
        ? Math.round((relatedCompleted / relatedPlanItems.length) * 100)
        : null;

      let riskScore = 0;
      const reasons: string[] = [];

      if (subject.progressPercent < 35) {
        riskScore += 38;
        reasons.push("konu ilerlemesi düşük");
      } else if (subject.progressPercent < 60) {
        riskScore += 22;
        reasons.push("konu ilerlemesi hedefin gerisinde");
      }

      if (examAverage !== null && examMax !== null) {
        const examRatio = (examAverage / examMax) * 100;
        if (examRatio < 40) {
          riskScore += 36;
          reasons.push("deneme ortalaması düşük");
        } else if (examRatio < 60) {
          riskScore += 20;
          reasons.push("deneme performansı geliştirilebilir");
        }
      } else {
        riskScore += 8;
        reasons.push("ölçüm için deneme verisi az");
      }

      if (subjectProgramRate !== null && subjectProgramRate < 50) {
        riskScore += 28;
        reasons.push("planlanan oturumların yarısından azı tamamlandı");
      } else if (subjectProgramRate !== null && subjectProgramRate < 75) {
        riskScore += 12;
        reasons.push("program uyumu düzensiz");
      } else if (relatedPlanItems.length === 0) {
        riskScore += 10;
        reasons.push("bu dönemde programa alınmadı");
      }

      if (reasons.length === 0)
        reasons.push("ilerleme ve program uyumu iyi gidiyor");

      return {
        subject,
        examAverage,
        examMax,
        programRate: subjectProgramRate,
        plannedSessions: relatedPlanItems.length,
        completedSessions: relatedCompleted,
        riskScore,
        riskLevel: getRiskLevel(riskScore),
        explanation: reasons.slice(0, 2).join("; "),
      };
    });

    const riskySubjects = [...subjectAnalysis]
      .filter((item) => item.riskLevel !== "low")
      .sort((a, b) => b.riskScore - a.riskScore);
    const strongestSubject =
      [...subjectAnalysis].sort(
        (a, b) =>
          a.riskScore - b.riskScore ||
          b.subject.progressPercent - a.subject.progressPercent,
      )[0] ?? null;
    const activePlans = data.plans.filter((plan) => plan.status === "ACTIVE");
    const archivedPlans = data.plans.filter(
      (plan) => plan.status === "ARCHIVED",
    );
    const activePlan =
      [...activePlans].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )[0] ?? null;
    const activePeriodLabel =
      period === "7"
        ? "Son 7 gün"
        : period === "30"
          ? "Son 30 gün"
          : "Tüm zamanlar";

    let currentDayText = "Aktif program yok";
    let currentDayDetail =
      "Program sayfasından yeni bir plan oluşturabilirsin.";
    if (activePlan) {
      const today = new Date(anchor);
      today.setHours(0, 0, 0, 0);
      const start = new Date(activePlan.startDate);
      start.setHours(0, 0, 0, 0);
      const day =
        Math.floor((today.getTime() - start.getTime()) / 86_400_000) + 1;
      if (day < 1) {
        currentDayText = "Henüz başlamadı";
        currentDayDetail = `${activePlan.name} yakında başlayacak.`;
      } else if (day > activePlan.dayCount) {
        currentDayText = "Süre tamamlandı";
        currentDayDetail = `${activePlan.name} için yenileme zamanı.`;
      } else {
        currentDayText = `${day}. / ${activePlan.dayCount}. gün`;
        currentDayDetail = activePlan.name;
      }
    }

    const suggestions: Array<{
      title: string;
      description: string;
      tone: "blue" | "emerald" | "amber" | "rose";
    }> = [];
    const primaryRisk = riskySubjects[0];
    if (primaryRisk) {
      suggestions.push({
        title: `${primaryRisk.subject.name} için odak artır`,
        description: `${primaryRisk.explanation}. Bu hafta programa 2 kısa ek oturum yerleştirmek riski azaltabilir.`,
        tone: primaryRisk.riskLevel === "high" ? "rose" : "amber",
      });
    }
    if (periodPlanItems.length === 0) {
      suggestions.push({
        title: "Ölçülebilir bir program oluştur",
        description:
          "Seçili dönemde planlanmış oturum yok. En az 7 günlük bir plan, konu ve deneme verisini birlikte yorumlamayı sağlar.",
        tone: "blue",
      });
    } else if (programRate < 60) {
      suggestions.push({
        title: "Günlük planı küçült",
        description: `Program uyumun %${programRate}. Günlük süreyi veya oturum sayısını azaltıp tamamlanabilir bir plan üretmek daha doğru olur.`,
        tone: "amber",
      });
    } else if (programRate >= 80) {
      suggestions.push({
        title: "Program yapısı çalışıyor",
        description: `Oturumların %${programRate}’i tamamlandı. Süreyi koruyup yalnızca riskli derse küçük bir ağırlık ekleyebilirsin.`,
        tone: "emerald",
      });
    }
    if (delta !== null && delta <= -3) {
      suggestions.push({
        title: "Son denemedeki düşüşü incele",
        description: `Toplam net önceki kayda göre ${formatNet(Math.abs(delta))} azaldı. Yanlışların yoğunlaştığı bölümleri yeni konu eklemeden önce tekrar et.`,
        tone: "rose",
      });
    } else if (delta !== null && delta >= 3) {
      suggestions.push({
        title: "Net artışını koru",
        description: `Son denemede ${formatNet(delta)} net artış var. Son iki programda tekrar eden çalışma düzenini bozma.`,
        tone: "emerald",
      });
    }
    if (selectedExams.length < 2) {
      suggestions.push({
        title: "Trend için veri biriktir",
        description:
          "Sağlıklı bir net eğrisi için aynı sınav türünde en az iki sonuç gerekli. Bir sonraki denemeyi aynı koşullarda çöz.",
        tone: "blue",
      });
    }
    if (periodStudyMinutes === 0) {
      suggestions.push({
        title: "Çalışma süresini görünür yap",
        description:
          "Seçili dönemde çalışma günlüğü kaydı yok. En azından günlük toplam süreyi eklemek, program ve deneme yorumlarını daha isabetli yapar.",
        tone: "blue",
      });
    } else if (averageStudyMinutes < 90) {
      suggestions.push({
        title: "Çalışma bloğunu büyüt",
        description: `Çalıştığın günlerde ortalama ${formatStudyHours(averageStudyMinutes)} görünür çalışma var. Bir oturumu 25-30 dakika artırmak daha güçlü veri ve daha stabil ilerleme sağlar.`,
        tone: "amber",
      });
    } else if (studyDayCount >= 4) {
      suggestions.push({
        title: "Çalışma ritmi oluşuyor",
        description: `${activePeriodLabel} içinde ${studyDayCount} farklı gün çalışma kaydı var. Bu ritmi riskli derslere dengeli dağıtmak en verimli hamle olur.`,
        tone: "emerald",
      });
    }
    if (
      completedTopicCount === 0 &&
      data.subjects.some(
        (subject) => subject.completedTopics < subject.totalTopics,
      )
    ) {
      suggestions.push({
        title: "Konu ilerleme hızını yeniden başlat",
        description:
          "Seçili dönemde tamamlanan konu görünmüyor. En yüksek riskli dersten tek bir konu seçip programın ilk gününe ekle.",
        tone: "amber",
      });
    }

    return {
      periodStart,
      periodExams,
      selectedExams: sortedExams,
      averageNet: nets.length ? round(average(nets), 1) : null,
      latestExam,
      bestExam,
      worstExam,
      delta,
      lastFiveAverage: nets.length ? round(average(nets.slice(-5)), 1) : null,
      completedTopicCount,
      periodStudyLogs,
      periodStudyMinutes,
      totalStudyMinutes,
      studyDayCount,
      averageStudyMinutes,
      periodPlanItems,
      completedPlanItems,
      programRate,
      subjectAnalysis,
      riskySubjects,
      strongestSubject,
      activePlans,
      archivedPlans,
      activePlan,
      currentDayText,
      currentDayDetail,
      suggestions: suggestions.slice(0, 5),
    };
  }, [data, examFilter, period]);

  const periodLabel =
    period === "7"
      ? "Son 7 gün"
      : period === "30"
        ? "Son 30 gün"
        : "Tüm zamanlar";
  const deltaTone =
    report.delta === null
      ? "neutral"
      : report.delta > 0
        ? "up"
        : report.delta < 0
          ? "down"
          : "neutral";

  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-6 pb-10">
      <header className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>Akademik Takip</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-700">Analiz</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.035em] text-slate-950 sm:text-[29px]">
            Performans analizi
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-500">
            Net, konu ve program verilerini birlikte okuyarak hangi alanın neden
            geride kaldığını ve sıradaki odağını belirle.
          </p>
        </div>

        <div className="inline-flex w-full rounded-lg border border-slate-200 bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:w-auto">
          {(
            [
              ["7", "Son 7 gün"],
              ["30", "Son 30 gün"],
              ["all", "Tümü"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setPeriod(value)}
              className={cn(
                "flex-1 rounded-md px-3.5 py-2 text-xs font-semibold transition sm:flex-none",
                period === value
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Ortalama deneme"
          value={formatNet(report.averageNet)}
          detail={`${report.selectedExams.length} kayıt · ${examFilter === "ALL" ? "TYT + AYT" : examFilter}`}
          icon={BarChart3}
          tone="blue"
        />
        <MetricCard
          label="Son deneme"
          value={formatNet(report.latestExam?.totalNet ?? null)}
          detail={report.latestExam?.name ?? "Henüz kayıt yok"}
          icon={FileChartColumn}
          tone="violet"
        />
        <MetricCard
          label="En iyi deneme"
          value={formatNet(report.bestExam?.totalNet ?? null)}
          detail={report.bestExam?.name ?? "Henüz kayıt yok"}
          icon={TrendingUp}
          tone="emerald"
        />
        <MetricCard
          label="Tamamlanan konu"
          value={String(report.completedTopicCount)}
          detail={periodLabel.toLocaleLowerCase("tr-TR")}
          icon={BookCheck}
          tone="slate"
        />
        <MetricCard
          label="Çalışma süresi"
          value={formatStudyHours(report.periodStudyMinutes)}
          detail={`${report.studyDayCount} farklı gün`}
          icon={Clock3}
          tone="blue"
        />
        <MetricCard
          label="Maraton toplamı"
          value={formatStudyHours(report.totalStudyMinutes)}
          detail={`${data.studyLogs.length} kayıt`}
          icon={Activity}
          tone="violet"
        />
        <MetricCard
          label="Program uyumu"
          value={report.periodPlanItems.length ? `%${report.programRate}` : "—"}
          detail={`${report.completedPlanItems.length}/${report.periodPlanItems.length} oturum`}
          icon={CalendarCheck2}
          tone="amber"
        />
        <MetricCard
          label="Riskli ders"
          value={String(report.riskySubjects.length)}
          detail="Orta ve yüksek risk"
          icon={AlertTriangle}
          tone={report.riskySubjects.length ? "rose" : "emerald"}
        />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(310px,0.72fr)]">
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <PanelHeader
            eyebrow="Deneme trendi"
            title="Toplam net gelişimi"
            description="Aynı sınav türündeki sonuçları zaman sırasıyla karşılaştırır."
            action={
              <div className="inline-flex rounded-lg bg-slate-100 p-1">
                {(["ALL", "TYT", "AYT"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setExamFilter(value)}
                    className={cn(
                      "rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition",
                      examFilter === value
                        ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/70"
                        : "text-slate-500 hover:text-slate-900",
                    )}
                  >
                    {value === "ALL" ? "Tümü" : value}
                  </button>
                ))}
              </div>
            }
          />
          <div className="p-5">
            <TrendChart exams={report.periodExams} examFilter={examFilter} />
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <PanelHeader eyebrow="Hızlı okuma" title="Trend özeti" />
          <div className="divide-y divide-slate-100 px-5">
            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="text-xs text-slate-500">Son 5 ortalaması</p>
                <p className="mt-1 text-xl font-semibold tracking-[-0.03em] text-slate-950">
                  {formatNet(report.lastFiveAverage)}
                </p>
              </div>
              <span className="grid size-9 place-items-center rounded-lg bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-1 ring-[color:var(--app-border)]">
                <Activity className="size-4" />
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4 py-4">
              <div>
                <p className="text-xs text-slate-500">En iyi</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {formatNet(report.bestExam?.totalNet ?? null)}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-slate-400">
                  {report.bestExam?.name ?? "Veri yok"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">En düşük</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {formatNet(report.worstExam?.totalNet ?? null)}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-slate-400">
                  {report.worstExam?.name ?? "Veri yok"}
                </p>
              </div>
            </div>
            <div className="py-4">
              <p className="text-xs text-slate-500">Önceki denemeye göre</p>
              <div className="mt-2 flex items-center gap-2">
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-lg",
                    deltaTone === "up" && "bg-emerald-50 text-emerald-700",
                    deltaTone === "down" && "bg-rose-50 text-rose-700",
                    deltaTone === "neutral" && "bg-slate-100 text-slate-500",
                  )}
                >
                  {deltaTone === "up" ? (
                    <ArrowUpRight className="size-4" />
                  ) : deltaTone === "down" ? (
                    <ArrowDownRight className="size-4" />
                  ) : (
                    <Minus className="size-4" />
                  )}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {report.delta === null
                      ? "Karşılaştırma yok"
                      : `${report.delta > 0 ? "+" : ""}${formatNet(report.delta)} net`}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Seçili sınav filtresinde
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0">
                <p className="text-xs text-slate-500">En güçlü ders</p>
                <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                  {report.strongestSubject?.subject.name ??
                    "Henüz belirlenmedi"}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {report.strongestSubject
                    ? `%${report.strongestSubject.subject.progressPercent} konu ilerlemesi`
                    : "Ders verisi yok"}
                </p>
              </div>
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
                <CheckCircle2 className="size-4" />
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.75fr)]">
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <PanelHeader
            eyebrow="Ders bazlı analiz"
            title="İlerleme, net ve program ilişkisi"
            description="Risk seviyesi üç veri kaynağının birlikte değerlendirilmesiyle hesaplanır."
          />
          {report.subjectAnalysis.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={BookCheck}
                title="Ders verisi bulunamadı"
                description="Dersler ve konular eklendiğinde karşılaştırmalı risk analizi burada oluşacak."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead className="bg-slate-50/80 text-[10px] font-semibold uppercase tracking-[0.07em] text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Ders</th>
                    <th className="px-4 py-3">Konu ilerlemesi</th>
                    <th className="px-4 py-3">Net ortalaması</th>
                    <th className="px-4 py-3">Program uyumu</th>
                    <th className="px-4 py-3">Değerlendirme</th>
                    <th className="min-w-24 px-5 py-3 text-right">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.subjectAnalysis.map((item) => (
                    <tr
                      key={item.subject.id}
                      className="transition hover:bg-slate-50/60"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              "grid size-8 place-items-center rounded-lg text-[10px] font-bold",
                              item.subject.examType === "TYT"
                                ? "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                                : "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]",
                            )}
                          >
                            {item.subject.examType}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {item.subject.name}
                            </p>
                            <p className="mt-0.5 text-[10px] text-slate-400">
                              {item.subject.category ?? "Genel"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="w-36">
                          <div className="mb-1.5 flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-700">
                              %{item.subject.progressPercent}
                            </span>
                            <span className="text-slate-400">
                              {item.subject.completedTopics}/
                              {item.subject.totalTopics}
                            </span>
                          </div>
                          <ProgressBar
                            value={item.subject.progressPercent}
                            tone={
                              item.subject.examType === "TYT"
                                ? "blue"
                                : "violet"
                            }
                          />
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-sm font-semibold text-slate-900">
                          {formatNet(item.examAverage)}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {item.examAverage === null
                            ? "Eşleşen veri yok"
                            : `Maks. ${item.examMax ?? "—"}`}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-sm font-semibold text-slate-900">
                          {item.programRate === null
                            ? "—"
                            : `%${item.programRate}`}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {item.completedSessions}/{item.plannedSessions} oturum
                        </p>
                      </td>
                      <td className="max-w-[250px] px-4 py-4 text-xs leading-5 text-slate-500">
                        {item.explanation}
                      </td>
                      <td className="min-w-24 px-5 py-4 text-right">
                        <RiskBadge level={item.riskLevel} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <PanelHeader
            eyebrow="Karar listesi"
            title="Öncelikli alanlar"
            description="En yüksek risk puanından başlayarak sıralanır."
          />
          <div className="p-4">
            {report.riskySubjects.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="Belirgin bir risk görünmüyor"
                description="Seçili dönemde ilerleme, deneme ve program verileri dengeli."
              />
            ) : (
              <div className="space-y-2.5">
                {report.riskySubjects.slice(0, 5).map((item, index) => (
                  <div
                    key={item.subject.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/40 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 gap-3">
                        <span
                          className={cn(
                            "grid size-7 shrink-0 place-items-center rounded-md text-xs font-semibold",
                            item.riskLevel === "high"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-[color:var(--app-accent-strong)]",
                          )}
                        >
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {item.subject.name}
                          </p>
                          <p className="mt-1 text-[11px] leading-4 text-slate-500">
                            {item.explanation}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                        {item.riskScore} puan
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(320px,0.72fr)_minmax(0,1.55fr)]">
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <PanelHeader eyebrow="Program uyumu" title="Planı uygulama durumu" />
          <div className="space-y-5 p-5">
            <div className="rounded-xl bg-[color:var(--app-accent)] p-4 text-[color:var(--app-accent-foreground)]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-medium text-slate-400">
                    Bugünkü program günü
                  </p>
                  <p className="mt-1.5 text-xl font-semibold tracking-[-0.03em]">
                    {report.currentDayText}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {report.currentDayDetail}
                  </p>
                </div>
                <span className="grid size-9 place-items-center rounded-lg bg-white/10 text-[color:var(--app-accent-foreground)]/80">
                  <Clock3 className="size-4" />
                </span>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-end justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Seçili dönem uyumu
                  </p>
                  <p className="mt-1 text-2xl font-semibold tracking-[-0.04em] text-slate-950">
                    {report.periodPlanItems.length
                      ? `%${report.programRate}`
                      : "—"}
                  </p>
                </div>
                <p className="text-[11px] text-slate-400">
                  {report.completedPlanItems.length}/
                  {report.periodPlanItems.length} oturum
                </p>
              </div>
              <ProgressBar
                value={report.programRate}
                tone={
                  report.programRate >= 75
                    ? "emerald"
                    : report.programRate >= 50
                      ? "amber"
                      : "rose"
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  Aktif
                </p>
                <p className="mt-1.5 text-lg font-semibold text-slate-900">
                  {report.activePlans.length}
                </p>
                <p className="text-[10px] text-slate-500">program</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  Eski
                </p>
                <p className="mt-1.5 text-lg font-semibold text-slate-900">
                  {report.archivedPlans.length}
                </p>
                <p className="text-[10px] text-slate-500">arşivlenmiş</p>
              </div>
            </div>

            <Link
              href="/program"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              Programı düzenle
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <PanelHeader
            eyebrow="Akıllı öneriler"
            title="Bu hafta neye odaklanmalısın?"
            description="Öneriler seçili dönemin gerçek net, ilerleme ve plan verilerinden üretilir."
          />
          <div className="grid gap-3 p-5 md:grid-cols-2">
            {report.suggestions.map((suggestion, index) => {
              const styles = {
                blue: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
                emerald: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
                amber: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
                rose: "bg-rose-50/60 text-rose-700 ring-rose-100",
              };
              return (
                <div
                  key={`${suggestion.title}-${index}`}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-lg ring-1",
                        styles[suggestion.tone],
                      )}
                    >
                      {index === 0 ? (
                        <Target className="size-4" />
                      ) : index === 1 ? (
                        <Gauge className="size-4" />
                      ) : (
                        <Lightbulb className="size-4" />
                      )}
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {suggestion.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-5 text-slate-500">
                        {suggestion.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
            {report.suggestions.length === 0 && (
              <div className="md:col-span-2">
                <EmptyState
                  icon={BrainCircuit}
                  title="Öneri üretmek için veri gerekli"
                  description="Bir deneme sonucu ve bir çalışma programı eklediğinde veriye dayalı koç notları oluşacak."
                  href="/denemeler"
                  action="Denemelere git"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-2 rounded-xl border border-[color:var(--app-border)] bg-[color:var(--app-accent-soft)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-[color:var(--app-accent-strong)]" />
          <p className="text-xs leading-5 text-[color:var(--app-accent-strong)]">
            Analiz sonuçları kayıtlı verilerine göre hesaplanır; daha düzenli
            deneme ve program kaydı, risk tespitini daha güvenilir yapar.
          </p>
        </div>
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.08em] text-[color:var(--app-accent-strong)]">
          {periodLabel}
        </span>
      </div>
    </div>
  );
}
