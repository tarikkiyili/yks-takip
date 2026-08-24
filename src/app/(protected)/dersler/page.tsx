import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  Search,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";
import {
  getSubjectsWithProgress,
  type SubjectWithProgress,
} from "@/lib/progress";

type ExamFilter = "Tümü" | "TYT" | "AYT";
type SortMode = "progress_asc" | "progress_desc" | "name";

type EnhancedSubject = SubjectWithProgress & {
  lastStudiedAt?: Date | string | null;
  priority?: "Yüksek" | "Orta" | "Düşük" | null;
  difficulty?: "Zor" | "Orta" | "Kolay" | null;
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function getFilterHref(filter: ExamFilter, sort: SortMode) {
  const params = new URLSearchParams();
  if (filter !== "Tümü") params.set("sinav", filter);
  if (sort !== "progress_asc") params.set("sira", sort);
  const query = params.toString();
  return query ? `/dersler?${query}` : "/dersler";
}

function getSortHref(filter: ExamFilter, sort: SortMode) {
  const params = new URLSearchParams();
  if (filter !== "Tümü") params.set("sinav", filter);
  if (sort !== "progress_asc") params.set("sira", sort);
  const query = params.toString();
  return query ? `/dersler?${query}` : "/dersler";
}

function sortSubjects(subjects: EnhancedSubject[], sort: SortMode) {
  return [...subjects].sort((a, b) => {
    if (sort === "progress_desc") return b.percent - a.percent;
    if (sort === "name") return a.name.localeCompare(b.name, "tr");
    return a.percent - b.percent;
  });
}

function formatLastStudy(value?: Date | string | null) {
  if (!value) return "Henüz çalışma yok";

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Henüz çalışma yok";

  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getFocusState(subject: EnhancedSubject) {
  if (subject.priority) return subject.priority;
  if (subject.percent < 30) return "Yüksek";
  if (subject.percent < 70) return "Orta";
  return "Düşük";
}

function getDifficulty(subject: EnhancedSubject) {
  if (subject.difficulty) return subject.difficulty;
  if (subject.percent < 35) return "Zor";
  if (subject.percent < 75) return "Orta";
  return "Kolay";
}

function ProgressBar({ value, examType }: { value: number; examType: string }) {
  const safeValue = Math.min(100, Math.max(0, value));

  return (
    <div
      className="h-2 overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={safeValue}
      aria-label={`Yüzde ${safeValue} tamamlandı`}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all duration-500",
          examType === "TYT" ? "bg-[color:var(--app-accent)]" : "bg-[color:var(--app-accent)]",
        )}
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof BookOpen;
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
          <p className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-slate-950">
            {value}
          </p>
          <p className="mt-1 text-xs text-slate-500">{detail}</p>
        </div>
        <div className={cn("rounded-lg p-2 ring-1", tones[tone])}>
          <Icon className="size-4" strokeWidth={1.9} />
        </div>
      </div>
    </div>
  );
}

function SubjectCard({ subject }: { subject: EnhancedSubject }) {
  const focus = getFocusState(subject);
  const difficulty = getDifficulty(subject);
  const remaining = Math.max(0, subject.totalTopics - subject.completedTopics);

  return (
    <Link
      href={`/dersler/${subject.id}`}
      className="group flex min-h-[248px] flex-col rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_24px_rgba(15,23,42,0.07)] focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent)] focus-visible:ring-offset-2"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="secondary"
              className={cn(
                "rounded-md border-0 px-2 py-0.5 text-[11px] font-semibold",
                subject.examType === "TYT"
                  ? "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                  : "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]",
              )}
            >
              {subject.examType}
            </Badge>
            <span className="text-xs text-slate-400">•</span>
            <span className="truncate text-xs font-medium text-slate-500">
              {subject.category || "Genel"}
            </span>
          </div>
          <h3 className="mt-3 text-lg font-semibold tracking-[-0.02em] text-slate-950">
            {subject.name}
          </h3>
        </div>
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 transition group-hover:border-[color:var(--app-accent)] group-hover:bg-[color:var(--app-accent-soft)] group-hover:text-[color:var(--app-accent-strong)]">
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-end justify-between gap-3">
          <div>
            <span className="text-2xl font-semibold tracking-[-0.04em] text-slate-950">
              %{subject.percent}
            </span>
            <span className="ml-1.5 text-xs font-medium text-slate-500">
              tamamlandı
            </span>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {subject.completedTopics}/{subject.totalTopics} konu
          </span>
        </div>
        <ProgressBar value={subject.percent} examType={subject.examType} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-slate-400">
            Odak
          </p>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <span
              className={cn(
                "size-1.5 rounded-full",
                focus === "Yüksek"
                  ? "bg-rose-500"
                  : focus === "Orta"
                    ? "bg-amber-500"
                    : "bg-emerald-500",
              )}
            />
            {focus} öncelik
          </div>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-slate-400">
            Seviye
          </p>
          <p className="mt-1.5 text-xs font-medium text-slate-700">
            {difficulty}
          </p>
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-xs text-slate-500">
        <span className="flex min-w-0 items-center gap-1.5">
          <Clock3 className="size-3.5 shrink-0" />
          <span className="truncate">
            {formatLastStudy(subject.lastStudiedAt)}
          </span>
        </span>
        <span className="shrink-0 font-medium text-slate-600">
          {remaining === 0 ? "Tamamlandı" : `${remaining} konu kaldı`}
        </span>
      </div>
    </Link>
  );
}

