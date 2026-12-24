"use client";

import { CalendarRange, Copy, MoreHorizontal, Pencil, Plus, Shuffle, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { PlanRow } from "@/components/shared/plan-row";
import { SubjectMark, SubjectSelect, subjectName, TopicSelect } from "@/components/shared/subject";
import { useOpenParam } from "@/components/shared/use-param";
import { Page } from "@/components/shell/page";
import { Button, IconButton, LinkButton } from "@/components/ui/button";
import { DayInput, Field, Input, Segmented, Select, SettingRow, Stepper, Switch } from "@/components/ui/fields";
import { Sheet } from "@/components/ui/sheet";
import { Bar, Card, Empty, Section } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { activatePlan, activePlan, catchUpPlan, copyPlan, editPlanItem, foreignItems, putItem, savePlan, topicState } from "@/lib/actions";
import { addDays, diffDays, longDay, relativeDay, shortDay, WEEKDAYS } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { buildSchedule, examWeekday, isOverdue, planOutlook, ROUTINES, routineSubject, STRATEGIES, type Outlook, type SubjectMode } from "@/lib/schedule";
import { planProgress } from "@/lib/stats";
import { newId, removeWithUndo, update, useData, useToday } from "@/lib/store";
import type { Plan, PlanItem } from "@/lib/store/types";
import { examsForTrack, getTopic, subjectsForTrack } from "@/lib/yks/curriculum";
import { EXAM_MINUTES } from "@/lib/yks/sections";
import { cn } from "@/lib/utils";

const groupByDay = (items: PlanItem[]) => {
  const map = new Map<string, PlanItem[]>();
  for (const item of items) map.set(item.day, [...(map.get(item.day) ?? []), item]);
  return [...map];
};
const totalMinutes = (items: PlanItem[]) => items.reduce((sum, item) => sum + item.minutes, 0);

export function ProgramPage() {
  const data = useData();
  const [building, setBuilding] = useOpenParam("yeni");
  const plan = activePlan(data);
  if (building) return <Builder onClose={() => setBuilding(false)} />;
  return (
    <Page
      title="Program"
      subtitle={plan ? plan.name : "Kalan konularını günlere dağıt"}
      action={<Button onClick={() => setBuilding(true)}><Plus className="size-4.5" aria-hidden />Yeni program</Button>}
    >
      <div className="flex flex-col gap-8">
        {plan ? <ActivePlan key={plan.id} plan={plan} /> : (
          <Card>
            <Empty
              icon={CalendarRange} title="Programını bir dakikada kur"
              detail="Günlük süreni ve odak derslerini seç. Kalan konuların süresine ve zorluğuna göre günlere yerleşir."
              action={<Button onClick={() => setBuilding(true)}>Program oluştur</Button>}
            />
          </Card>
        )}
        <OtherPlans />
      </div>
    </Page>
  );
}

function ActivePlan({ plan }: { plan: Plan }) {
  const data = useData();
  const today = useToday();
  const [editing, setEditing] = useState<PlanItem | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [managing, setManaging] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const progress = planProgress(plan, today);
  const foreign = foreignItems(data, plan);
  const overdue = plan.items.filter((item) => isOverdue(item, today));
  const days = groupByDay(plan.items);
  const past = days.filter(([day]) => day < today);
  const visible = showPast ? days : days.filter(([day]) => day >= today);

  return (
    <>
      <Card className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="t-title num">{progress.done}/{progress.total} oturum</p>
            <p className="t-foot mt-0.5 text-ink-2">
              Günde {formatMinutes(plan.dailyMinutes)}{plan.weekendMinutes !== plan.dailyMinutes && `, hafta sonu ${formatMinutes(plan.weekendMinutes)}`}, {STRATEGIES.find((item) => item.value === plan.strategy)?.label.toLocaleLowerCase("tr-TR")} dağılım
            </p>
          </div>
          <IconButton label="Program seçenekleri" onClick={() => setManaging(true)}><MoreHorizontal /></IconButton>
        </div>
        <Bar className="mt-4 h-2" value={progress.percent} label="Program ilerlemesi" />
        {overdue.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-warn-soft px-4 py-3">
            <p className="t-sub min-w-0 flex-1 basis-48 font-medium text-warn">
              {overdue.length} oturum gecikti ({formatMinutes(totalMinutes(overdue))})
            </p>
            <Button
              size="sm" variant="gray"
              onClick={() => {
                update((data) => catchUpPlan(data, plan.id, today));
                toast("Geciken oturumlar dağıtıldı", () => update((data) => putItem(data, "plans", plan)));
              }}
            >
              Önümdeki günlere dağıt
            </Button>
          </div>
        )}
        {foreign.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-fill px-4 py-3">
            <p className="t-sub min-w-0 flex-1 basis-48">{foreign.length} oturum, seçtiğin alanın dışındaki derslerden</p>
            <Button
              size="sm" variant="gray"
              onClick={() => {
                const ids = new Set(foreign.map((item) => item.id));
                update((data) => putItem(data, "plans", { ...plan, items: plan.items.filter((item) => !ids.has(item.id)) }));
                toast("Alan dışı oturumlar çıkarıldı", () => update((data) => putItem(data, "plans", plan)));
              }}
            >
              Çıkar
            </Button>
          </div>
        )}
      </Card>

      {past.length > 0 && (
        <Button variant="plain" size="sm" className="-my-4 self-start" onClick={() => setShowPast(!showPast)}>
          {showPast ? "Geçmiş günleri gizle" : `Geçmiş ${past.length} günü göster`}
        </Button>
      )}

      {visible.length ? visible.map(([day, items]) => (
        <Section
          key={day} title={relativeDay(day, today)} detail={`${longDay(day)}, ${formatMinutes(totalMinutes(items))}`}
          action={day >= today && <IconButton label={`${longDay(day)} gününe oturum ekle`} variant="tinted" onClick={() => setAdding(day)}><Plus /></IconButton>}
        >
          <Card>
            <ul className="rows [--row-inset:3.5rem]">
              {items.map((item) => (
                <PlanRow
                  key={item.id} item={item} planId={plan.id}
                  trailing={<IconButton label={`${item.title} oturumunu düzenle`} variant="plain" className="text-ink-3" onClick={() => setEditing(item)}><Pencil /></IconButton>}
                />
              ))}
            </ul>
          </Card>
        </Section>
      )) : (
        <Card><Empty icon={CalendarRange} title="Programın sonuna geldin" detail="Kalan konuların için yeni bir program oluşturabilirsin." /></Card>
      )}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title="Oturumu düzenle">
        {editing && <ItemEditor key={editing.id} plan={plan} item={editing} onClose={() => setEditing(null)} />}
      </Sheet>
      <Sheet open={adding !== null} onClose={() => setAdding(null)} title="Oturum ekle">
        {adding && <ItemAdder plan={plan} day={adding} onClose={() => setAdding(null)} />}
      </Sheet>
      <Sheet open={managing} onClose={() => setManaging(false)} title="Program seçenekleri">
        {managing && <PlanManager plan={plan} onClose={() => setManaging(false)} />}
      </Sheet>
    </>
  );
}

