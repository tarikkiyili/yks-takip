"use client";

import { Clock3, NotebookPen, Pause, Pencil, Play, Plus, RotateCcw, SkipForward, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SubjectMark, SubjectSelect, subjectName } from "@/components/shared/subject";
import { Page } from "@/components/shell/page";
import { Button, IconButton } from "@/components/ui/button";
import { DayInput, Field, NumberInput, Segmented, Textarea } from "@/components/ui/fields";
import { Rings } from "@/components/ui/ring";
import { Sheet } from "@/components/ui/sheet";
import { Card, Empty, Section, Stat, StatGrid } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { putItem } from "@/lib/actions";
import { unlockAudio } from "@/lib/chime";
import { relativeDay, weekStart, addDays } from "@/lib/dates";
import { formatClock, formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { dayStats } from "@/lib/stats";
import { newId, removeWithUndo, update, useData, useToday } from "@/lib/store";
import type { StudySession } from "@/lib/store/types";
import { examsForTrack, type ExamType } from "@/lib/yks/curriculum";
import {
  cleared, elapsedMs, focusMs, nextPhase, pause, setTimer, shownMs, start, studyDay, totalMs, useNow, useTimer, type TimerMode,
} from "@/lib/timer";

const PHASES = { focus: "Odak", short: "Kısa mola", long: "Uzun mola" };

export function TimerPage() {
  const data = useData();
  const today = useToday();
  const [manual, setManual] = useState(false);
  const [finishing, setFinishing] = useState<{ minutes: number; day: string } | null>(null);
  const from = weekStart(today);
  const week = dayStats(data, from, addDays(from, 6));
  const todayMinutes = week.find((day) => day.day === today)?.minutes ?? 0;
  const weekMinutes = week.reduce((sum, day) => sum + day.minutes, 0);

  return (
    <Page
      title="Sayaç" subtitle={`Bugün ${formatMinutes(todayMinutes)} çalıştın`}
      action={<Button variant="tinted" onClick={() => setManual(true)}><Plus className="size-4.5" aria-hidden />Elle ekle</Button>}
    >
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.15fr_1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <TimerCard onFinish={setFinishing} />
          <StatGrid className="grid-cols-3">
            <Stat label="Bugün" value={<span className="max-sm:text-[1.0625rem]">{formatMinutes(todayMinutes)}</span>} detail={`hedef ${formatMinutes(data.goals.dailyMinutes)}`} />
            <Stat label="Bu hafta" value={<span className="max-sm:text-[1.0625rem]">{formatMinutes(weekMinutes)}</span>} />
            <Stat label="Çalışılan gün" value={`${week.filter((day) => day.minutes > 0).length}/7`} />
          </StatGrid>
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <Sessions />
          <Section title="Not defteri" detail="Yazdıkça kaydedilir">
            <Textarea
              aria-label="Not defteri" className="min-h-36 bg-card" maxLength={20_000} value={data.notes}
              placeholder="Haftalık odağın, aklına takılanlar, formüller"
              onChange={(event) => update((current) => ({ ...current, notes: event.target.value }))}
            />
          </Section>
        </div>
      </div>
      <Sheet open={manual} onClose={() => setManual(false)} title="Çalışma ekle">
        {manual && <SessionForm onClose={() => setManual(false)} />}
      </Sheet>
      <Sheet open={finishing !== null} onClose={() => setFinishing(null)} title="Çalışmanı kaydet">
        {finishing !== null && <SessionForm minutes={finishing.minutes} startDay={finishing.day} fromTimer onClose={() => setFinishing(null)} />}
      </Sheet>
    </Page>
  );
}

/** Deneme sürerken ekran kararmasın; tarayıcı desteklemiyorsa sessizce atlanır. */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let stopped = false;
    // Sekme gizlenince kilit düşer, geri gelince yeniden istenir.
    const ask = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then((next) => {
        if (stopped) void next.release();
        else lock = next;
      }).catch(() => {});
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release().catch(() => {});
    };
  }, [active]);
}

