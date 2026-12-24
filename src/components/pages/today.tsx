"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle, CalendarRange, CheckCircle2, ClipboardList, Flame, Lightbulb, Play, Plus, Repeat2, TrendingDown, TrendingUp,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { PlanRow } from "@/components/shared/plan-row";
import { QuestionSheet } from "@/components/shared/question-form";
import { SubjectMark, subjectName } from "@/components/shared/subject";
import { Todos } from "@/components/shared/todos";
import { Page } from "@/components/shell/page";
import { Button, LinkButton } from "@/components/ui/button";
import { Rings } from "@/components/ui/ring";
import { Badge, Bar, Card, Empty, IconTile, MoreLink, RowLink, Section } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { catchUpPlan } from "@/lib/actions";
import { diffDays, formatDay, longDay, weekStart, addDays } from "@/lib/dates";
import { byNewest, isFullExam, totalNet } from "@/lib/exams";
import { formatInt, formatMinutes, formatNet, formatRank, signed } from "@/lib/format";
import { reviewQueue } from "@/lib/review";
import { routineSubject } from "@/lib/schedule";
import { activeDays, advice, allProgress, dayStats, streakOf, sumProgress, todayPlanItems, trackEstimate } from "@/lib/stats";
import { update, useData, useToday } from "@/lib/store";
import type { AppData } from "@/lib/store/types";
import { setTimer, useTimer, type TimerState } from "@/lib/timer";
import { getTopic } from "@/lib/yks/curriculum";
import { cn } from "@/lib/utils";

function greeting(name: string) {
  const hour = new Date().getHours();
  const text = hour < 5 ? "İyi geceler" : hour < 12 ? "Günaydın" : hour < 18 ? "İyi günler" : "İyi akşamlar";
  const first = name.trim().split(/\s+/)[0];
  return first ? `${text}, ${first}` : text;
}

const ADVICE_ICON = { accent: Lightbulb, good: CheckCircle2, warn: AlertTriangle, bad: TrendingDown };

const dueReviews = (data: AppData, today: string) => reviewQueue(data).filter((item) => item.review.next <= today).length;
const hasUnsavedFocus = (timer: TimerState) => timer.pending > 0 || (timer.phase === "focus" && timer.elapsed > 0);

export function TodayPage() {
  const data = useData();
  const today = useToday();
  const [adding, setAdding] = useState(false);
  return (
    <Page
      title="Bugün"
      subtitle={`${greeting(data.profile.name)}. ${longDay(today)}`}
      action={<Button variant="tinted" onClick={() => setAdding(true)}><Plus className="size-4.5" aria-hidden />Soru ekle</Button>}
    >
      {/* Telefonda tek sütun: önce şimdi yapılacak iş, sonra günün durumu, en altta genel gidişat. */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.35fr_1fr]">
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-8">
          <NextStep />
          <TodayPlan />
          <div className="min-w-0 max-lg:order-1"><Section title="Yapılacaklar"><Todos /></Section></div>
        </div>
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-8">
          <Overview />
          <Suggestions />
        </div>
      </div>
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <ExamStatus />
        <TopicStatus />
      </div>
      <QuestionSheet open={adding} onClose={() => setAdding(false)} />
    </Page>
  );
}