/** Oturum sınavdan sonraya konamaz; sınav günü geçmişse sınır yoktur. */
const lastDay = (examDay: string, today: string) => (examDay > today ? examDay : undefined);

function ItemEditor({ plan, item, onClose }: { plan: Plan; item: PlanItem; onClose: () => void }) {
  const { profile } = useData();
  const today = useToday();
  const [day, setDay] = useState(item.day);
  const last = lastDay(profile.examDay, today);
  const [minutes, setMinutes] = useState(item.minutes);
  return (
    <div className="flex flex-col gap-4">
      <p className="t-headline">{item.title}</p>
      <div className="rows rounded-card bg-card">
        <SettingRow title="Süre"><Stepper label="Süre" value={minutes} onChange={setMinutes} min={10} max={480} step={10} format={formatMinutes} /></SettingRow>
        <SettingRow title="Gün"><DayInput aria-label="Gün" className="w-auto" min={item.day < today ? item.day : today} max={last} value={day} onChange={setDay} /></SettingRow>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="tinted" size="sm" onClick={() => setDay(today)}>Bugüne al</Button>
        <Button variant="tinted" size="sm" disabled={!!last && addDays(day, 1) > last} onClick={() => setDay(addDays(day, 1))}>Bir gün ertele</Button>
        <Button variant="tinted" size="sm" disabled={!!last && addDays(day, 7) > last} onClick={() => setDay(addDays(day, 7))}>Bir hafta ertele</Button>
      </div>
      <div className="flex gap-2.5">
        <Button
          variant="danger"
          onClick={() => {
            update((data) => editPlanItem(data, plan.id, item.id, null));
            toast("Oturum silindi", () => update((data) => editPlanItem(data, plan.id, item.id, item)));
            onClose();
          }}
        >
          <Trash2 className="size-4" aria-hidden />Sil
        </Button>
        <Button
          className="flex-1"
          onClick={() => {
            update((data) => editPlanItem(data, plan.id, item.id, { ...item, minutes, day }));
            onClose();
          }}
        >
          Kaydet
        </Button>
      </div>
    </div>
  );
}