function SubjectSection({
  title,
  description,
  subjects,
  examType,
}: {
  title: string;
  description: string;
  subjects: EnhancedSubject[];
  examType: "TYT" | "AYT";
}) {
  if (subjects.length === 0) return null;

  const average = Math.round(
    subjects.reduce((total, subject) => total + subject.percent, 0) /
      subjects.length,
  );

  return (
    <section aria-labelledby={`${examType.toLowerCase()}-title`}>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                "grid size-8 place-items-center rounded-lg",
                examType === "TYT"
                  ? "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                  : "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]",
              )}
            >
              <BookOpen className="size-4" />
            </span>
            <h2
              id={`${examType.toLowerCase()}-title`}
              className="text-base font-semibold text-slate-950"
            >
              {title}
            </h2>
          </div>
          <p className="mt-1.5 pl-[42px] text-sm text-slate-500">
            {description}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 sm:pb-0.5">
          <span>{subjects.length} ders</span>
          <span className="text-slate-300">•</span>
          <span>Ortalama %{average}</span>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {subjects.map((subject) => (
          <SubjectCard key={subject.id} subject={subject} />
        ))}
      </div>
    </section>
  );
}

function EmptyState({ filter }: { filter: ExamFilter }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <span className="mx-auto grid size-11 place-items-center rounded-xl bg-slate-100 text-slate-500">
        <Search className="size-5" />
      </span>
      <h2 className="mt-4 text-base font-semibold text-slate-900">
        Ders bulunamadı
      </h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
        {filter === "Tümü"
          ? "Henüz hesabına tanımlanmış bir ders yok."
          : `${filter} grubunda henüz tanımlanmış bir ders yok.`}
      </p>
    </div>
  );
}

