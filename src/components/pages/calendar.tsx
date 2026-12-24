"use client";

import { ChevronLeft, ChevronRight, ClipboardList, Plus, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { PlanRow } from "@/components/shared/plan-row";
import { SubjectMark, SubjectSelect, subjectName, TopicSelect } from "@/components/shared/subject";
import { Page } from "@/components/shell/page";
import { Button, IconButton } from "@/components/ui/button";
import { CheckCircle, DayInput, Field, Input, Segmented } from "@/components/ui/fields";
import { Sheet } from "@/components/ui/sheet";
import { Card, IconTile, RowLink, Section } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { activePlan, putItem, toggleCalendarEntry } from "@/lib/actions";
import { addDays, addMonths, formatDay, longDay, monthGrid, monthOf, shortDay, WEEKDAYS, weekStart } from "@/lib/dates";
import { totalNet } from "@/lib/exams";
import { formatMinutes, formatNet } from "@/lib/format";
import { activeDays, dayStats } from "@/lib/stats";
import { DEFAULT_EXAM_DAY } from "@/lib/store/defaults";
import { newId, removeWithUndo, update, useData, useToday } from "@/lib/store";
import type { CalendarEntry } from "@/lib/store/types";
import { getTopic, subjectsForTrack } from "@/lib/yks/curriculum";
import { cn } from "@/lib/utils";

type Scope = CalendarEntry["scope"];

/** 2027-YKS takvimi; kaynaklar docs/ARASTIRMA.md, bölüm 4. */
const OFFICIAL: Array<{ from: string; to: string; label: string }> = [
  { from: "2027-02-04", to: "2027-03-02", label: "YKS başvuruları" },
  { from: "2027-03-16", to: "2027-03-18", label: "YKS geç başvuru" },
  { from: "2027-06-19", to: "2027-06-19", label: "TYT" },
  { from: "2027-06-20", to: "2027-06-20", label: "AYT ve YDT" },
  { from: "2027-07-21", to: "2027-07-21", label: "YKS sonuçları" },
];

/** Aday sınav gününü değiştirdiyse o gün de takvimde görünür. */
const officialDays = (examDay: string) =>
  examDay === DEFAULT_EXAM_DAY ? OFFICIAL : [...OFFICIAL, { from: examDay, to: examDay, label: "Sınav günün" }];

export function CalendarPage() {
  const data = useData();
  const today = useToday();
  const [month, setMonth] = useState(monthOf(today));
  const [selected, setSelected] = useState(today);
  const [adding, setAdding] = useState<Scope | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const weeks = useMemo(() => monthGrid(month), [month]);

  const marks = useMemo(() => {
    const map = new Map<string, { tasks: number; open: number; exam: boolean; studied: boolean }>();
    const at = (day: string) => {
      let mark = map.get(day);
      if (!mark) map.set(day, (mark = { tasks: 0, open: 0, exam: false, studied: false }));
      return mark;
    };
    const task = (day: string, done: boolean) => {
      const mark = at(day);
      mark.tasks += 1;
      if (!done) mark.open += 1;
    };
    for (const item of activePlan(data)?.items ?? []) task(item.day, item.done);
    for (const entry of data.calendar) if (entry.scope === "DAY") task(entry.day, entry.done);
    for (const exam of data.exams) at(exam.day).exam = true;
    for (const day of activeDays(data)) at(day).studied = true;
    return map;
  }, [data]);

  const go = (amount: number) => {
    const next = addMonths(month, amount);
    setMonth(next);
    setSelected(next === monthOf(today) ? today : `${next}-01`);
  };
  const title = formatDay(`${month}-01`, { month: "long", year: "numeric" });
  const week = weekStart(selected);

  return (
    <Page
      title="Takvim" subtitle="Program, deneme ve kendi planların bir arada"
      action={<Button onClick={() => setAdding("DAY")}><Plus className="size-4.5" aria-hidden />Plan ekle</Button>}
    >
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.35fr_1fr]">
        <Card className="p-3 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2 pl-2">
            <h2 className="t-title first-letter:uppercase" aria-live="polite">{title}</h2>
            <div className="flex gap-1.5">
              {month !== monthOf(today) && <Button size="sm" variant="tinted" onClick={() => { setMonth(monthOf(today)); setSelected(today); }}>Bugün</Button>}
              <IconButton label="Önceki ay" onClick={() => go(-1)}><ChevronLeft /></IconButton>
              <IconButton label="Sonraki ay" onClick={() => go(1)}><ChevronRight /></IconButton>
            </div>
          </div>
          <div className="t-cap grid grid-cols-7 pb-1 text-center font-medium text-ink-2" aria-hidden>
            {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
          </div>
          <div
            className="grid touch-pan-y grid-cols-7 gap-y-1"
            onPointerDown={(event) => { swipe.current = { x: event.clientX, y: event.clientY }; }}
            onPointerUp={(event) => {
              const from = swipe.current;
              swipe.current = null;
              if (!from || event.pointerType === "mouse") return;
              const x = event.clientX - from.x;
              if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(event.clientY - from.y) * 2) go(x < 0 ? 1 : -1);
            }}
          >
            {weeks.flat().map((day) => {
              const mark = marks.get(day);
              const outside = monthOf(day) !== month;
              const official = officialDays(data.profile.examDay).some((item) => item.from === day || item.to === day);
              const labels = [
                mark?.tasks && `${mark.tasks} plan`, mark?.exam && "deneme", mark?.studied && "çalışıldı", official && "YKS takvimi",
              ].filter(Boolean);
              return (
                <button
                  key={day} type="button" onClick={() => setSelected(day)} aria-pressed={day === selected}
                  aria-current={day === today ? "date" : undefined}
                  aria-label={[longDay(day), ...labels].join(", ")}
                  className="press flex h-14 flex-col items-center gap-1 rounded-xl pt-1 sm:h-17"
                >
                  <span className={cn(
                    "t-body num grid size-9 place-items-center rounded-full",
                    outside && "text-ink-3", day === today && "font-bold text-accent-ink",
                    day === selected && "bg-accent font-bold text-on-accent",
                  )}>
                    {Number(day.slice(8))}
                  </span>
                  <span className="flex h-1.5 gap-[3px]" aria-hidden>
                    {mark && mark.tasks > 0 && <i className="size-1.5 rounded-full" style={{ background: mark.open ? "var(--accent)" : "var(--good)" }} />}
                    {(mark?.exam || official) && <i className="size-1.5 rounded-full bg-(--ring-question)" />}
                    {mark?.studied && <i className="size-1.5 rounded-full bg-ink-3" />}
                  </span>
                </button>
              );
            })}
          </div>
          <ul className="t-foot mt-3 flex flex-wrap gap-x-4 gap-y-1 px-2 text-ink-2">
            {[["var(--accent)", "Plan"], ["var(--good)", "Hepsi bitti"], ["var(--ring-question)", "Sınav"], ["var(--ink-3)", "Çalışıldı"]].map(([color, label]) => (
              <li key={label} className="flex items-center gap-1.5"><i className="size-1.5 rounded-full" style={{ background: color }} aria-hidden />{label}</li>
            ))}
          </ul>
        </Card>

        <div className="flex flex-col gap-8">
          <DayPanel day={selected} onAdd={() => setAdding("DAY")} />
          <ScopeList scope="WEEK" day={week} title={`${shortDay(week)} haftası`} onAdd={() => setAdding("WEEK")} />
          <ScopeList scope="MONTH" day={`${month}-01`} title={`${title.split(" ")[0]} planı`} onAdd={() => setAdding("MONTH")} />
        </div>
      </div>
      <Sheet open={adding !== null} onClose={() => setAdding(null)} title="Plan ekle">
        {adding && <EntryForm scope={adding} day={selected} onClose={() => setAdding(null)} />}
      </Sheet>
    </Page>
  );
}

