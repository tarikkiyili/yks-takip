"use client";

import { BarChart3 } from "lucide-react";
import { useMemo, useState } from "react";
import { SubjectMark, subjectName } from "@/components/shared/subject";
import { Page } from "@/components/shell/page";
import { LinkButton } from "@/components/ui/button";
import { BarChart, LineChart, type Point } from "@/components/ui/charts";
import { Segmented } from "@/components/ui/fields";
import { Bar, Card, Empty, RowLink, Section, Stat, StatGrid } from "@/components/ui/surface";
import { addDays, formatDay, longDay, shortDay, weekStart } from "@/lib/dates";
import { fullExams, goalTotal, sectionNet, totalNet, weakTopicCounts } from "@/lib/exams";
import { formatInt, formatMinutes, formatNet, percent, signed } from "@/lib/format";
import { activeDays, dayStats, priorities, streakOf, type DayStat } from "@/lib/stats";
import { useData, useToday } from "@/lib/store";
import { examsForTrack, getTopic, subjectsForTrack, type ExamType } from "@/lib/yks/curriculum";
import { sectionsFor } from "@/lib/yks/sections";
import { REASONS } from "./mistakes";

type Range = "7" | "30" | "90";
type Metric = "minutes" | "questions" | "topics";
const METRICS: Record<Metric, { label: string; format: (value: number) => string }> = {
  minutes: { label: "Süre", format: formatMinutes },
  questions: { label: "Soru", format: (value) => `${formatInt(value)} soru` },
  topics: { label: "Konu", format: (value) => `${value} konu` },
};

function toPoints(days: DayStat[], metric: Metric): Point[] {
  if (days.length <= 31) {
    return days.map((day, index) => ({
      id: day.day, value: day[metric], detail: longDay(day.day),
      label: days.length <= 7 ? formatDay(day.day, { weekday: "short" }) : index % 5 === 0 ? formatDay(day.day, { day: "numeric" }) : "",
    }));
  }
  const weeks = new Map<string, number>();
  for (const day of days) weeks.set(weekStart(day.day), (weeks.get(weekStart(day.day)) ?? 0) + day[metric]);
  return [...weeks].map(([day, value], index) => ({ id: day, value, detail: `${shortDay(day)} haftası`, label: index % 3 === 0 ? shortDay(day) : "" }));
}