export default async function DerslerPage({
  searchParams,
}: {
  searchParams?:
    | Promise<{ sinav?: string | string[]; sira?: string | string[] }>
    | { sinav?: string | string[]; sira?: string | string[] };
}) {
  const user = await getOrCreateCurrentUser();
  if (!user) return null;

  const subjects = (await getSubjectsWithProgress(
    user.id,
  )) as EnhancedSubject[];
  const resolvedSearchParams = await searchParams;
  const requestedFilter = Array.isArray(resolvedSearchParams?.sinav)
    ? resolvedSearchParams.sinav[0]
    : resolvedSearchParams?.sinav;
  const filter: ExamFilter =
    requestedFilter === "TYT" || requestedFilter === "AYT"
      ? requestedFilter
      : "Tümü";
  const requestedSort = Array.isArray(resolvedSearchParams?.sira)
    ? resolvedSearchParams.sira[0]
    : resolvedSearchParams?.sira;
  const sort: SortMode =
    requestedSort === "progress_desc" || requestedSort === "name"
      ? requestedSort
      : "progress_asc";

  const tytSubjects = sortSubjects(
    subjects.filter((subject) => subject.examType === "TYT"),
    sort,
  );
  const aytSubjects = sortSubjects(
    subjects.filter((subject) => subject.examType === "AYT"),
    sort,
  );
  const visibleTyt = filter === "AYT" ? [] : tytSubjects;
  const visibleAyt = filter === "TYT" ? [] : aytSubjects;
  const totalTopics = subjects.reduce(
    (total, subject) => total + subject.totalTopics,
    0,
  );
  const completedTopics = subjects.reduce(
    (total, subject) => total + subject.completedTopics,
    0,
  );
  const overallProgress = totalTopics
    ? Math.round((completedTopics / totalTopics) * 100)
    : 0;
  const focusSubjects = subjects.filter(
    (subject) => getFocusState(subject) === "Yüksek",
  );
  const completedSubjects = subjects.filter(
    (subject) => subject.percent === 100,
  ).length;
  const hasVisibleSubjects = visibleTyt.length > 0 || visibleAyt.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-7 pb-10">
      <header className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>Akademik Takip</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-700">Dersler</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-[28px]">
            Ders ilerlemen
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">
            TYT ve AYT konularındaki durumunu gör, önceliklerini belirle ve
            kaldığın yerden devam et.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href="/ayarlar"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent)] focus-visible:ring-offset-2"
          >
            <SlidersHorizontal className="size-4" />
            Görünümü düzenle
          </Link>
          <Link
            href="/program"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-4 text-sm font-medium text-[color:var(--app-accent-foreground)] shadow-sm transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent)] focus-visible:ring-offset-2"
          >
            <CalendarDays className="size-4" />
            Programı aç
          </Link>
        </div>
      </header>

      <section
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Ders özeti"
      >
        <SummaryCard
          label="Genel ilerleme"
          value={`%${overallProgress}`}
          detail={`${completedTopics} / ${totalTopics} konu tamamlandı`}
          icon={Target}
          tone="blue"
        />
        <SummaryCard
          label="Aktif dersler"
          value={String(subjects.length)}
          detail={`${tytSubjects.length} TYT · ${aytSubjects.length} AYT`}
          icon={BookOpen}
          tone="violet"
        />
        <SummaryCard
          label="Tamamlanan"
          value={String(completedSubjects)}
          detail={
            completedSubjects
              ? "Ders hedefine ulaştı"
              : "İlk tamamlanmayı bekliyor"
          }
          icon={CheckCircle2}
          tone="emerald"
        />
        <SummaryCard
          label="Öncelikli odak"
          value={String(focusSubjects.length)}
          detail={focusSubjects[0]?.name || "Kritik açık görünmüyor"}
          icon={CircleAlert}
          tone="amber"
        />
      </section>

      {focusSubjects.length > 0 && (
        <aside className="flex flex-col gap-3 rounded-xl border border-[color:var(--app-border)] bg-[color:var(--app-accent-soft)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-white text-[color:var(--app-accent-strong)] ring-1 ring-[color:var(--app-border)]">
              <Sparkles className="size-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Bugünün odak önerisi
              </p>
              <p className="mt-0.5 text-sm text-slate-600">
                {focusSubjects[0].name} ilerlemen diğer derslere göre geride.
                Programına kısa bir konu + soru bloğu ekleyebilirsin.
              </p>
            </div>
          </div>
          <Link
            href={`/dersler/${focusSubjects[0].id}`}
            className="ml-11 inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[color:var(--app-accent-strong)] hover:text-[color:var(--app-accent)] sm:ml-0"
          >
            Derse git
            <ArrowRight className="size-4" />
          </Link>
        </aside>
      )}

      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <nav
          className="inline-flex w-fit rounded-lg bg-slate-100 p-1"
          aria-label="Sınav türüne göre filtrele"
        >
          {(["Tümü", "TYT", "AYT"] as const).map((item) => (
            <Link
              key={item}
              href={getFilterHref(item, sort)}
              aria-current={filter === item ? "page" : undefined}
              className={cn(
                "rounded-md px-3.5 py-1.5 text-sm font-medium transition",
                filter === item
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-500 hover:text-slate-800",
              )}
            >
              {item}
            </Link>
          ))}
        </nav>

        <details className="group relative">
          <summary className="inline-flex h-9 min-w-44 cursor-pointer list-none items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            {sort === "name"
              ? "Ders adına göre"
              : sort === "progress_desc"
                ? "En ileride olanlar"
                : "Öncelikli dersler"}
            <ChevronDown className="size-4 text-slate-400 transition group-open:rotate-180" />
          </summary>
          <div className="absolute right-0 z-20 mt-2 w-52 overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10">
            {(
              [
                ["progress_asc", "Öncelikli dersler"],
                ["progress_desc", "En ileride olanlar"],
                ["name", "Ders adına göre"],
              ] as const
            ).map(([value, label]) => (
              <Link
                key={value}
                href={getSortHref(filter, value)}
                className={cn(
                  "block rounded-md px-3 py-2 text-sm transition hover:bg-slate-50",
                  sort === value
                    ? "font-medium text-[color:var(--app-accent-strong)]"
                    : "text-slate-600",
                )}
              >
                {label}
              </Link>
            ))}
          </div>
        </details>
      </div>

      {!hasVisibleSubjects ? (
        <EmptyState filter={filter} />
      ) : (
        <div className="flex flex-col gap-9">
          <SubjectSection
            title="TYT Dersleri"
            description="Temel yeterlilik konularındaki ilerleme ve çalışma önceliklerin."
            subjects={visibleTyt}
            examType="TYT"
          />
          <SubjectSection
            title="AYT Dersleri"
            description="Alan yeterlilik konularındaki ilerleme ve çalışma önceliklerin."
            subjects={visibleAyt}
            examType="AYT"
          />
        </div>
      )}
    </div>
  );
}
