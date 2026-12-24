"use client";

import { ChevronDown, ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { subjectName } from "@/components/shared/subject";
import { useOpenParam } from "@/components/shared/use-param";
import { Page } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { LineChart } from "@/components/ui/charts";
import { Chip, DayInput, Field, Input, NumberInput, SearchInput, Segmented, SettingRow, Switch, Textarea } from "@/components/ui/fields";
import { Sheet } from "@/components/ui/sheet";
import { Badge, Card, Empty, Section, Stat, StatGrid } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { putItem, reviewWeakTopics } from "@/lib/actions";
import { fullDay, shortDay } from "@/lib/dates";
import { byNewest, examNets, fullExams, goalTotal, isBranchExam, isFullExam, totalNet } from "@/lib/exams";
import { formatNet, formatScore, signed } from "@/lib/format";
import { cleared, elapsedMs, getTimer, setTimer, studyDay } from "@/lib/timer";
import { getData, newId, removeWithUndo, update, useData, useToday } from "@/lib/store";
import type { Difficulty, PracticeExam, SectionScore } from "@/lib/store/types";
import { examsForTrack, getSubject, getTopic, type ExamType } from "@/lib/yks/curriculum";
import { examScore } from "@/lib/yks/score";
import { EXAM_MINUTES, getSection, netOf, sectionsFor, type SectionDef } from "@/lib/yks/sections";
import { cn } from "@/lib/utils";

const DIFFICULTY: Array<{ value: Difficulty; label: string }> = [
  { value: "EASY", label: "Kolay" }, { value: "MEDIUM", label: "Orta" }, { value: "HARD", label: "Zor" },
];

/** Sayaçtaki deneme modundan gelen sonuç formu: sınav, süre ve gün hazır gelir. */
interface TimedExam {
  exam: ExamType;
  minutes: number;
  day: string;
}
function timedExam(): TimedExam | null {
  const [timer, now] = [getTimer(), Date.now()];
  const minutes = Math.round(elapsedMs(timer, now) / 60_000);
  return timer.mode === "exam" && minutes > 0 ? { exam: timer.exam ?? "TYT", minutes, day: studyDay(timer, now) } : null;
}

export function ExamsPage() {
  const data = useData();
  const params = useSearchParams();
  const [timed, setTimed] = useState(() => (params.has("sayac") ? timedExam() : null));
  const own = examsForTrack(data.profile.track);
  // Alan değişince eski sınavın denemeleri görünmez kalmasın.
  const types = [...own, ...(["AYT", "YDT"] as const).filter((item) => !own.includes(item) && data.exams.some((exam) => exam.exam === item))];
  const [adding, setAdding] = useOpenParam("yeni", "modal");
  const [editing, setEditing] = useState<PracticeExam | null>(null);
  const [type, setType] = useState<ExamType>(() => [...data.exams].sort(byNewest)[0]?.exam ?? "TYT");
  const [query, setQuery] = useState("");
  const current = types.includes(type) ? type : types[0];

  const needle = query.trim().toLocaleLowerCase("tr-TR");
  const list = data.exams
    .filter((exam) => exam.exam === current && exam.name.toLocaleLowerCase("tr-TR").includes(needle))
    .sort(byNewest);
  const full = fullExams(data, current);
  const nets = full.map(totalNet);
  const last = nets.at(-1);
  const average = nets.length ? nets.slice(-5).reduce((sum, net) => sum + net, 0) / Math.min(5, nets.length) : null;
  const goal = goalTotal(data.goals.nets, current, data.profile.track);

  return (
    <Page
      title="Denemeler" subtitle={data.exams.length ? `${data.exams.length} deneme kayıtlı` : "Netlerini kaydet, gidişatını gör"}
      action={<Button onClick={() => setAdding(true)}><Plus className="size-4.5" aria-hidden />Deneme ekle</Button>}
    >
      {!data.exams.length ? (
        <Card>
          <Empty
            icon={ClipboardList} title="Henüz deneme yok" detail="Doğru ve yanlışlarını gir; net, puan ve eksik konuların kendiliğinden hesaplansın."
            action={<Button onClick={() => setAdding(true)}>İlk denemeni ekle</Button>}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {types.length > 1 && <Segmented label="Sınav" className="max-w-sm" value={current} onChange={setType} options={types.map((value) => ({ value, label: value }))} />}
          {full.length > 0 && (
            <>
              <StatGrid className="grid-cols-2 sm:grid-cols-4">
                <Stat label="Son net" value={formatNet(last!)} detail={nets.length > 1 ? `${signed(Math.round((last! - nets.at(-2)!) * 100) / 100)} net` : shortDay(full.at(-1)!.day)} />
                <Stat label="Son 5 ortalaması" value={formatNet(Math.round(average! * 10) / 10)} />
                <Stat label="En yüksek" value={formatNet(Math.max(...nets))} />
                <Stat label="Hedef" value={goal ? formatNet(goal) : "Yok"} detail={goal ? (last! >= goal ? "ulaştın" : `${formatNet(Math.round((goal - last!) * 100) / 100)} net kaldı`) : "Bütün testlere hedef yaz"} />
              </StatGrid>
              {full.length > 1 && (
                <Section title="Net gelişimi" detail={goal ? "Kesikli çizgi hedefin" : undefined}>
                  <Card className="p-4">
                    <LineChart
                      label={`${current} net gelişimi`} format={formatNet} goal={goal || null}
                      points={full.slice(-20).map((exam) => ({ id: exam.id, label: shortDay(exam.day), detail: `${exam.name}, ${shortDay(exam.day)}`, value: totalNet(exam) }))}
                    />
                  </Card>
                </Section>
              )}
            </>
          )}
          <Section title={`${current} denemeleri`} action={list.length > 6 || needle ? <div className="w-52"><SearchInput value={query} onChange={setQuery} placeholder="Deneme ara" /></div> : undefined}>
            <Card>
              {list.length ? (
                <ul className="rows">{list.map((exam) => <ExamRow key={exam.id} exam={exam} onEdit={() => setEditing(exam)} />)}</ul>
              ) : (
                <p className="t-sub px-4 py-5 text-ink-2">{needle ? "Bu adla deneme bulunamadı." : `Henüz ${current} denemesi eklemedin.`}</p>
              )}
            </Card>
          </Section>
        </div>
      )}
      <Sheet open={adding || !!editing} onClose={() => { setAdding(false); setEditing(null); setTimed(null); }} title={editing ? "Denemeyi düzenle" : "Deneme ekle"} wide>
        {(adding || editing) && (
          <ExamForm
            key={editing?.id ?? "yeni"} initial={editing} timed={editing ? null : timed} startType={timed && own.includes(timed.exam) ? timed.exam : own.includes(current) ? current : own[0]}
            onClose={(saved) => {
              setAdding(false);
              setEditing(null);
              setTimed(null);
              if (saved) setType(saved);
            }}
          />
        )}
      </Sheet>
    </Page>
  );
}

function ExamRow({ exam, onEdit }: { exam: PracticeExam; onEdit: () => void }) {
  const { profile, exams } = useData();
  const full = isFullExam(exam, profile.track);
  const previous = full
    ? [...exams].sort(byNewest).find((item) => item.exam === exam.exam && item.id !== exam.id && byNewest(exam, item) < 0 && isFullExam(item, profile.track))
    : undefined;
  const delta = previous ? Math.round((totalNet(exam) - totalNet(previous)) * 100) / 100 : null;
  const score = exam.exam === "TYT" && full ? examScore("TYT", examNets(exam)) : null;
  return (
    <li>
      <details className="group">
        <summary className="press-row flex min-h-16 list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0 flex-1">
            <p className="t-sub font-medium">{exam.name}</p>
            <p className="t-foot mt-0.5 text-ink-2">
              {fullDay(exam.day)}, {DIFFICULTY.find((item) => item.value === exam.difficulty)!.label.toLocaleLowerCase("tr-TR")}{!full && (isBranchExam(exam) ? ", branş denemesi" : ", başka alanın testleri")}
            </p>
          </div>
          {delta !== null && delta !== 0 && <Badge tone={delta > 0 ? "good" : "bad"} className="hidden sm:inline-flex">{signed(delta)}</Badge>}
          <p className="t-title num">{formatNet(totalNet(exam))}</p>
          <ChevronDown className="size-4 text-ink-3 transition-transform duration-300 ease-spring group-open:rotate-180" aria-hidden />
        </summary>
        <div className="px-4 pb-4">
          <div className="-mx-1 overflow-x-auto px-1" tabIndex={0} role="region" aria-label={`${exam.name} sonuçları`}>
            <table className="t-foot num w-full min-w-72 text-right">
              <thead className="text-ink-2"><tr><th className="py-1.5 text-left font-medium">Test</th><th className="font-medium">Doğru</th><th className="font-medium">Yanlış</th><th className="font-medium">Boş</th><th className="font-medium">Net</th></tr></thead>
              <tbody>
                {exam.sections.map((section) => <SectionRows key={section.key} section={section} />)}
              </tbody>
            </table>
          </div>
          {score !== null && <p className="t-foot mt-3 text-ink-2">Yaklaşık TYT puanı (OBP&apos;siz): <strong className="num text-ink">{formatScore(score)}</strong></p>}
          {exam.weakTopics.length > 0 && (
            <div className="mt-3">
              <p className="t-foot mb-1.5 text-ink-2">Eksik çıkan konular</p>
              <div className="flex flex-wrap gap-1.5">{exam.weakTopics.map((id) => <Badge key={id} tone="bad">{getTopic(id)?.name}</Badge>)}</div>
            </div>
          )}
          {exam.notes && <p className="t-sub mt-3 whitespace-pre-wrap break-words">{exam.notes}</p>}
          <div className="mt-4 flex gap-2">
            <Button size="sm" variant="tinted" onClick={onEdit}><Pencil className="size-4" aria-hidden />Düzenle</Button>
            <Button size="sm" variant="danger" onClick={() => toast("Deneme silindi", removeWithUndo("exams", exam.id))}><Trash2 className="size-4" aria-hidden />Sil</Button>
          </div>
        </div>
      </details>
    </li>
  );
}

function SectionRows({ section }: { section: SectionScore }) {
  const def = getSection(section.key)!;
  const cells = (correct: number, wrong: number, max: number) => (
    <><td>{correct}</td><td>{wrong}</td><td>{max - correct - wrong}</td><td className="font-semibold">{formatNet(netOf(correct, wrong))}</td></>
  );
  return (
    <>
      <tr className="border-t-[0.5px]"><td className="py-2 text-left font-medium">{def.name}</td>{cells(section.correct, section.wrong, def.max)}</tr>
      {def.parts?.map((part) => {
        const value = section.parts?.[part.key];
        return value ? <tr key={part.key} className="text-ink-2"><td className="pb-1.5 pl-4 text-left">{part.name}</td>{cells(value.correct, value.wrong, part.max)}</tr> : null;
      })}
    </>
  );
}

type Pair = { correct: number | null; wrong: number | null };
const EMPTY_PAIR: Pair = { correct: null, wrong: null };
const filled = (pair: Pair | undefined): pair is Pair => !!pair && (pair.correct !== null || pair.wrong !== null);

function ExamForm({
  initial, timed, startType, onClose,
}: {
  initial: PracticeExam | null;
  timed: TimedExam | null;
  startType: ExamType;
  onClose: (saved?: ExamType) => void;
}) {
  const data = useData();
  const today = useToday();
  const track = data.profile.track;
  const [exam, setExam] = useState<ExamType>(initial?.exam ?? startType);
  const [name, setName] = useState(initial?.name ?? "");
  const [day, setDay] = useState(initial?.day ?? timed?.day ?? today);
  const [difficulty, setDifficulty] = useState<Difficulty>(initial?.difficulty ?? "MEDIUM");
  const [minutes, setMinutes] = useState<number | null>(initial?.minutes ?? timed?.minutes ?? null);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [weak, setWeak] = useState<string[]>(initial?.weakTopics ?? []);
  const [detailed, setDetailed] = useState(!!initial?.sections.some((section) => section.parts));
  const [values, setValues] = useState<Record<string, Pair>>(() =>
    Object.fromEntries((initial?.sections ?? []).flatMap((section) => [
      [section.key, { correct: section.correct, wrong: section.wrong }],
      ...Object.entries(section.parts ?? {}).map(([key, value]) => [`${section.key}.${key}`, value]),
    ])),
  );
  const [fill, setFill] = useState<boolean | null>(initial ? false : null);
  const [error, setError] = useState("");

  // Alan değişmiş olsa da eski denemenin testleri düzenlenebilir kalır.
  const defs = useMemo(() => {
    const list = sectionsFor(exam, track);
    const extra = (initial?.exam === exam ? initial.sections : [])
      .map((section) => getSection(section.key)!)
      .filter((section) => !list.includes(section));
    return [...list, ...extra];
  }, [exam, track, initial]);

  const pairOf = (def: SectionDef): Pair => {
    if (!detailed || !def.parts) return values[def.key] ?? EMPTY_PAIR;
    const parts = def.parts.map((part) => values[`${def.key}.${part.key}`]).filter(filled);
    // Ders ayrıntısı girilmemiş testin toplamı kaybolmaz.
    if (!parts.length) return values[def.key] ?? EMPTY_PAIR;
    return {
      correct: parts.reduce((sum, pair) => sum + (pair.correct ?? 0), 0),
      wrong: parts.reduce((sum, pair) => sum + (pair.wrong ?? 0), 0),
    };
  };
  const setPair = (key: string, change: Partial<Pair>) => {
    setError("");
    setValues((current) => ({ ...current, [key]: { ...(current[key] ?? EMPTY_PAIR), ...change } }));
  };
  const hasParts = (def: SectionDef) => detailed && !!def.parts?.some((part) => filled(values[`${def.key}.${part.key}`]));
  const toggleDetailed = (on: boolean) => {
    // Kapatınca derslerin toplamı testin kendi alanına yazılır.
    if (!on) setValues({ ...values, ...Object.fromEntries(defs.filter(hasParts).map((def) => [def.key, pairOf(def)])) });
    setDetailed(on);
  };
  const entered = defs.filter((def) => filled(pairOf(def)));
  // Genel denemede hiç dokunulmayan test 0 nettir; yoksa deneme branş sayılıp eğilime girmez.
  const own = sectionsFor(exam, track);
  const missing = own.filter((def) => !entered.includes(def));
  const partial = entered.length > 0 && missing.length > 0 && missing.length < own.length;
  const whole = partial && (fill ?? missing.length < own.length / 2);
  const total = entered.reduce((sum, def) => sum + netOf(pairOf(def).correct ?? 0, pairOf(def).wrong ?? 0), 0);
  const tooMany = (pair: Pair | undefined, max: number) => (pair?.correct ?? 0) + (pair?.wrong ?? 0) > max;

  const save = () => {
    if (!entered.length) return setError("En az bir testin sonucunu gir.");
    if (!day || day > today) return setError("Deneme tarihi ileri bir gün olamaz.");
    const invalid = entered.find((def) =>
      hasParts(def)
        ? def.parts!.some((part) => tooMany(values[`${def.key}.${part.key}`], part.max))
        : tooMany(pairOf(def), def.max),
    );
    if (invalid) return setError(`${invalid.name}: doğru ve yanlış toplamı soru sayısını aşıyor.`);
    const count = data.exams.filter((item) => item.exam === exam).length + (initial ? 0 : 1);
    const weakTopics = weak.filter((id) => defs.some((def) => def.subjectIds.includes(getTopic(id)?.subjectId ?? "")));
    const added = weakTopics.filter((id) => !initial?.weakTopics.includes(id));
    const before = data.topics;
    if (data.settings.autoReview) update((current) => reviewWeakTopics(current, added, day, today));
    const moved = added.filter((id) => getData().topics[id] !== before[id]).length;
    update((current) => putItem(current, "exams", {
      id: initial?.id ?? newId(), name: name.trim() || `${exam} denemesi ${count}`, exam, day, difficulty, minutes,
      notes: notes.trim(), createdAt: initial?.createdAt ?? Date.now(),
      weakTopics,
      sections: defs.filter((def) => entered.includes(def) || (whole && missing.includes(def))).map((def): SectionScore => {
        const pair = pairOf(def);
        const parts = hasParts(def)
          ? Object.fromEntries(def.parts!.flatMap((part) => {
              const value = values[`${def.key}.${part.key}`];
              return filled(value) ? [[part.key, { correct: value.correct ?? 0, wrong: value.wrong ?? 0 }]] : [];
            }))
          : undefined;
        return { key: def.key, correct: pair.correct ?? 0, wrong: pair.wrong ?? 0, ...(parts ? { parts } : {}) };
      }),
    }));
    toast(`${initial ? "Deneme güncellendi" : `${formatNet(Math.round(total * 100) / 100)} net kaydedildi`}${moved ? `, ${moved} konu yarının tekrarına eklendi` : ""}`);
    // Süre denemeyle kaydedildi; sayaçta kalıp ikinci kez yazılmasın.
    if (timed) setTimer(cleared);
    onClose(exam);
  };

  return (
    <form className="flex flex-col gap-5" onSubmit={(event) => { event.preventDefault(); save(); }}>
      {!initial && examsForTrack(track).length > 1 && (
        <Segmented label="Sınav türü" value={exam} onChange={(value) => { setExam(value); setError(""); }} options={examsForTrack(track).map((value) => ({ value, label: value }))} />
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Deneme adı">{(props) => <Input {...props} className="bg-card" maxLength={100} placeholder="Örn. Türkiye geneli 4" value={name} onChange={(event) => setName(event.target.value)} />}</Field>
        <Field label="Tarih">{(props) => <DayInput {...props} className="bg-card" max={today} value={day} onChange={setDay} />}</Field>
      </div>

      <div>
        <div className="mb-2 flex min-h-9 items-center justify-between gap-3 px-0.5">
          <p className="t-headline">Sonuçlar</p>
          {defs.some((def) => def.parts) && (
            <span className="t-foot flex items-center gap-2.5 text-ink-2">Ders ders gir<Switch label="Ders ders gir" checked={detailed} onChange={toggleDetailed} /></span>
          )}
        </div>
        <div className="rows rounded-card bg-card">
          {defs.map((def) => {
            const pair = pairOf(def);
            const rows = detailed && def.parts ? def.parts.map((part) => ({ id: `${def.key}.${part.key}`, name: part.name, max: part.max })) : null;
            return (
              <div key={def.key} className="px-4 py-2.5">
                <ScoreLine
                  name={def.name} max={def.max} pair={pair} locked={!!rows} bad={tooMany(pair, def.max)}
                  onChange={(change) => setPair(def.key, change)}
                />
                {rows?.map((row) => (
                  <ScoreLine key={row.id} sub name={row.name} max={row.max} pair={values[row.id] ?? EMPTY_PAIR} bad={tooMany(values[row.id], row.max)} onChange={(change) => setPair(row.id, change)} />
                ))}
              </div>
            );
          })}
        </div>
        {partial ? (
          <div className="mt-3 rounded-card bg-card">
            <SettingRow title="Genel deneme" detail={whole ? `${missing.map((def) => def.short).join(", ")} 0 net sayılır.` : "Yalnızca girdiğin testler, branş denemesi olarak kaydedilir."}>
              <Switch label="Genel deneme" checked={whole} onChange={setFill} />
            </SettingRow>
          </div>
        ) : <p className="t-foot mt-2 px-1 text-ink-2">Tek test girersen branş denemesi olarak kaydedilir.</p>}
      </div>

      <WeakPicker defs={defs} value={weak} onChange={setWeak} toReview={data.settings.autoReview} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <p className="t-foot mb-1.5 px-0.5 font-medium text-ink-2">Zorluk</p>
          <Segmented label="Zorluk" value={difficulty} onChange={setDifficulty} options={DIFFICULTY} />
        </div>
        <Field label="Süre (dakika)" hint={timed ? "Sayaçtan geldi, günün çalışma süresine eklenir." : "Günün çalışma süresine eklenir. Denemeyi çalışma olarak da kaydettiysen boş bırak, iki kez sayılır."}>{(props) => <NumberInput {...props} className="bg-card" max={600} placeholder={String(EXAM_MINUTES[exam])} value={minutes} onChange={(value) => setMinutes(value || null)} />}</Field>
      </div>
      <Field label="Notlar">{(props) => <Textarea {...props} className="bg-card" maxLength={2000} placeholder="Süreyi nasıl kullandın, nerede hata yaptın?" value={notes} onChange={(event) => setNotes(event.target.value)} />}</Field>
      {error && <p role="alert" className="t-sub font-medium text-bad">{error}</p>}
      <div className="sticky -bottom-6 -mx-5 -mb-6 bg-canvas px-5 pb-6 pt-2 dark:bg-[#161618]">
        <Button type="submit" size="lg" className="w-full">{entered.length ? `${formatNet(Math.round(total * 100) / 100)} net, kaydet` : "Kaydet"}</Button>
      </div>
    </form>
  );
}

function ScoreLine({
  name, max, pair, onChange, locked, bad, sub,
}: {
  name: string;
  max: number;
  pair: Pair;
  onChange: (change: Partial<Pair>) => void;
  locked?: boolean;
  bad: boolean;
  sub?: boolean;
}) {
  const input = "w-15 px-1 text-center";
  return (
    <div className={cn("flex min-h-12 items-center gap-2", sub && "pl-3")}>
      <div className="min-w-0 flex-1">
        <p className={cn("t-sub truncate", sub ? "text-ink-2" : "font-medium")}>{name}</p>
        {!sub && <p className={cn("t-cap", bad ? "text-bad" : "text-ink-2")}>{bad ? `En çok ${max} soru` : `${max} soru`}</p>}
      </div>
      {locked ? <span className="t-foot num text-ink-2">{pair.correct ?? 0} D, {pair.wrong ?? 0} Y</span> : (
        <>
          <NumberInput aria-label={`${name} doğru`} placeholder="D" aria-invalid={bad || undefined} className={input} max={max} value={pair.correct} onChange={(correct) => onChange({ correct })} />
          <NumberInput aria-label={`${name} yanlış`} placeholder="Y" aria-invalid={bad || undefined} className={input} max={max} value={pair.wrong} onChange={(wrong) => onChange({ wrong })} />
        </>
      )}
      <output className="t-headline num w-14 text-right">{filled(pair) ? formatNet(netOf(pair.correct ?? 0, pair.wrong ?? 0)) : ""}</output>
    </div>
  );
}

function WeakPicker({ defs, value, onChange, toReview }: { defs: SectionDef[]; value: string[]; onChange: (ids: string[]) => void; toReview: boolean }) {
  const subjects = defs.flatMap((def) => def.subjectIds).map((id) => getSubject(id)!);
  const [open, setOpen] = useState("");
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  const active = subjects.find((subject) => subject.id === open);
  return (
    <div>
      <p className="t-headline px-0.5">Eksik çıkan konular</p>
      <p className="t-foot mb-2.5 px-0.5 text-ink-2">Yanlış veya boş bıraktığın konuları seç. {toReview && "Denemeden önce bitirdiklerin yarın tekrara gelir. "}Sık çıkanları Analiz gösterir.</p>
      <div className="flex flex-wrap gap-2">
        {subjects.map((subject) => {
          const count = value.filter((id) => getTopic(id)?.subjectId === subject.id).length;
          return <Chip key={subject.id} className={open === subject.id ? "" : "bg-card"} selected={open === subject.id} onClick={() => setOpen(open === subject.id ? "" : subject.id)}>{subject.name}{count > 0 && ` (${count})`}</Chip>;
        })}
      </div>
      {active && (
        <div className="mt-3 max-h-64 overflow-y-auto rounded-card bg-card p-3" role="group" aria-label={`${subjectName(active.id)} konuları`}>
          <div className="flex flex-wrap gap-2">
            {active.topics.map((topic) => <Chip key={topic.id} selected={value.includes(topic.id)} onClick={() => toggle(topic.id)}>{topic.name}</Chip>)}
          </div>
        </div>
      )}
    </div>
  );
}