function TimerCard({ onFinish }: { onFinish: (work: { minutes: number; day: string }) => void }) {
  const { settings, profile } = useData();
  const timer = useTimer();
  const running = timer.startedAt !== null;
  const now = useNow(running);
  const elapsed = elapsedMs(timer, now);
  const pomodoro = timer.mode === "pomodoro";
  const examMode = timer.mode === "exam";
  const router = useRouter();
  const exams = examsForTrack(profile.track);
  const exam = timer.exam ?? "TYT";
  const limit = totalMs(timer, settings);
  const total = limit ?? 60 * 60_000;
  const over = examMode && elapsed >= total;
  const shown = limit === null ? Math.floor(elapsed / 1000) : Math.ceil(shownMs(timer, settings, now) / 1000);
  const name = pomodoro ? PHASES[timer.phase] : examMode ? `${exam} denemesi` : "Kronometre";
  useWakeLock(running && examMode);
  const studied = focusMs(timer, now);
  const touched = running || elapsed > 0 || timer.pending > 0;

  const change = (next: { mode: TimerMode } | { exam: ExamType }) => {
    if (touched) toast("Önce süren çalışmayı kaydet veya sıfırla");
    // Alan değiştiyse eski sınav seçili kalmasın.
    else setTimer((state) => ({ ...state, exam: exams.includes(exam) ? exam : exams[0], ...next }));
  };
  const toggle = () => {
    unlockAudio();
    if (!running && settings.sound && "Notification" in window && Notification.permission === "default") {
      void Notification.requestPermission();
    }
    setTimer((state) => (state.startedAt === null ? start(state, Date.now()) : pause(state, Date.now())));
  };

  return (
    <Card className="flex flex-col items-center gap-6 p-5 sm:p-8">
      <Segmented<TimerMode>
        label="Sayaç türü" className="w-full max-w-84" value={timer.mode} onChange={(mode) => change({ mode })}
        options={[{ value: "pomodoro", label: "Pomodoro" }, { value: "stopwatch", label: "Kronometre" }, { value: "exam", label: "Deneme" }]}
      />
      {examMode && exams.length > 1 && (
        <Segmented<ExamType> label="Sınav" className="-mt-2 w-full max-w-60" value={exam} onChange={(next) => change({ exam: next })} options={exams.map((value) => ({ value, label: value }))} />
      )}
      <Rings
        size={264} stroke={14} label={`${name}: ${formatClock(shown)}`}
        rings={[{
          label: "süre", value: limit === null ? elapsed % total : elapsed, goal: total,
          color: timer.phase === "focus" ? "var(--ring-time)" : "var(--ring-plan)",
        }]}
      >
        <div>
          <p className="t-sub font-medium text-ink-2">{over ? "Süre doldu" : limit === null ? "Geçen süre" : name}</p>
          <p className={cn("num font-semibold leading-none tracking-[-0.045em]", shown >= 3600 ? "text-[3.125rem]" : "text-[3.75rem]")} role="timer">{formatClock(shown)}</p>
          {pomodoro && (
            <p className="mt-3 flex justify-center gap-1.5" role="img" aria-label={`${timer.round} odak tamamlandı`}>
              {Array.from({ length: settings.rounds }, (_, index) => (
                <i key={index} className={index < (timer.round % settings.rounds || (timer.phase === "long" ? settings.rounds : 0)) ? "size-2 rounded-full bg-accent" : "size-2 rounded-full bg-fill-strong"} />
              ))}
            </p>
          )}
        </div>
      </Rings>
      <div className="flex items-center gap-2 sm:gap-4">
        <IconButton
          label="Sıfırla" className="sm:size-12" disabled={!touched}
          onClick={() => {
            const before = pause(timer, Date.now());
            setTimer(cleared);
            toast("Sayaç sıfırlandı", () => setTimer(() => before));
          }}
        ><RotateCcw /></IconButton>
        <Button size="lg" className="min-w-0 px-5 sm:min-w-40" disabled={over} onClick={toggle}>
          {running ? <Pause className="size-5" fill="currentColor" aria-hidden /> : <Play className="size-5" fill="currentColor" aria-hidden />}
          {running ? "Duraklat" : elapsed > 0 ? "Devam et" : "Başlat"}
        </Button>
        <IconButton label="Sonraki aşamaya geç" className="sm:size-12" disabled={!pomodoro} onClick={() => setTimer((state) => nextPhase(state, settings, Date.now()))}><SkipForward /></IconButton>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-3">
        {examMode && elapsed < 60_000 && <p className="t-foot text-center text-ink-2">Gerçek sınav süresiyle geri sayar. Bitince sonucunu girersin, süre denemeyle birlikte kaydedilir.</p>}
        {examMode && elapsed >= 60_000 && (
          <Button variant={over ? "primary" : "tinted"} onClick={() => {
            setTimer((state) => pause(state, Date.now()));
            router.push("/denemeler?yeni=1&sayac=1");
          }}>
            {over ? "Sonucunu gir" : "Bitir ve sonucunu gir"}
          </Button>
        )}
        {!examMode && <SubjectSelect aria-label="Çalışılan ders" track={profile.track} empty="Ders seçme" value={timer.subjectId ?? ""} onChange={(id) => setTimer((state) => ({ ...state, subjectId: id || null }))} />}
        {!examMode && studied >= 30_000 && (
          <Button variant="tinted" onClick={() => {
            setTimer((state) => pause(state, Date.now()));
            onFinish({ minutes: Math.max(1, Math.round(studied / 60_000)), day: studyDay(timer, Date.now()) });
          }}>
            Bitir ve {formatMinutes(Math.max(1, Math.round(studied / 60_000)))} kaydet
          </Button>
        )}
      </div>
    </Card>
  );
}