export function AnalysisPage() {
  const data = useData();
  const today = useToday();
  const [range, setRange] = useState<Range>("30");
  const [metric, setMetric] = useState<Metric>("minutes");
  const length = Number(range);
  const days = useMemo(() => dayStats(data, addDays(today, 1 - length), today), [data, today, length]);
  const before = useMemo(() => dayStats(data, addDays(today, 1 - 2 * length), addDays(today, -length)), [data, today, length]);
  const streak = useMemo(() => streakOf(activeDays(data), today), [data, today]);
  const sum = (list: DayStat[], key: Metric | "correct") => list.reduce((total, day) => total + day[key], 0);
  const change = (key: Metric) => {
    const old = sum(before, key);
    if (!old) return "önceki dönemde kayıt yok";
    const rate = Math.round(((sum(days, key) - old) / old) * 100);
    return rate ? `önceki döneme göre %${formatInt(Math.abs(rate))} ${rate > 0 ? "fazla" : "az"}` : "önceki dönemle aynı";
  };
  const empty = !data.sessions.length && !data.questions.length && !data.exams.length && !Object.values(data.topics).some((topic) => topic.done);

  return (
    <Page
      title="Analiz" subtitle="Çalışman neye dönüşüyor?"
      action={<Segmented<Range> label="Dönem" className="w-64" value={range} onChange={setRange} options={[{ value: "7", label: "7 gün" }, { value: "30", label: "30 gün" }, { value: "90", label: "90 gün" }]} />}
    >
      {empty ? (
        <Card><Empty icon={BarChart3} title="Analiz için biraz veri gerekli" detail="Bir çalışma, soru veya deneme kaydı eklediğinde grafikler burada oluşur." action={<LinkButton href="/calisma-gunlugu" variant="tinted">Çalışmaya başla</LinkButton>} /></Card>
      ) : (
        <div className="flex flex-col gap-8">
          <StatGrid className="grid-cols-2 lg:grid-cols-4">
            <Stat label="Çalışma" value={formatMinutes(sum(days, "minutes"))} detail={change("minutes")} />
            <Stat label="Soru" value={formatInt(sum(days, "questions"))} detail={sum(days, "questions") ? `%${percent(sum(days, "correct"), sum(days, "questions"))} doğru` : change("questions")} />
            <Stat label="Biten konu" value={sum(days, "topics")} detail={change("topics")} />
            <Stat label="Seri" value={`${streak.current} gün`} detail={`en uzun ${streak.best} gün`} />
          </StatGrid>

          <Section
            title="Çalışma ritmi" detail={length > 31 ? "Haftalık toplamlar" : "Günlük toplamlar"}
            action={<Segmented<Metric> label="Ölçü" className="w-52" value={metric} onChange={setMetric} options={(Object.keys(METRICS) as Metric[]).map((value) => ({ value, label: METRICS[value].label }))} />}
          >
            <Card className="p-4 sm:p-5">
              <BarChart
                height={180} label={`${METRICS[metric].label} grafiği`} format={METRICS[metric].format} points={toPoints(days, metric)}
                goal={length > 31 || metric === "topics" ? undefined : metric === "minutes" ? data.goals.dailyMinutes : data.goals.dailyQuestions || undefined}
              />
            </Card>
          </Section>

          <NetTrend />

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
            <Priorities />
            <WeakTopics />
          </div>
          <TimeSplit from={addDays(today, 1 - length)} />
          <Reasons />
        </div>
      )}
    </Page>
  );
}

function NetTrend() {
  const data = useData();
  const track = data.profile.track;
  const types = examsForTrack(track).filter((exam) => fullExams(data, exam).length > 0);
  const [picked, setPicked] = useState<ExamType | null>(null);
  const [section, setSection] = useState("");
  if (!types.length) return null;
  const type = picked && types.includes(picked) ? picked : types[0];
  const exams = fullExams(data, type).slice(-20);
  const defs = sectionsFor(type, track);
  const active = defs.find((def) => def.key === section);
  const valueOf = (exam: (typeof exams)[number]) => {
    const found = active && exam.sections.find((item) => item.key === active.key);
    return found ? sectionNet(found) : totalNet(exam);
  };
  const goal = active ? data.goals.nets[active.key] : goalTotal(data.goals.nets, type, track);
  const first = valueOf(exams[0]);
  const last = valueOf(exams.at(-1)!);
  return (
    <Section
      title="Net gelişimi" detail={exams.length > 1 ? `İlk denemeden bu yana ${signed(Math.round((last - first) * 100) / 100)} net` : "Eğilim için ikinci bir genel deneme gerekli"}
      action={types.length > 1 && <Segmented label="Sınav" className="w-40" value={type} onChange={(value) => { setPicked(value); setSection(""); }} options={types.map((value) => ({ value, label: value }))} />}
    >
      <Card className="p-4 sm:p-5">
        <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Test">
          {[{ key: "", short: "Toplam" }, ...(defs.length > 1 ? defs : [])].map((def) => (
            <button
              key={def.key} type="button" aria-pressed={section === def.key} onClick={() => setSection(def.key)}
              className={`press t-foot min-h-9 shrink-0 rounded-full px-3.5 font-medium touch:min-h-10 ${section === def.key ? "bg-accent text-on-accent" : "bg-fill"}`}
            >
              {def.short}
            </button>
          ))}
        </div>
        <LineChart
          label={`${type} ${active?.name ?? "toplam"} net gelişimi`} format={formatNet} goal={goal || null}
          points={exams.map((exam) => ({ id: exam.id, label: shortDay(exam.day), detail: `${exam.name}, ${shortDay(exam.day)}`, value: valueOf(exam) }))}
        />
      </Card>
    </Section>
  );
}