/** Ekranın en üstünde tek iş, tek düğme: "şimdi ne yapayım?" sorusunun cevabı. */
function NextStep() {
  const data = useData();
  const today = useToday();
  const router = useRouter();
  const timer = useTimer();
  const { plan, items } = todayPlanItems(data, today);
  const next = items.find((item) => !item.done);
  const due = dueReviews(data, today);
  const clock = { href: "/calisma-gunlugu", label: "Sayacı aç" };

  if (timer.startedAt !== null || hasUnsavedFocus(timer)) {
    const text = timer.mode === "exam" ? `${timer.exam ?? "TYT"} denemesi sürüyor` : timer.startedAt === null ? "Kaydedilmemiş çalışman var" : timer.phase === "focus" ? "Çalışman sürüyor" : "Moladasın";
    return (
      <StepCard leading={<SubjectMark id={timer.subjectId} />} title={text} detail={timer.mode === "exam" ? "Süre sayaçta işliyor" : subjectName(timer.subjectId)}>
        <LinkButton href={clock.href} className="grow">Sayaca dön</LinkButton>
      </StepCard>
    );
  }
  if (!plan) {
    return (
      <StepCard leading={<IconTile icon={CalendarRange} />} title="Programını oluştur" detail="Günlük süreni seç; kalan konuların günlere dağıtılsın.">
        <LinkButton href="/program?yeni=1" className="grow">Program oluştur</LinkButton>
        <LinkButton href={clock.href} variant="gray" className="grow">{clock.label}</LinkButton>
      </StepCard>
    );
  }
  if (next) {
    const subjectId = getTopic(next.topicId)?.subjectId ?? routineSubject(next.title);
    return (
      <StepCard
        label="Sırada"
        leading={next.kind === "exam" ? <IconTile icon={ClipboardList} /> : next.kind === "routine" ? <IconTile icon={Repeat2} /> : <SubjectMark id={subjectId} />}
        title={next.title} detail={`${subjectId ? `${subjectName(subjectId)}, ` : ""}${formatMinutes(next.minutes)}`}
      >
        <Button
          className="grow"
          onClick={() => {
            setTimer((state) => ({ ...state, subjectId }));
            router.push(clock.href);
          }}
        >
          <Play className="size-4" fill="currentColor" aria-hidden />Çalışmaya başla
        </Button>
      </StepCard>
    );
  }
  const title = items.length ? "Bugünkü programı bitirdin" : "Bugün için oturum yok";
  return (
    <StepCard
      leading={<IconTile icon={CheckCircle2} tone="good" />} title={title}
      detail={due ? `${due} konunun tekrar günü geldi. Kısa bir tekrarla günü kapat.` : "Dinlenebilir veya serbest çalışabilirsin."}
    >
      {due > 0 && <LinkButton href="/tekrar" className="grow">Tekrara başla</LinkButton>}
      <LinkButton href={clock.href} variant={due ? "gray" : "tinted"} className="grow">{clock.label}</LinkButton>
    </StepCard>
  );
}

function StepCard({
  label, leading, title, detail, children,
}: {
  label?: string;
  leading: ReactNode;
  title: string;
  detail: string;
  children: ReactNode;
}) {
  return (
    <Card className="@container min-w-0 p-5">
      <section className="flex flex-wrap items-center gap-4" aria-labelledby="siradaki-is">
        <div className="flex min-w-0 flex-1 basis-56 items-center gap-3.5">
          {leading}
          <div className="min-w-0 flex-1">
            {label && <p className="t-foot text-ink-2">{label}</p>}
            <h2 id="siradaki-is" className="t-title text-balance break-words">{title}</h2>
            <p className="t-sub mt-0.5 text-ink-2">{detail}</p>
          </div>
        </div>
        <div className="flex grow flex-wrap gap-2 @md:grow-0">{children}</div>
      </section>
    </Card>
  );
}