function ItemAdder({ plan, day: initialDay, onClose }: { plan: Plan; day: string; onClose: () => void }) {
  const data = useData();
  const { profile } = data;
  const today = useToday();
  const [day, setDay] = useState(initialDay);
  const [subjectId, setSubjectId] = useState(subjectsForTrack(profile.track)[0].id);
  const [topicId, setTopicId] = useState("");
  const [minutes, setMinutes] = useState(40);
  // Bitmiş konuya eklenen oturum tekrardır; işareti konunun durumunu değiştirmez.
  const repeat = !!topicId && topicState(data, topicId).done;
  return (
    <div className="flex flex-col gap-4">
      <Field label="Ders">{(props) => <SubjectSelect {...props} className="bg-card" track={profile.track} value={subjectId} onChange={(id) => { setSubjectId(id); setTopicId(""); }} />}</Field>
      <Field label="Konu">{(props) => <TopicSelect {...props} className="bg-card" empty="Konu seç" subjectId={subjectId} value={topicId} onChange={setTopicId} />}</Field>
      {repeat && <p className="t-foot -mt-2 px-0.5 text-ink-2">Bu konuyu bitirdin, tekrar oturumu olarak eklenir.</p>}
      <div className="rows rounded-card bg-card">
        <SettingRow title="Süre"><Stepper label="Süre" value={minutes} onChange={setMinutes} min={10} max={480} step={10} format={formatMinutes} /></SettingRow>
        <SettingRow title="Gün"><DayInput aria-label="Gün" className="w-auto" min={today} max={lastDay(profile.examDay, today)} value={day} onChange={setDay} /></SettingRow>
      </div>
      <Button
        disabled={!topicId}
        onClick={() => {
          const topic = getTopic(topicId)!;
          const item: PlanItem = {
            id: newId(), kind: repeat ? "routine" : "topic", topicId, title: repeat ? `${topic.name} tekrarı` : topic.name,
            day, minutes, part: 1, parts: 1, done: false, doneAt: null,
          };
          update((data) => editPlanItem(data, plan.id, item.id, item));
          onClose();
        }}
      >
        {shortDay(day)} gününe ekle
      </Button>
    </div>
  );
}