function Priorities() {
  const data = useData();
  const list = useMemo(() => priorities(data).slice(0, 5), [data]);
  if (!list.length) return null;
  return (
    <Section title="Öncelikli dersler" detail="Konu eksiği, soru başarısı ve denemelere göre">
      <Card className="rows overflow-hidden [--row-inset:4rem]">
        {list.map((item) => <RowLink key={item.subject.id} href={`/dersler/${item.subject.id}`} leading={<SubjectMark id={item.subject.id} />} title={subjectName(item.subject.id)} detail={item.reasons.join(", ")} />)}
      </Card>
    </Section>
  );
}

function WeakTopics() {
  const { exams, profile } = useData();
  const allowed = new Set(subjectsForTrack(profile.track).map((subject) => subject.id));
  const list = weakTopicCounts(exams).filter((item) => allowed.has(getTopic(item.topicId)?.subjectId ?? "")).slice(0, 5);
  return (
    <Section title="Denemelerde eksik çıkanlar" detail="Bütün denemelerinde işaretlediğin konular">
      <Card className="rows overflow-hidden [--row-inset:4rem]">
        {list.length ? list.map(({ topicId, count }) => {
          const topic = getTopic(topicId)!;
          return <RowLink key={topicId} href={`/dersler/${topic.subjectId}`} leading={<SubjectMark id={topic.subjectId} />} title={topic.name} detail={subjectName(topic.subjectId)} trailing={<span className="t-sub num font-semibold">{count} kez</span>} />;
        }) : <p className="t-sub px-4 py-5 text-ink-2">Deneme eklerken eksik konularını seçersen en sık tekrarlananlar burada sıralanır.</p>}
      </Card>
    </Section>
  );
}

function TimeSplit({ from }: { from: string }) {
  const { sessions, exams } = useData();
  const map = new Map<string, number>();
  for (const item of sessions) if (item.day >= from) map.set(item.subjectId ?? "", (map.get(item.subjectId ?? "") ?? 0) + item.minutes);
  const examMinutes = exams.reduce((sum, exam) => sum + (exam.day >= from ? exam.minutes ?? 0 : 0), 0);
  if (examMinutes) map.set("deneme", examMinutes);
  const rows = [...map].sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((sum, [, minutes]) => sum + minutes, 0);
  if (!rows.length) return null;
  return (
    <Section title="Süren nereye gitti?">
      <Card className="rows [--row-inset:4rem]">
        {rows.map(([id, minutes]) => (
          <div key={id} className="flex items-center gap-3 px-4 py-2.5">
            <SubjectMark id={id} />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-3"><p className="t-sub font-medium">{id === "deneme" ? "Denemeler" : subjectName(id)}</p><p className="t-sub num text-ink-2">{formatMinutes(minutes)}</p></div>
              <Bar className="mt-1.5" value={percent(minutes, total)} />
            </div>
          </div>
        ))}
      </Card>
    </Section>
  );
}

function Reasons() {
  const { mistakes } = useData();
  if (!mistakes.length) return null;
  const rows = REASONS.map((reason) => ({ ...reason, count: mistakes.filter((item) => item.reason === reason.value).length })).filter((row) => row.count).sort((a, b) => b.count - a.count);
  return (
    <Section title="Neden yanlış yapıyorsun?" detail={`Yanlış defterindeki ${mistakes.length} soruya göre`}>
      <Card className="rows">
        {rows.map((row) => (
          <div key={row.value} className="px-4 py-3">
            <div className="flex justify-between gap-3"><p className="t-sub font-medium">{row.label}</p><p className="t-sub num text-ink-2">{row.count} soru, %{percent(row.count, mistakes.length)}</p></div>
            <Bar className="mt-1.5" value={percent(row.count, mistakes.length)} />
          </div>
        ))}
      </Card>
    </Section>
  );
}