function DayPanel({ day, onAdd }: { day: string; onAdd: () => void }) {
  const data = useData();
  const plan = activePlan(data);
  const items = plan?.items.filter((item) => item.day === day) ?? [];
  const entries = data.calendar.filter((entry) => entry.scope === "DAY" && entry.day === day);
  const exams = data.exams.filter((exam) => exam.day === day);
  const minutes = dayStats(data, day, day)[0].minutes;
  const official = officialDays(data.profile.examDay).filter((item) => item.from <= day && item.to >= day);
  const empty = !items.length && !entries.length && !exams.length && !official.length;
  return (
    <Section
      title={formatDay(day, { day: "numeric", month: "long" })}
      detail={[formatDay(day, { weekday: "long" }), minutes ? `${formatMinutes(minutes)} çalışıldı` : ""].filter(Boolean).join(", ")}
      action={<IconButton label="Bu güne plan ekle" variant="tinted" onClick={onAdd}><Plus /></IconButton>}
    >
      <Card className="overflow-hidden">
        {empty ? <p className="t-sub px-4 py-5 text-ink-2">Bu gün için plan yok.</p> : (
          <ul className="rows [--row-inset:3.5rem]">
            {official.map((item) => (
              <li key={item.label} className="flex min-h-14 items-center gap-3 px-4 py-2.5">
                <IconTile icon={ClipboardList} tone="warn" />
                <div><p className="t-sub font-medium">{item.label}</p>{item.from !== item.to && <p className="t-foot text-ink-2">{shortDay(item.from)} ile {shortDay(item.to)} arası</p>}</div>
              </li>
            ))}
            {exams.map((exam) => (
              <li key={exam.id}><RowLink href="/denemeler" leading={<IconTile icon={ClipboardList} />} title={exam.name} detail={`${exam.exam}, ${formatNet(totalNet(exam))} net`} /></li>
            ))}
            {items.map((item) => <PlanRow key={item.id} item={item} planId={plan!.id} />)}
            {entries.map((entry) => <EntryRow key={entry.id} entry={entry} />)}
          </ul>
        )}
      </Card>
    </Section>
  );
}