function Overview() {
  const data = useData();
  const today = useToday();
  const { goals, profile } = data;
  const [stat] = dayStats(data, today, today);
  const { items } = todayPlanItems(data, today);
  const done = items.filter((item) => item.done).length;
  const days = useMemo(() => activeDays(data), [data]);
  const streak = streakOf(days, today);
  const left = diffDays(today, profile.examDay);
  const week = Array.from({ length: 7 }, (_, index) => addDays(weekStart(today), index));

  const rings = [
    { label: "Çalışma", value: stat.minutes, goal: goals.dailyMinutes, color: "var(--ring-time)", text: formatMinutes(stat.minutes), of: formatMinutes(goals.dailyMinutes) },
    { label: "Soru", value: stat.questions, goal: goals.dailyQuestions, color: "var(--ring-question)", text: formatInt(stat.questions), of: formatInt(goals.dailyQuestions) },
    // Bugüne oturum yoksa "0 / 0" yazan bir halka bir şey anlatmaz.
    ...(items.length ? [{ label: "Program", value: done, goal: items.length, color: "var(--ring-plan)", text: String(done), of: String(items.length) }] : []),
  ];

  return (
    <Card className="@container min-w-0 p-5">
      <div className="grid grid-cols-1 items-center gap-x-8 gap-y-5 @xl:grid-cols-[auto_1fr]">
      <div className="flex min-w-0 items-center gap-4 sm:gap-6">
        <Rings
          rings={rings} size={136} stroke={14} className="min-w-24 shrink-[8]"
          label={rings.map((ring) => `${ring.label}: ${ring.text}, hedef ${ring.of}`).join("; ")}
        />
        <dl className="flex min-w-0 flex-col gap-3">
          {rings.map((ring) => (
            <div key={ring.label}>
              <dt className="t-foot flex items-center gap-1.5 text-ink-2">
                <span className="size-2 rounded-full" style={{ background: ring.color }} aria-hidden />{ring.label}
              </dt>
              <dd className="t-headline num">{ring.text} <span className="t-foot font-normal text-ink-2">/ {ring.of}</span></dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex min-w-0 flex-col gap-4 border-t-[0.5px] pt-5 @xl:border-l-[0.5px] @xl:border-t-0 @xl:pl-8 @xl:pt-0">
        <div>
          {left > 0 ? (
            <>
              <p className="num text-[2.75rem] font-bold leading-none tracking-[-0.04em]">{left}</p>
              <p className="t-sub mt-1.5 text-ink-2">gün sonra TYT, {formatDay(profile.examDay, { day: "numeric", month: "long", weekday: "long" })}</p>
            </>
          ) : (
            <>
              <p className="t-large">{left === 0 ? "Bugün sınav günü" : "Sınav geride kaldı"}</p>
              <p className="t-sub mt-1 text-ink-2">{left === 0 ? "Başarılar. Kendine güven." : "Yeni sınav tarihini Ayarlar'dan girebilirsin."}</p>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="t-sub flex items-center gap-2 font-medium">
            <Flame className={cn("size-5", streak.current ? "text-(--ring-question)" : "text-ink-3")} fill={streak.current ? "currentColor" : "none"} aria-hidden />
            {streak.current ? `${streak.current} gündür aralıksız` : "Bugün yeni bir seri başlat"}
          </p>
          <ul className="flex min-w-0 max-w-full gap-1.5" aria-label="Bu hafta çalışılan günler">
            {week.map((day) => (
              <li
                key={day} aria-label={`${formatDay(day, { weekday: "long" })}: ${days.has(day) ? "çalışıldı" : "kayıt yok"}`}
                className={cn(
                  "t-cap grid aspect-square w-7 min-w-0 shrink place-items-center rounded-full font-semibold",
                  days.has(day) ? "bg-accent text-on-accent" : "bg-fill text-ink-2",
                  day === today && !days.has(day) && "shadow-[inset_0_0_0_2px_var(--accent)]",
                )}
              >
                {formatDay(day, { weekday: "narrow" })}
              </li>
            ))}
          </ul>
        </div>
      </div>
      </div>
    </Card>
  );
}

function TodayPlan() {
  const data = useData();
  const today = useToday();
  const { plan, items, overdue } = todayPlanItems(data, today);
  const left = items.filter((item) => !item.done).reduce((sum, item) => sum + item.minutes, 0);
  // Programı olmayana ne yapacağını üstteki kart söyler.
  if (!plan) return null;
  return (
    <Section
      title="Bugünün programı"
      detail={items.length ? (left ? `${formatMinutes(left)} kaldı` : "Hepsi tamam") : undefined}
      action={<MoreLink href="/program">Tüm program</MoreLink>}
    >
      <Card>
        {overdue.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-card bg-warn-soft px-4 py-3">
            <p className="t-sub min-w-0 flex-1 basis-48 font-medium text-warn">{overdue.length} oturum geçmişte kaldı</p>
            <Button
              size="sm" variant="gray"
              onClick={() => {
                const before = plan;
                update((current) => catchUpPlan(current, plan.id, today));
                toast("Geciken oturumlar dağıtıldı", () =>
                  update((current) => ({ ...current, plans: current.plans.map((item) => (item.id === before.id ? before : item)) })),
                );
              }}
            >
              Önümdeki günlere dağıt
            </Button>
          </div>
        )}
        {items.length ? (
          <ul className="rows [--row-inset:3.5rem]">
            {items.map((item) => <PlanRow key={item.id} item={item} planId={plan.id} />)}
          </ul>
        ) : (
          <p className="t-sub px-4 py-5 text-ink-2">Bugüne oturum düşmüyor. Programını uzatmak için tüm programa bak.</p>
        )}
      </Card>
    </Section>
  );
}

function Suggestions() {
  const data = useData();
  const today = useToday();
  const list = useMemo(() => {
    // Üstteki kartın veya programın zaten söylediği burada yinelenmez.
    const { plan, items } = todayPlanItems(data, today);
    const said = ["overdue", "plan", "done", ...(plan && items.every((item) => item.done) ? ["review"] : [])];
    return advice(data, today).filter((item) => !said.includes(item.id)).slice(0, 3);
  }, [data, today]);
  if (!list.length) return null;
  return (
    <Section title="Öneriler">
      <Card className="rows overflow-hidden [--row-inset:4rem]">
        {list.map((item) => (
          <RowLink
            key={item.id} href={item.href} title={item.title} detail={item.detail}
            leading={<IconTile icon={item.id.startsWith("trend") && item.tone === "good" ? TrendingUp : ADVICE_ICON[item.tone]} tone={item.tone} />}
          />
        ))}
      </Card>
    </Section>
  );
}

function ExamStatus() {
  const data = useData();
  const { track } = data.profile;
  const exams = useMemo(() => [...data.exams].sort(byNewest), [data.exams]);
  const latest = exams[0];
  const result = trackEstimate(data);
  const previous = latest && isFullExam(latest, track)
    ? exams.slice(1).find((exam) => exam.exam === latest.exam && isFullExam(exam, track))
    : undefined;
  const delta = previous ? totalNet(latest) - totalNet(previous) : null;

  if (!latest) {
    return (
      <Section title="Denemeler">
        <Card>
          <Empty
            icon={TrendingUp} title="İlk denemeni ekle" detail="Netlerini, puanını ve yaklaşık sıralamanı burada göreceksin."
            action={<LinkButton href="/denemeler?yeni=1" variant="tinted">Deneme ekle</LinkButton>}
          />
        </Card>
      </Section>
    );
  }
  return (
    <Section title="Denemeler" action={<MoreLink href="/denemeler">Tümü</MoreLink>}>
      <Card className="rows overflow-hidden">
        <Link href="/siralama" className="press-row block px-4 py-4">
          <p className="t-foot text-ink-2">Tahmini sıralaman</p>
          {result ? (
            <>
              <p className="t-large num mt-0.5">{formatRank(result.rank)}</p>
              <p className="t-foot text-ink-2">Son netlerinin ortalamasıyla, 2026 dağılımına göre</p>
            </>
          ) : (
            <p className="t-sub mt-1">TYT ve alan denemelerini ekleyince hesaplanır.</p>
          )}
        </Link>
        <RowLink
          href="/denemeler" title={latest.name} detail={`Son deneme, ${latest.exam}`}
          trailing={
            <span className="flex items-center gap-2">
              {delta !== null && <Badge tone={delta > 0 ? "good" : delta < 0 ? "bad" : "gray"}>{signed(delta)}</Badge>}
              <span className="t-headline num">{formatNet(totalNet(latest))}</span>
            </span>
          }
        />
      </Card>
    </Section>
  );
}

function TopicStatus() {
  const data = useData();
  const rows = useMemo(() => allProgress(data), [data]);
  const total = sumProgress(rows);
  return (
    <Section title="Konular" action={<MoreLink href="/dersler">Dersler</MoreLink>}>
      <Card className="p-4">
        <p className="t-large num">%{total.percent}</p>
        <p className="t-foot text-ink-2">{total.total} konunun {total.done} tanesi bitti</p>
        <div className="mt-4 flex flex-col gap-3.5">
          {(["TYT", "AYT", "YDT"] as const).map((exam) => {
            const part = sumProgress(rows.filter((row) => row.subject.exam === exam));
            if (!part.total) return null;
            return (
              <div key={exam}>
                <div className="t-foot mb-1.5 flex justify-between"><span className="font-medium">{exam}</span><span className="num text-ink-2">{part.done}/{part.total}</span></div>
                <Bar value={part.percent} label={`${exam} konu ilerlemesi`} />
              </div>
            );
          })}
        </div>
      </Card>
    </Section>
  );
}
