import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  CalendarPlus,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Flame,
  Search,
  Sparkles,
  Target,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TopicRow } from "@/components/topic-row";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";
import { getSubjectWithProgress } from "@/lib/progress";

type TopicFilter = "Tümü" | "Bekleyen" | "Tamamlanan";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function buildTopicHref(subjectId: string, filter: TopicFilter, query: string) {
  const search = new URLSearchParams();
  if (filter === "Bekleyen") search.set("durum", "bekleyen");
  if (filter === "Tamamlanan") search.set("durum", "tamamlanan");
  if (query) search.set("q", query);
  const suffix = search.toString();
  return suffix ? `/dersler/${subjectId}?${suffix}` : `/dersler/${subjectId}`;
}

function ProgressBar({
  value,
  examType,
  size = "default",
}: {
  value: number;
  examType: string;
  size?: "default" | "large";
}) {
  const safeValue = Math.min(100, Math.max(0, value));

  return (
    <div
      className={cn(
        "overflow-hidden rounded-full bg-slate-100",
        size === "large" ? "h-2.5" : "h-2",
      )}
      role="progressbar"
      aria-label={`Yüzde ${safeValue} tamamlandı`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={safeValue}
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
  icon: typeof Target;
  tone: "blue" | "violet" | "emerald";
}) {
  const tones = {
    blue: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    violet: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
    emerald: "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)] ring-[color:var(--app-border)]",
  };

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex items-start justify-between gap-4">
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

export default async function SubjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ subjectId: string }>;
  searchParams?:
    | Promise<{ durum?: string | string[]; q?: string | string[] }>
    | { durum?: string | string[]; q?: string | string[] };
}) {
  const { subjectId } = await params;
  const user = await getOrCreateCurrentUser();
  if (!user) return null;

  const [subject, resolvedSearchParams] = await Promise.all([
    getSubjectWithProgress(user.id, subjectId),
    searchParams,
  ]);
  if (!subject) notFound();

  const requestedFilter = Array.isArray(resolvedSearchParams?.durum)
    ? resolvedSearchParams.durum[0]
    : resolvedSearchParams?.durum;
  const filter: TopicFilter =
    requestedFilter === "bekleyen"
      ? "Bekleyen"
      : requestedFilter === "tamamlanan"
        ? "Tamamlanan"
        : "Tümü";
  const requestedQuery = Array.isArray(resolvedSearchParams?.q)
    ? resolvedSearchParams.q[0]
    : resolvedSearchParams?.q;
  const query = requestedQuery?.trim() ?? "";
  const normalizedQuery = query.toLocaleLowerCase("tr-TR");

  const completedTopics = subject.topics.filter(
    (topic) => topic.progress?.completed ?? false,
  );
  const pendingTopics = subject.topics.filter(
    (topic) => !(topic.progress?.completed ?? false),
  );
  const summary = { overall: { percent: subject.percent } };
  const inProgressTopics = pendingTopics.filter(
    (topic) =>
      topic.progress?.mastery !== null && topic.progress?.mastery !== undefined,
  );
  const masteryValues = subject.topics
    .map((topic) => topic.progress?.mastery)
    .filter((value): value is number => typeof value === "number");
  const averageMastery = masteryValues.length
    ? (
        masteryValues.reduce((total, value) => total + value, 0) /
        masteryValues.length
      ).toFixed(1)
    : "—";
  const nextTopic = pendingTopics[0];
  const remainingCount = Math.max(
    0,
    subject.totalTopics - subject.completedTopics,
  );

  const visibleTopics = subject.topics.filter((topic) => {
    const completed = topic.progress?.completed ?? false;
    const matchesFilter =
      filter === "Tümü" ||
      (filter === "Bekleyen" && !completed) ||
      (filter === "Tamamlanan" && completed);
    const matchesSearch =
      !normalizedQuery ||
      topic.name.toLocaleLowerCase("tr-TR").includes(normalizedQuery);
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-7 pb-10">
      <header>
        <Link
          href="/dersler"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="size-4" />
          Derslere dön
        </Link>

        <div className="mt-4 flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge
                variant="secondary"
                className={cn(
                  "rounded-md border-0 px-2.5 py-1 text-xs font-semibold",
                  subject.examType === "TYT"
                    ? "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                    : "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]",
                )}
              >
                {subject.examType}
              </Badge>
              {subject.category && (
                <span className="text-sm font-medium text-slate-500">
                  {subject.category}
                </span>
              )}
            </div>
            <h1 className="mt-2.5 text-2xl font-semibold tracking-[-0.035em] text-slate-950 sm:text-[30px]">
              {subject.name}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">
              Konu durumunu güncelle, hâkimiyet seviyeni değerlendir ve bir
              sonraki çalışma adımını netleştir.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href={`/program?ders=${subject.id}`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent)] focus-visible:ring-offset-2"
            >
              <CalendarPlus className="size-4" />
              Programa ekle
            </Link>
            {nextTopic && (
              <a
                href="#konular"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-4 text-sm font-medium text-[color:var(--app-accent-foreground)] shadow-sm transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent)] focus-visible:ring-offset-2"
              >
                Çalışmaya devam et
                <ArrowRight className="size-4" />
              </a>
            )}
          </div>
        </div>
      </header>

      <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="grid lg:grid-cols-[1.45fr_1fr]">
          <div className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-5">
              <div>
                <p className="text-[13px] font-medium text-slate-500">
                  Ders ilerlemesi
                </p>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-4xl font-semibold tracking-[-0.05em] text-slate-950">
                    %{subject.percent}
                  </span>
                  <span className="text-sm font-medium text-slate-500">
                    tamamlandı
                  </span>
                </div>
              </div>
              <span
                className={cn(
                  "grid size-10 place-items-center rounded-xl",
                  subject.examType === "TYT"
                    ? "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]"
                    : "bg-[color:var(--app-accent-soft)] text-[color:var(--app-accent-strong)]",
                )}
              >
                <BookOpen className="size-5" />
              </span>
            </div>
            <div className="mt-5">
              <ProgressBar
                value={subject.percent}
                examType={subject.examType}
                size="large"
              />
              <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
                <span>{subject.completedTopics} konu tamamlandı</span>
                <span>{remainingCount} konu kaldı</span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 bg-slate-50/60 p-5 sm:p-6 lg:border-l lg:border-t-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Sparkles className="size-4 text-[color:var(--app-accent-strong)]" />
              Çalışma odağı
            </div>
            {nextTopic ? (
              <>
                <p className="mt-3 text-base font-semibold text-slate-950">
                  {nextTopic.name}
                </p>
                <p className="mt-1 text-sm leading-5 text-slate-500">
                  Sıradaki tamamlanmamış konu. Önce kısa tekrar, ardından soru
                  çözümüyle ilerle.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {nextTopic.zorluk && (
                    <span className="rounded-md bg-white px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                      {nextTopic.zorluk}
                    </span>
                  )}
                  {nextTopic.uzunluk && (
                    <span className="rounded-md bg-white px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                      {nextTopic.uzunluk}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="mt-3 flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                <p className="text-sm leading-5 text-slate-600">
                  Tüm konular tamamlandı. Şimdi deneme ve periyodik tekrar
                  planına geçebilirsin.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section
        className="grid gap-3 sm:grid-cols-3"
        aria-label="Ders performans özeti"
      >
        <MetricCard
          label="Tamamlanan konu"
          value={String(subject.completedTopics)}
          detail={`${subject.totalTopics} konudan tamamlandi`}
          icon={Target}
          tone="blue"
        />
        <MetricCard
          label="Ortalama hâkimiyet"
          value={
            averageMastery === "—" ? averageMastery : `${averageMastery}/5`
          }
          detail={`${masteryValues.length} konu değerlendirildi`}
          icon={Brain}
          tone="violet"
        />
        <MetricCard
          label="Aktif çalışma"
          value={String(inProgressTopics.length)}
          detail={`${summary.overall.percent}% genel hazırlık seviyesi`}
          icon={Flame}
          tone="emerald"
        />
      </section>

      <section
        id="konular"
        className="scroll-mt-6 overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      >
        <div className="border-b border-slate-200 px-4 py-5 sm:px-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold text-slate-950">
                  Konu listesi
                </h2>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {subject.topics.length}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Tamamladığın konuları işaretle ve hâkimiyet dereceni yıldızlarla
                kaydet.
              </p>
            </div>

            <form
              method="get"
              className="flex w-full flex-col gap-2 sm:flex-row xl:w-auto"
            >
              {filter !== "Tümü" && (
                <input
                  type="hidden"
                  name="durum"
                  value={filter.toLocaleLowerCase("tr-TR")}
                />
              )}
              <label className="relative block sm:w-64">
                <span className="sr-only">Konu ara</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  name="q"
                  defaultValue={query}
                  placeholder="Konu ara..."
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-border)]"
                />
              </label>
              <button
                type="submit"
                className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent)] focus-visible:ring-offset-2"
              >
                Ara
              </button>
            </form>
          </div>

          <nav
            className="mt-4 flex flex-wrap gap-1"
            aria-label="Konu durumuna göre filtrele"
          >
            {(["Tümü", "Bekleyen", "Tamamlanan"] as const).map((item) => {
              const count =
                item === "Tümü"
                  ? subject.topics.length
                  : item === "Bekleyen"
                    ? pendingTopics.length
                    : completedTopics.length;

              return (
                <Link
                  key={item}
                  href={buildTopicHref(subject.id, item, query)}
                  aria-current={filter === item ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition",
                    filter === item
                      ? "bg-[color:var(--app-accent)] text-[color:var(--app-accent-foreground)]"
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
                  )}
                >
                  {item}
                  <span
                    className={cn(
                      "text-xs",
                      filter === item ? "text-slate-300" : "text-slate-400",
                    )}
                  >
                    {count}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {visibleTopics.length > 0 ? (
          <div className="divide-y divide-slate-100 px-4 sm:px-5">
            {visibleTopics.map((topic) => (
              <TopicRow
                key={topic.id}
                topicId={topic.id}
                name={topic.name}
                zorluk={topic.zorluk}
                uzunluk={topic.uzunluk}
                initialCompleted={topic.progress?.completed ?? false}
                initialMastery={topic.progress?.mastery ?? null}
              />
            ))}
          </div>
        ) : (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-xl bg-slate-100 text-slate-500">
              {filter === "Tamamlanan" ? (
                <CheckCircle2 className="size-5" />
              ) : (
                <CircleDashed className="size-5" />
              )}
            </span>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">
              Konu bulunamadı
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              Arama metnini veya durum filtresini değiştirerek tekrar
              deneyebilirsin.
            </p>
            <Link
              href={`/dersler/${subject.id}`}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--app-accent-strong)] hover:text-[color:var(--app-accent)]"
            >
              Tüm konuları göster
              <ArrowRight className="size-4" />
            </Link>
          </div>
        )}
      </section>

      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Clock3 className="size-3.5" />
        İlerleme bilgileri konu durumları güncellendikçe otomatik hesaplanır.
      </div>
    </div>
  );
}
