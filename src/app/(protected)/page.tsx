import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpenCheck,
  BrainCircuit,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  FileChartColumn,
  Gauge,
  Lightbulb,
  Minus,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { DashboardPlanList } from "@/components/dashboard-plan-list";
import { getDashboardData } from "@/lib/dashboard";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function formatNet(value: number | null) {
  if (value === null) return "—";
  return new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: 2,
    minimumFractionDigits: value % 1 === 0 ? 0 : 1,
  }).format(value);
}

function getGreeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Europe/Istanbul",
    }).format(new Date()),
  );

  if (hour < 12) return "Günaydın";
  if (hour < 18) return "İyi günler";
  return "İyi akşamlar";
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
  progress,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone: "blue" | "violet" | "emerald" | "amber" | "slate";
  progress?: number;
}) {
  const tones = {
    blue: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    violet: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    emerald: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    amber: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    slate: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
  };
  const bars = {
    blue: "bg-[color:var(--app-accent)]",
    violet: "bg-[color:var(--app-accent)]",
    emerald: "bg-emerald-600",
    amber: "bg-amber-500",
    slate: "bg-slate-600",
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
      {progress !== undefined && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className={cn("h-full rounded-full", bars[tone])}
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      )}
    </div>
  );
}

function SectionHeader({
  eyebrow,
  title,
  description,
  href,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
          {eyebrow}
        </p>
        <h2 className="mt-1 text-base font-semibold tracking-[-0.02em] text-slate-950">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
        )}
      </div>
      {href && action && (
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-[color:var(--app-accent-strong)]"
        >
          {action}
          <ArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}

export default async function HomePage() {
  const user = await getOrCreateCurrentUser();
  if (!user) return null;

  const data = await getDashboardData(user.id, user.dailyStudyMinutes);
  const firstName = user.name?.trim().split(/\s+/)[0];
  const todayCompleted = data.today.items.filter(
    (item) => item.completed,
  ).length;
  const todayPercent = data.today.items.length
    ? Math.round((todayCompleted / data.today.items.length) * 100)
    : 0;
  const pendingItems = data.today.items.filter((item) => !item.completed);
  const remainingMinutes = pendingItems.reduce(
    (total, item) => total + item.estimatedMinutes,
    0,
  );
  const examDelta =
    data.latestExam && data.previousComparableExam
      ? Math.round(
          (data.latestExam.totalNet - data.previousComparableExam.totalNet) *
            100,
        ) / 100
      : null;
  const prioritySubjects = [...data.subjects]
    .filter((subject) => subject.totalTopics > 0)
    .sort((a, b) => a.percent - b.percent || a.name.localeCompare(b.name, "tr"))
    .slice(0, 4);
  const maxDailySessions = Math.max(
    1,
    ...data.week.days.map((day) => day.planned),
  );
  const maxRecentNet = Math.max(1, ...data.recentExamNets);

  const coachNotes: Array<{
    title: string;
    description: string;
    tone: "blue" | "emerald" | "amber" | "rose";
  }> = [];

  if (pendingItems[0]) {
    coachNotes.push({
      title: `İlk odağın ${pendingItems[0].subjectName}`,
      description: `${pendingItems[0].topicName} için ${pendingItems[0].estimatedMinutes} dakikalık oturumla güne başlayabilirsin.`,
      tone: "blue",
    });
  } else if (data.today.items.length > 0) {
    coachNotes.push({
      title: "Bugünkü plan tamamlandı",
      description:
        "Yeni oturum eklemek yerine kısa tekrar yapıp günü kapatmak daha dengeli olur.",
      tone: "emerald",
    });
  } else {
    coachNotes.push({
      title: "Bugün için program oluştur",
      description:
        "Günlük süreni belirleyip tamamlanabilir bir plan oluşturduğunda ana ekranın otomatik dolacak.",
      tone: "amber",
    });
  }

  if (prioritySubjects[0] && prioritySubjects[0].percent < 50) {
    coachNotes.push({
      title: `${prioritySubjects[0].name} ilerlemesi düşük`,
      description: `Konu tamamlama oranın %${prioritySubjects[0].percent}. Bu hafta bu derse iki kısa oturum ayırmak dengeyi iyileştirebilir.`,
      tone: prioritySubjects[0].percent < 30 ? "rose" : "amber",
    });
  }

  if (data.week.plannedSessions > 0) {
    if (data.week.compliancePercent < 60) {
      coachNotes.push({
        title: "Haftalık programı sadeleştir",
        description: `Plan uyumun %${data.week.compliancePercent}. Günlük oturumları kısaltmak sürdürülebilirliği artırabilir.`,
        tone: "amber",
      });
    } else if (data.week.compliancePercent >= 80) {
      coachNotes.push({
        title: "Program ritmin güçlü",
        description: `Oturumların %${data.week.compliancePercent}’ini tamamladın. Aynı günlük yoğunluğu koruyabilirsin.`,
        tone: "emerald",
      });
    }
  }

  if (examDelta !== null && Math.abs(examDelta) >= 2) {
    coachNotes.push({
      title:
        examDelta > 0 ? "Deneme netin yükseliyor" : "Son denemede düşüş var",
      description:
        examDelta > 0
          ? `Aynı sınav türündeki önceki denemeye göre ${formatNet(examDelta)} net artış var; mevcut tempoyu koru.`
          : `Önceki ${data.latestExam?.examType} denemene göre ${formatNet(Math.abs(examDelta))} net düşüş var; yanlışlarını incele.`,
      tone: examDelta > 0 ? "emerald" : "rose",
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-6 pb-10">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>Akademik Takip</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-700">Ana Sayfa</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.035em] text-slate-950 sm:text-[29px]">
            {getGreeting()}
            {firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">
            Bugünkü çalışma akışın, güncel ilerlemen ve sıradaki önemli adımın
            burada.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/denemeler?modal=new"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
          >
            <Plus className="size-3.5" />
            Deneme ekle
          </Link>
          <Link
            href="/program"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[color:var(--app-accent)] px-3.5 text-xs font-semibold text-[color:var(--app-accent-foreground)] shadow-sm transition hover:brightness-95"
          >
            <CalendarCheck2 className="size-3.5" />
            Programı aç
          </Link>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <MetricCard
          label="Genel ilerleme"
          value={`%${data.progress.overall.percent}`}
          detail={`${data.progress.overall.completed}/${data.progress.overall.total} konu tamamlandı`}
          icon={Gauge}
          tone="blue"
          progress={data.progress.overall.percent}
        />
        <MetricCard
          label="TYT ilerleme"
          value={`%${data.progress.TYT.percent}`}
          detail={`${data.progress.TYT.completed}/${data.progress.TYT.total} konu`}
          icon={BookOpenCheck}
          tone="blue"
          progress={data.progress.TYT.percent}
        />
        <MetricCard
          label="AYT ilerleme"
          value={`%${data.progress.AYT.percent}`}
          detail={`${data.progress.AYT.completed}/${data.progress.AYT.total} konu`}
          icon={BrainCircuit}
          tone="violet"
          progress={data.progress.AYT.percent}
        />
        <MetricCard
          label="Bugünkü program"
          value={
            data.today.items.length
              ? `${todayCompleted}/${data.today.items.length}`
              : "—"
          }
          detail={
            data.today.items.length
              ? `${data.today.totalMinutes} dk planlandı`
              : "Program bekleniyor"
          }
          icon={CalendarCheck2}
          tone="emerald"
          progress={data.today.items.length ? todayPercent : undefined}
        />
        <MetricCard
          label="Haftalık tempo"
          value={
            data.week.completedMinutes
              ? `${data.week.completedMinutes} dk`
              : "—"
          }
          detail={`${data.week.completedSessions}/${data.week.plannedSessions} oturum tamamlandı`}
          icon={Clock3}
          tone="amber"
          progress={
            data.week.plannedSessions ? data.week.compliancePercent : undefined
          }
        />
        <MetricCard
          label="Son deneme"
          value={formatNet(data.latestExam?.totalNet ?? null)}
          detail={
            data.latestExam
              ? `${data.latestExam.examType} · ${data.latestExam.name}`
              : "Henüz deneme yok"
          }
          icon={FileChartColumn}
          tone="slate"
        />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(310px,0.72fr)]">
        <DashboardPlanList
          items={data.today.items}
          planName={data.today.planName}
          source={data.today.source}
        />

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
          <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                  Günün durumu
                </p>
                <h2 className="mt-1 text-base font-semibold text-slate-950">
                  {data.today.items.length
                    ? todayPercent === 100
                      ? "Plan tamamlandı"
                      : "%" + todayPercent + " tamamlandı"
                    : "Plan bekleniyor"}
                </h2>
              </div>
              <span
                className={cn(
                  "grid size-9 place-items-center rounded-lg ring-1",
                  todayPercent === 100
                    ? "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]"
                    : "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
                )}
              >
                {todayPercent === 100 ? (
                  <CheckCircle2 className="size-4" />
                ) : (
                  <Target className="size-4" />
                )}
              </span>
            </div>

            <div className="mt-5 flex items-end gap-4">
              <div
                className="grid size-24 shrink-0 place-items-center rounded-full p-2"
                style={{
                  background: `conic-gradient(#2563eb ${todayPercent * 3.6}deg, #e2e8f0 0deg)`,
                }}
              >
                <div className="grid size-full place-items-center rounded-full bg-white">
                  <div className="text-center">
                    <p className="text-xl font-semibold tracking-[-0.04em] text-slate-950">
                      %{todayPercent}
                    </p>
                    <p className="text-[9px] font-medium text-slate-400">
                      günlük
                    </p>
                  </div>
                </div>
              </div>
              <div className="min-w-0 flex-1 space-y-3 pb-1">
                <div>
                  <p className="text-[10px] text-slate-400">Kalan oturum</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {pendingItems.length}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">
                    Tahmini kalan süre
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {remainingMinutes ? `${remainingMinutes} dk` : "—"}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-start justify-between gap-4 p-5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                  Son deneme
                </p>
                {data.latestExam ? (
                  <>
                    <div className="mt-2 flex items-baseline gap-2">
                      <p className="text-2xl font-semibold tracking-[-0.04em] text-slate-950">
                        {formatNet(data.latestExam.totalNet)}
                      </p>
                      <span className="text-xs font-medium text-slate-400">
                        net
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {data.latestExam.examType} · {data.latestExam.name}
                    </p>
                  </>
                ) : (
                  <p className="mt-3 text-sm font-medium text-slate-600">
                    Henüz deneme eklenmedi
                  </p>
                )}
              </div>
              {examDelta !== null && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold",
                    examDelta > 0
                      ? "bg-emerald-50 text-emerald-700"
                      : examDelta < 0
                        ? "bg-rose-50 text-rose-700"
                        : "bg-slate-100 text-slate-600",
                  )}
                >
                  {examDelta > 0 ? (
                    <ArrowUpRight className="size-3" />
                  ) : examDelta < 0 ? (
                    <ArrowDownRight className="size-3" />
                  ) : (
                    <Minus className="size-3" />
                  )}
                  {examDelta > 0 ? "+" : ""}
                  {formatNet(examDelta)}
                </span>
              )}
            </div>

            {data.recentExamNets.length > 0 && (
              <div className="flex h-14 items-end gap-1.5 border-t border-slate-100 px-5 pb-3 pt-2">
                {data.recentExamNets.map((net, index) => (
                  <div
                    key={`${net}-${index}`}
                    className={cn(
                      "flex-1 rounded-t-sm",
                      index === data.recentExamNets.length - 1
                        ? "bg-[color:var(--app-accent)]"
                        : "bg-slate-200",
                    )}
                    style={{
                      height: `${Math.max(12, (net / maxRecentNet) * 100)}%`,
                    }}
                    title={`${formatNet(net)} net`}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.05fr_0.9fr_1fr]">
        <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <SectionHeader
            eyebrow="Son 7 gün"
            title="Haftalık çalışma ritmi"
            description={`${data.week.completedMinutes} dakika tamamlanan plan süresi`}
            href="/analiz"
            action="Analizi aç"
          />
          <div className="p-5">
            {data.week.plannedSessions === 0 ? (
              <div className="grid h-44 place-items-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-6 text-center">
                <div>
                  <BarChart3 className="mx-auto size-5 text-slate-400" />
                  <p className="mt-2 text-sm font-medium text-slate-700">
                    Henüz haftalık veri yok
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Program oturumları tamamlandıkça ritmin burada oluşacak.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex h-40 items-end justify-between gap-2">
                  {data.week.days.map((day) => {
                    const plannedHeight =
                      (day.planned / maxDailySessions) * 100;
                    const completedHeight =
                      (day.completed / maxDailySessions) * 100;
                    return (
                      <div
                        key={day.date}
                        className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                      >
                        <div className="relative flex h-full w-full max-w-8 items-end justify-center rounded-t-md bg-slate-100">
                          <div
                            className="absolute bottom-0 w-full rounded-t-md bg-slate-200"
                            style={{
                              height: `${Math.max(day.planned ? 8 : 0, plannedHeight)}%`,
                            }}
                          />
                          <div
                            className="absolute bottom-0 w-full rounded-t-md bg-[color:var(--app-accent)]"
                            style={{
                              height: `${Math.max(day.completed ? 8 : 0, completedHeight)}%`,
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-medium capitalize text-slate-500">
                          {day.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[10px] text-slate-500">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-sm bg-slate-200" />
                      Planlanan
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-sm bg-[color:var(--app-accent)]" />
                      Tamamlanan
                    </span>
                  </div>
                  <span className="font-semibold text-slate-700">
                    %{data.week.compliancePercent} uyum
                  </span>
                </div>
              </>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <SectionHeader
            eyebrow="Ders durumu"
            title="Öncelikli dersler"
            description="Konu ilerlemesi en düşük dersler"
            href="/dersler"
            action="Tümünü gör"
          />
          <div className="divide-y divide-slate-100 px-5 py-1">
            {prioritySubjects.length === 0 ? (
              <div className="grid min-h-48 place-items-center text-center text-xs text-slate-500">
                Ders verisi bulunamadı.
              </div>
            ) : (
              prioritySubjects.map((subject) => (
                <Link
                  key={subject.id}
                  href={`/dersler/${subject.id}`}
                  className="group block py-3.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-[9px] font-bold",
                          subject.examType === "TYT"
                            ? "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                            : "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]",
                        )}
                      >
                        {subject.examType}
                      </span>
                      <span className="truncate text-xs font-semibold text-slate-800 transition group-hover:text-[color:var(--app-accent-strong)]">
                        {subject.name}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-slate-700">
                      %{subject.percent}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        subject.examType === "TYT"
                          ? "bg-[color:var(--app-accent)]"
                          : "bg-[color:var(--app-accent)]",
                      )}
                      style={{ width: `${subject.percent}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[10px] text-slate-400">
                    {subject.completedTopics}/{subject.totalTopics} konu
                    tamamlandı
                  </p>
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <SectionHeader
            eyebrow="Koç notları"
            title="Bugün için öneriler"
            description="Güncel verilerinden oluşturuldu"
          />
          <div className="space-y-2.5 p-4">
            {coachNotes.slice(0, 3).map((note, index) => {
              const tones = {
                blue: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
                emerald: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
                amber: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
                rose: "bg-rose-50 text-rose-700 ring-rose-100",
              };

              return (
                <div
                  key={`${note.title}-${index}`}
                  className="rounded-lg border border-slate-200 p-3.5"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-md ring-1",
                        tones[note.tone],
                      )}
                    >
                      {index === 0 ? (
                        <Target className="size-3.5" />
                      ) : index === 1 ? (
                        <Lightbulb className="size-3.5" />
                      ) : (
                        <Sparkles className="size-3.5" />
                      )}
                    </span>
                    <div>
                      <h3 className="text-xs font-semibold text-slate-900">
                        {note.title}
                      </h3>
                      <p className="mt-1 text-[11px] leading-[1.55] text-slate-500">
                        {note.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </section>
    </div>
  );
}