function ScopeList({ scope, day, title, onAdd }: { scope: Scope; day: string; title: string; onAdd: () => void }) {
  const entries = useData().calendar.filter((entry) => entry.scope === scope && entry.day === day);
  const label = scope === "WEEK" ? "Bu haftaya plan ekle" : "Bu aya plan ekle";
  return (
    <Section title={title} action={<IconButton label={label} variant="tinted" onClick={onAdd}><Plus /></IconButton>}>
      <Card>
        {entries.length
          ? <ul className="rows [--row-inset:3.5rem]">{entries.map((entry) => <EntryRow key={entry.id} entry={entry} />)}</ul>
          : <p className="t-sub px-4 py-5 text-ink-2">Güne bağlamadan bitirmek istediğin konuları ekle.</p>}
      </Card>
    </Section>
  );
}

function EntryRow({ entry }: { entry: CalendarEntry }) {
  const today = useToday();
  const subjectId = getTopic(entry.topicId)?.subjectId;
  return (
    <li className="flex min-h-14 items-center gap-3 py-2 pl-4 pr-2">
      <CheckCircle checked={entry.done} label={`${entry.title} tamamlandı`} onChange={() => update((data) => toggleCalendarEntry(data, entry.id, today))} />
      {subjectId && <SubjectMark id={subjectId} />}
      <div className={cn("min-w-0 flex-1", entry.done && "text-ink-2")}>
        <p className={cn("t-sub font-medium", entry.done && "line-through decoration-ink-3")}>{entry.title}</p>
        {subjectId && <p className="t-foot text-ink-2">{subjectName(subjectId)}</p>}
      </div>
      <IconButton label={`${entry.title} planını sil`} variant="plain" className="text-ink-3" onClick={() => toast("Plan silindi", removeWithUndo("calendar", entry.id))}><Trash2 /></IconButton>
    </li>
  );
}

function EntryForm({ scope: initial, day: initialDay, onClose }: { scope: Scope; day: string; onClose: () => void }) {
  const { profile, topics, calendar } = useData();
  const [scope, setScope] = useState<Scope>(initial);
  const [day, setDay] = useState(initialDay);
  const [kind, setKind] = useState<"topic" | "free">("topic");
  const [subjectId, setSubjectId] = useState(subjectsForTrack(profile.track)[0].id);
  const [topicId, setTopicId] = useState("");
  const [title, setTitle] = useState("");
  const ready = kind === "topic" ? !!topicId : !!title.trim();
  const target = scope === "DAY" ? day : scope === "WEEK" ? weekStart(day) : `${monthOf(day)}-01`;
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        if (kind === "topic" && calendar.some((entry) => entry.scope === scope && entry.day === target && entry.topicId === topicId)) {
          return toast("Bu konu orada zaten var");
        }
        update((data) => putItem(data, "calendar", {
          id: newId(), scope, day: target, topicId: kind === "topic" ? topicId : null,
          title: kind === "topic" ? getTopic(topicId)!.name : title.trim(),
          done: kind === "topic" && !!topics[topicId]?.done,
        }));
        toast("Takvime eklendi");
        onClose();
      }}
    >
      <Segmented label="Kapsam" value={scope} onChange={setScope} options={[{ value: "DAY", label: "Gün" }, { value: "WEEK", label: "Hafta" }, { value: "MONTH", label: "Ay" }]} />
      <Field
        label="Tarih"
        hint={scope === "WEEK" ? `${shortDay(target)} ile ${shortDay(addDays(target, 6))} arası` : scope === "MONTH" ? formatDay(target, { month: "long", year: "numeric" }) : undefined}
      >
        {(props) => <DayInput {...props} className="bg-card" value={day} onChange={setDay} />}
      </Field>
      <Segmented label="Plan türü" value={kind} onChange={setKind} options={[{ value: "topic", label: "Konu" }, { value: "free", label: "Serbest" }]} />
      {kind === "topic" ? (
        <>
          <Field label="Ders">{(props) => <SubjectSelect {...props} className="bg-card" track={profile.track} value={subjectId} onChange={(id) => { setSubjectId(id); setTopicId(""); }} />}</Field>
          <Field label="Konu">{(props) => <TopicSelect {...props} className="bg-card" empty="Konu seç" subjectId={subjectId} value={topicId} onChange={setTopicId} />}</Field>
        </>
      ) : (
        <Field label="Ne yapacaksın?">{(props) => <Input {...props} className="bg-card" maxLength={200} placeholder="Örn. Kurumsal deneme, 14.00" value={title} onChange={(event) => setTitle(event.target.value)} />}</Field>
      )}
      <Button type="submit" disabled={!ready}>Takvime ekle</Button>
    </form>
  );
}