function PlanManager({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const [name, setName] = useState(plan.name);
  const [minutes, setMinutes] = useState(plan.dailyMinutes);
  const [weekend, setWeekend] = useState(plan.weekendMinutes);
  return (
    <div className="flex flex-col gap-4">
      <Field label="Program adı">{(props) => <Input {...props} className="bg-card" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />}</Field>
      <div className="rows rounded-card bg-card">
        <SettingRow title="Günlük süre" detail="Geciken oturumlar dağıtılırken kullanılır.">
          <Stepper label="Günlük süre" value={minutes} onChange={setMinutes} min={30} max={960} step={30} format={formatMinutes} />
        </SettingRow>
        <SettingRow title="Hafta sonu"><Stepper label="Hafta sonu süresi" value={weekend} onChange={setWeekend} min={30} max={960} step={30} format={formatMinutes} /></SettingRow>
      </div>
      <div className="flex gap-2.5">
        <Button variant="danger" onClick={() => { toast("Program silindi", removeWithUndo("plans", plan.id)); onClose(); }}>
          <Trash2 className="size-4" aria-hidden />Programı sil
        </Button>
        <Button
          className="flex-1"
          onClick={() => {
            update((data) => ({ ...data, plans: data.plans.map((entry) => (entry.id === plan.id ? { ...entry, name: name.trim() || entry.name, dailyMinutes: minutes, weekendMinutes: weekend } : entry)) }));
            onClose();
          }}
        >
          Kaydet
        </Button>
      </div>
    </div>
  );
}

function OtherPlans() {
  const data = useData();
  const { plans } = data;
  const today = useToday();
  const others = plans.filter((plan) => !plan.active);
  if (!others.length) return null;
  return (
    <Section title="Diğer programlar">
      <Card className="rows">
        {others.map((plan) => ({ plan, progress: planProgress(plan, today) })).map(({ plan, progress }) => (
          <div key={plan.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
            <div className="min-w-0 flex-1 basis-40">
              <p className="t-sub font-medium">{plan.name}</p>
              <p className="t-foot text-ink-2">{shortDay(plan.start)}, {progress.done}/{progress.total} oturum</p>
            </div>
            <Button size="sm" variant="tinted" onClick={() => update((data) => activatePlan(data, plan.id))}>Etkinleştir</Button>
            <IconButton
              label={`${plan.name} programını yeniden başlat`}
              onClick={() => {
                const copy = copyPlan(data, plan, today);
                if (!copy.items.some((item) => item.kind === "topic")) return toast("Bu programda bitirmediğin konu kalmamış");
                update((data) => savePlan(data, copy));
                toast(`Kopya etkin program oldu, ${relativeDay(copy.start, today).toLocaleLowerCase("tr-TR")} başlıyor`);
              }}
            >
              <Copy />
            </IconButton>
            <IconButton label={`${plan.name} programını sil`} onClick={() => toast("Program silindi", removeWithUndo("plans", plan.id))}><Trash2 /></IconButton>
          </div>
        ))}
      </Card>
    </Section>
  );
}

const WEEKDAY_NAMES = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const DAY_CHOICES = [
  { value: 7, label: "1 hafta" }, { value: 14, label: "2 hafta" }, { value: 30, label: "30 gün" }, { value: 60, label: "60 gün" }, { value: 0, label: "Sınava kadar" },
];

/** Sınavı aşan uzunluk sunulmaz; sınav günü geçmişse "sınava kadar" anlamsızdır. */
const lengthChoices = (untilExam: number) =>
  DAY_CHOICES.filter((item) => (untilExam > 0 ? !item.value || item.value < untilExam : item.value));

function pickLength(days: number, untilExam: number) {
  const choices = lengthChoices(untilExam);
  if (choices.some((item) => item.value === days)) return days;
  return untilExam > 0 && days >= untilExam ? 0 : choices[0].value;
}

function Builder({ onClose }: { onClose: () => void }) {
  const data = useData();
  const today = useToday();
  const track = data.profile.track;
  const [pref, setPref] = useState(data.planPreference);
  const [minutes, setMinutes] = useState(data.goals.dailyMinutes);
  const [start, setStart] = useState(today);
  const [seed, setSeed] = useState(0);
  // Konu, deneme ve rutin kimlikleri; önizleme yenilense de çıkarılan çıkarılmış kalır.
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [name, setName] = useState("");
  const [showAll, setShowAll] = useState(false);
  const set = (change: Partial<typeof pref>) => setPref((current) => ({ ...current, ...change }));

  const subjects = subjectsForTrack(track);
  const pending = useMemo(
    () => subjectsForTrack(track).flatMap((subject) => subject.topics).filter((topic) => !data.topics[topic.id]?.done),
    [track, data.topics],
  );
  const weekend = pref.weekendMinutes ?? minutes;
  const untilExam = diffDays(start, data.profile.examDay);
  const chosen = pickLength(pref.days, untilExam);
  const length = chosen || untilExam;
  const examOn = examWeekday(pref.restDays);
  const examDayName = WEEKDAY_NAMES[examOn];
  const examTight = (examOn >= 5 ? weekend : minutes) < EXAM_MINUTES.TYT;
  const options = useMemo(() => ({
    topics: pending.filter((topic) => !removed.has(topic.id)), strategy: pref.strategy, dailyMinutes: minutes, weekendMinutes: weekend, start, pace: pref.pace, routines: pref.routines,
    modes: pref.modes, restDays: pref.restDays, exams: pref.withExams ? examsForTrack(track) : [], seed,
  }), [pending, removed, pref, minutes, weekend, start, seed, track]);
  const items = useMemo(
    () => buildSchedule({ ...options, days: length }).filter((item) => !removed.has(item.id)),
    [options, length, removed],
  );
  const outlook = useMemo(() => planOutlook(options, data.profile.examDay), [options, data.profile.examDay]);
  const days = groupByDay(items);
  const topicCount = new Set(items.flatMap((item) => (item.topicId ? [item.topicId] : []))).size;
  const defaultName = chosen ? `${chosen} günlük program` : "Sınava kadar program";

  const save = () => {
    const plan: Plan = {
      id: newId(), name: name.trim() || defaultName, strategy: pref.strategy, dailyMinutes: minutes, weekendMinutes: weekend, restDays: pref.restDays, days: length,
      start, active: true, createdAt: Date.now(), items: items.map((item) => ({ ...item, id: newId() })),
    };
    update((current) => ({
      ...savePlan(current, plan), planPreference: pref, goals: { ...current.goals, dailyMinutes: minutes },
    }));
    toast("Programın hazır");
    onClose();
    window.scrollTo({ top: 0 });
  };

  return (
    <Page title="Yeni program" subtitle="Seçimlerin değiştikçe önizleme yenilenir" action={<Button variant="gray" onClick={onClose}>Vazgeç</Button>}>
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_1.05fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="rows">
            <SettingRow title="Hafta içi" detail="Okul ve kurs dışında, günde">
              <Stepper label="Günlük süre" value={minutes} onChange={setMinutes} min={30} max={960} step={30} format={formatMinutes} />
            </SettingRow>
            <SettingRow title="Hafta sonu" detail="Cumartesi ve pazar, günde">
              <Stepper label="Hafta sonu süresi" value={weekend} onChange={(value) => set({ weekendMinutes: value })} min={30} max={960} step={30} format={formatMinutes} />
            </SettingRow>
            <SettingRow title="Uzunluk">
              <Select aria-label="Program uzunluğu" className="w-40" value={chosen} onChange={(event) => set({ days: Number(event.target.value) })}>
                {lengthChoices(untilExam).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </Select>
            </SettingRow>
            <SettingRow title="Başlangıç">
              <DayInput aria-label="Başlangıç günü" className="w-auto" min={today} max={data.profile.examDay > today ? addDays(data.profile.examDay, -1) : undefined} value={start} onChange={setStart} />
            </SettingRow>
            <SettingRow title="Konu temposu" detail="Bir konuya ayrılacak süreyi belirler." stack>
              <Segmented
                label="Konu temposu" value={String(pref.pace)} onChange={(value) => set({ pace: Number(value) })}
                options={[{ value: "1", label: "Hızlı" }, { value: "2", label: "Normal" }, { value: "3", label: "Derin" }]}
              />
            </SettingRow>
            <SettingRow title="Dağılım" detail={pref.strategy === "focus-first" && !subjects.some((subject) => pref.modes[subject.id] === "focus") ? "Aşağıdaki derslerden en az birini odak yap, yoksa dengeli dağılır." : STRATEGIES.find((item) => item.value === pref.strategy)?.detail} stack>
              <Select aria-label="Dağılım" value={pref.strategy} onChange={(event) => set({ strategy: event.target.value as typeof pref.strategy })}>
                {STRATEGIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </Select>
            </SettingRow>
            {ROUTINES.map((routine) => (
              <SettingRow key={routine.key} title={routine.label} detail={`${routine.title.split(", ")[1]}, ${routine.minutes} dakika. Kısa günlerde atlanır.`}>
                <Switch
                  label={routine.label} checked={pref.routines.includes(routine.key)}
                  onChange={(on) => set({ routines: on ? [...pref.routines, routine.key] : pref.routines.filter((key) => key !== routine.key) })}
                />
              </SettingRow>
            ))}
            <SettingRow title={`${examDayName} denemesi`} detail={`Her ${examDayName.toLocaleLowerCase("tr-TR")} sırayla bir genel deneme ekler.${examTight ? " Deneme, o gün için seçtiğin süreyi aşar." : ""}`}>
              <Switch label={`${examDayName} denemesi`} checked={pref.withExams} onChange={(withExams) => set({ withExams })} />
            </SettingRow>
            <SettingRow title="Dinlenme günleri" stack>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map((label, index) => {
                  const rest = pref.restDays.includes(index);
                  return (
                    <button
                      key={label} type="button" aria-pressed={rest} disabled={!rest && pref.restDays.length >= 6}
                      onClick={() => set({ restDays: rest ? pref.restDays.filter((item) => item !== index) : [...pref.restDays, index] })}
                      className={cn("press t-foot min-h-11 rounded-xl font-medium", rest ? "bg-accent text-on-accent" : "bg-fill")}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </SettingRow>
          </Card>

          <Section title="Dersler" detail="Odak dersler üç kat sık gelir, kapalı dersler hiç gelmez.">
            <Card className="rows [--row-inset:4rem]">
              {subjects.map((subject) => {
                const left = subject.topics.filter((topic) => !data.topics[topic.id]?.done).length;
                if (!left) return null;
                return (
                  <div key={subject.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                    <SubjectMark id={subject.id} />
                    <div className="min-w-0 flex-1 basis-28">
                      <p className="t-sub font-medium">{subjectName(subject.id)}</p>
                      <p className="t-foot text-ink-2">{left} konu kaldı</p>
                    </div>
                    <Segmented<SubjectMode>
                      label={`${subjectName(subject.id)} ağırlığı`} className="w-52 max-w-full" value={pref.modes[subject.id] ?? "normal"}
                      onChange={(mode) => set({ modes: { ...pref.modes, [subject.id]: mode } })}
                      options={[{ value: "exclude", label: "Kapalı" }, { value: "normal", label: "Normal" }, { value: "focus", label: "Odak" }]}
                    />
                  </div>
                );
              })}
            </Card>
          </Section>
        </div>

        <div className="min-w-0 lg:sticky lg:top-6">
          {untilExam <= 0 && (
            <div className="mb-6 flex flex-wrap items-center gap-3 rounded-card bg-warn-soft px-4 py-3.5">
              <p className="t-sub min-w-0 flex-1 basis-56 font-medium text-warn">Sınav günün geçmiş görünüyor. Yeni tarihi girersen program sınava göre ayarlanır.</p>
              <LinkButton href="/ayarlar" size="sm" variant="gray">Tarihi değiştir</LinkButton>
            </div>
          )}
          {outlook && <OutlookCard outlook={outlook} examDay={data.profile.examDay} onFit={(value) => { setPref((current) => ({ ...current, weekendMinutes: Math.min(960, weekend + value - minutes) })); setMinutes(value); }} />}
          <Section
            title="Önizleme" detail={items.length ? `${topicCount} konu, ${formatMinutes(totalMinutes(items))}` : undefined}
            action={<Button variant="tinted" size="sm" onClick={() => setSeed(seed + 1)} disabled={pref.strategy === "difficulty-first" || pref.strategy === "short-first"}><Shuffle className="size-4" aria-hidden />Karıştır</Button>}
          >
            <Card className="overflow-hidden">
              {days.length ? (
                <div className="divide-y-[0.5px] lg:max-h-[58dvh] lg:overflow-y-auto" tabIndex={0} role="region" aria-label="Program önizlemesi">
                  {(showAll ? days : days.slice(0, 7)).map(([day, list]) => (
                    <div key={day} className="px-4 py-3">
                      <p className="t-foot flex justify-between font-medium text-ink-2">
                        <span>{longDay(day)}</span><span className="num">{formatMinutes(totalMinutes(list))}</span>
                      </p>
                      <ul className="mt-1">
                        {list.map((item) => (
                          <li key={item.id} className="flex min-h-11 items-center gap-2.5">
                            <SubjectMark size="sm" id={getTopic(item.topicId)?.subjectId ?? routineSubject(item.title)} />
                            <span className="t-sub min-w-0 flex-1 truncate">{item.title}{item.parts > 1 && ` (${item.part}/${item.parts})`}</span>
                            <span className="t-foot num text-ink-2">{item.minutes} dk</span>
                            <IconButton label={`${item.title} konusunu çıkar`} variant="plain" className="-mr-2 text-ink-3" onClick={() => setRemoved(new Set([...removed, item.topicId ?? item.id]))}><X /></IconButton>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {!showAll && days.length > 7 && (
                    <button type="button" className="press-row t-sub w-full py-3 font-medium text-accent-ink" onClick={() => setShowAll(true)}>Kalan {days.length - 7} günü göster</button>
                  )}
                </div>
              ) : (
                <Empty icon={CalendarRange} title="Dağıtılacak konu yok" detail={pending.length ? "En az bir dersi açık bırak." : "Bütün konuları bitirmişsin."} />
              )}
            </Card>
            {removed.size > 0 && <Button variant="plain" size="sm" className="mt-1" onClick={() => setRemoved(new Set())}>Çıkardığın {removed.size} oturumu geri getir</Button>}
          </Section>
          <div className="mt-4 flex items-end gap-2.5">
            <Field label="Program adı" className="flex-1">{(props) => <Input {...props} className="bg-card" maxLength={80} placeholder={defaultName} value={name} onChange={(event) => setName(event.target.value)} />}</Field>
            <Button onClick={save} disabled={!items.length}>Programı kaydet</Button>
          </div>
        </div>
      </div>
    </Page>
  );
}

/** Seçilen tempoyla konuların sınava yetişip yetişmediği. */
function OutlookCard({ outlook, examDay, onFit }: { outlook: Outlook; examDay: string; onFit: (minutes: number) => void }) {
  const spare = outlook.finish ? diffDays(outlook.finish, examDay) : 0;
  return (
    <div className={cn("mb-6 flex flex-wrap items-center gap-3 rounded-card px-4 py-3.5", outlook.finish ? "bg-good-soft" : "bg-warn-soft")} aria-live="polite">
      <div className="min-w-0 flex-1 basis-56">
        <p className={cn("t-headline", outlook.finish ? "text-good" : "text-warn")}>
          {outlook.finish ? `Konular ${shortDay(outlook.finish)} günü biter` : `${outlook.missing} konu sınava yetişmiyor`}
        </p>
        <p className="t-foot mt-0.5">
          {outlook.finish
            ? `Sınavdan ${spare} gün önce. ${spare >= 14 ? "Kalan sürede tekrar ve deneme yapabilirsin." : "Tekrara az vakit kalıyor, süreyi biraz artırmak iyi olur."}`
            : outlook.needed ? `Yetişmesi için hafta içi günde ${formatMinutes(outlook.needed)} gerekir.` : "Konu temposunu hızlandır veya bazı dersleri kapat."}
        </p>
      </div>
      {!outlook.finish && outlook.needed && <Button size="sm" variant="gray" onClick={() => onFit(outlook.needed!)}>Süreyi artır</Button>}
    </div>
  );
}