function SessionForm({ minutes: given, startDay, fromTimer, session, onClose }: { minutes?: number; startDay?: string; fromTimer?: boolean; session?: StudySession; onClose: () => void }) {
  const initial = session?.minutes ?? given;
  const data = useData();
  const { profile } = data;
  const today = useToday();
  const timer = useTimer();
  const [hours, setHours] = useState<number | null>(initial ? Math.floor(initial / 60) : null);
  const [minutes, setMinutes] = useState<number | null>(initial ? initial % 60 : null);
  const [day, setDay] = useState(session?.day ?? startDay ?? today);
  const [subjectId, setSubjectId] = useState(session?.subjectId ?? (fromTimer ? timer.subjectId ?? "" : ""));
  const [notes, setNotes] = useState(session?.notes ?? "");
  const total = Math.min(1440, (hours ?? 0) * 60 + (minutes ?? 0));
  // Bir güne 24 saatten fazla çalışma yazılamaz.
  const others = dayStats(data, day, day)[0].minutes - (session?.day === day ? session.minutes : 0);
  const shorter = session?.day === day && total <= session.minutes;
  const tooLong = total > 0 && total + others > 1440 && !shorter;
  const valid = total > 0 && !tooLong && day <= today;
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!valid) return;
        update((data) => putItem(data, "sessions", {
          id: session?.id ?? newId(), day, minutes: total, subjectId: subjectId || null, notes: notes.trim(), createdAt: session?.createdAt ?? Date.now(),
        }));
        if (fromTimer) setTimer(cleared);
        toast(session ? "Kayıt güncellendi" : `${formatMinutes(total)} kaydedildi`);
        onClose();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Saat">{(props) => <NumberInput {...props} className="t-title h-14 bg-card text-center" value={hours} onChange={setHours} max={23} placeholder="0" />}</Field>
        <Field label="Dakika">{(props) => <NumberInput {...props} className="t-title h-14 bg-card text-center" value={minutes} onChange={setMinutes} max={59} placeholder="0" />}</Field>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Ders">{(props) => <SubjectSelect {...props} className="bg-card" track={profile.track} empty="Genel" value={subjectId} onChange={setSubjectId} />}</Field>
        <Field label="Gün" hint={fromTimer && day !== today && day === startDay ? "Çalışmanın çoğu bu güne denk geliyor." : undefined}>{(props) => <DayInput {...props} className="bg-card" max={today} value={day} onChange={setDay} />}</Field>
      </div>
      <Field label="Not (isteğe bağlı)">{(props) => <Textarea {...props} className="bg-card" maxLength={4000} placeholder="Ne çalıştın, nerede zorlandın?" value={notes} onChange={(event) => setNotes(event.target.value)} />}</Field>
      {tooLong && <p role="alert" className="t-sub text-bad">O gün için {formatMinutes(others)} kayıtlı. Toplam 24 saati aşamaz.</p>}
      <Button type="submit" disabled={!valid}>{total ? `${formatMinutes(total)} kaydet` : "Süre gir"}</Button>
    </form>
  );
}

function Sessions() {
  const { sessions } = useData();
  const today = useToday();
  const [limit, setLimit] = useState(8);
  const [editing, setEditing] = useState<StudySession | null>(null);
  const sorted = [...sessions].sort((a, b) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt);
  return (
    <Section title="Çalışma günlüğü">
      <Card>
        {sorted.length ? (
          <ul className="rows [--row-inset:4rem]">
            {sorted.slice(0, limit).map((item) => <SessionRow key={item.id} item={item} today={today} onEdit={() => setEditing(item)} />)}
          </ul>
        ) : (
          <Empty icon={NotebookPen} title="Günlüğün boş" detail="Sayaçla ya da elle eklediğin çalışmalar burada görünür." />
        )}
        {sorted.length > limit && (
          <button type="button" className="press-row t-sub w-full py-3 font-medium text-accent-ink shadow-[0_-0.5px_0_var(--line)]" onClick={() => setLimit(limit + 20)}>Daha fazla göster</button>
        )}
      </Card>
      <Sheet open={!!editing} onClose={() => setEditing(null)} title="Çalışmayı düzenle">
        {editing && <SessionForm key={editing.id} session={editing} onClose={() => setEditing(null)} />}
      </Sheet>
    </Section>
  );
}

function SessionRow({ item, today, onEdit }: { item: StudySession; today: string; onEdit: () => void }) {
  return (
    <li className="flex items-start gap-3 py-2.5 pl-4 pr-2">
      {item.subjectId ? <SubjectMark id={item.subjectId} /> : <span className="grid size-9 shrink-0 place-items-center rounded-[0.7rem] bg-fill text-ink-2"><Clock3 className="size-4.5" aria-hidden /></span>}
      <div className="min-w-0 flex-1">
        <p className="t-sub font-medium">{subjectName(item.subjectId)}, {formatMinutes(item.minutes)}</p>
        <p className="t-foot text-ink-2">{relativeDay(item.day, today)}</p>
        {item.notes && <p className="t-foot mt-1 whitespace-pre-wrap break-words">{item.notes}</p>}
      </div>
      <IconButton label={`${formatMinutes(item.minutes)} çalışma kaydını düzenle`} variant="plain" className="text-ink-3" onClick={onEdit}><Pencil /></IconButton>
      <IconButton label={`${formatMinutes(item.minutes)} çalışma kaydını sil`} variant="plain" className="-ml-2 text-ink-3" onClick={() => toast("Kayıt silindi", removeWithUndo("sessions", item.id))}><Trash2 /></IconButton>
    </li>
  );
}
