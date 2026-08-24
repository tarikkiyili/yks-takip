"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Check, Pause, Play, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { deleteStudyLog, saveStudyLog } from "@/lib/actions/study-log";

interface StudyLogRecord {
  id: string;
  studyDate: string;
  durationMinutes: number;
  notes: string | null;
  createdAt: string;
}

interface TimerState {
  elapsedSeconds: number;
  running: boolean;
  startedAt: number | null;
}

interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
}

const timerKey = "yks-study-log-timer";
const todoKey = "yks-study-log-general-todos";
const generalNoteKey = "yks-study-log-general-note";

function localDateInput(date = new Date()) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function readTimerState(): TimerState {
  if (typeof window === "undefined") {
    return { elapsedSeconds: 0, running: false, startedAt: null };
  }

  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(timerKey) ?? "null",
    ) as TimerState | null;
    if (!parsed) return { elapsedSeconds: 0, running: false, startedAt: null };
    if (parsed.running && parsed.startedAt) {
      return {
        ...parsed,
        elapsedSeconds:
          parsed.elapsedSeconds +
          Math.max(0, Math.floor((Date.now() - parsed.startedAt) / 1000)),
        startedAt: Date.now(),
      };
    }
    return parsed;
  } catch {
    return { elapsedSeconds: 0, running: false, startedAt: null };
  }
}

function readTodos(): TodoItem[] {
  if (typeof window === "undefined") return [];

  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(todoKey) ?? "[]",
    ) as TodoItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readGeneralNote() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(generalNoteKey) ?? "";
}

function formatDuration(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function parseManualDuration(value: string) {
  const parts = value
    .trim()
    .split(":")
    .map((part) => Number(part));
  if (
    parts.length !== 3 ||
    parts.some((part) => !Number.isFinite(part) || part < 0)
  ) {
    return 0;
  }

  const [hours, minutes, seconds] = parts.map((part) => Math.floor(part));
  if (minutes > 59 || seconds > 59) return 0;
  return Math.round((hours * 3600 + minutes * 60 + seconds) / 60);
}

function formatManualDurationInput(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 6);
  if (!digits) return "";

  const padded = digits.padStart(6, "0");
  return `${padded.slice(0, 2)}:${padded.slice(2, 4)}:${padded.slice(4, 6)}`;
}

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${remainder} dk`;
  return remainder ? `${hours} sa ${remainder} dk` : `${hours} saat`;
}

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function StudyLogPanel({ logs }: { logs: StudyLogRecord[] }) {
  const [hydrated, setHydrated] = useState(false);
  const [activeEntryTab, setActiveEntryTab] = useState<"timer" | "manual">(
    "timer",
  );
  const [timer, setTimer] = useState<TimerState>({
    elapsedSeconds: 0,
    running: false,
    startedAt: null,
  });
  const [sessionNotes, setSessionNotes] = useState("");
  const [manualDate, setManualDate] = useState(() => localDateInput());
  const [manualTime, setManualTime] = useState("");
  const [manualNotes, setManualNotes] = useState("");
  const [generalNote, setGeneralNote] = useState("");
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [todoText, setTodoText] = useState("");
  const [notice, setNotice] = useState("");
  const [isPending, startTransition] = useTransition();

  const canSave = timer.elapsedSeconds >= 60 && !isPending;
  const durationMinutes = useMemo(
    () => Math.floor(timer.elapsedSeconds / 60),
    [timer.elapsedSeconds],
  );

  useEffect(() => {
    queueMicrotask(() => {
      setTimer(readTimerState());
      setGeneralNote(readGeneralNote());
      setTodos(readTodos());
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(timerKey, JSON.stringify(timer));
  }, [hydrated, timer]);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(todoKey, JSON.stringify(todos));
  }, [hydrated, todos]);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(generalNoteKey, generalNote);
  }, [generalNote, hydrated]);

  useEffect(() => {
    if (!timer.running) return;
    const interval = window.setInterval(() => {
      setTimer((current) => ({
        ...current,
        elapsedSeconds: current.elapsedSeconds + 1,
        startedAt: Date.now(),
      }));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timer.running]);

  function toggleTimer() {
    setTimer((current) => ({
      elapsedSeconds: current.elapsedSeconds,
      running: !current.running,
      startedAt: !current.running ? Date.now() : null,
    }));
  }

  function resetTimer() {
    setTimer({ elapsedSeconds: 0, running: false, startedAt: null });
    setNotice("");
  }

  function addTodo() {
    const text = todoText.trim();
    if (!text) return;
    setTodos((current) => [
      { id: crypto.randomUUID(), text, completed: false },
      ...current,
    ]);
    setTodoText("");
  }

  function toggleTodo(id: string) {
    setTodos((current) =>
      current.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item,
      ),
    );
  }

  function removeTodo(id: string) {
    setTodos((current) => current.filter((item) => item.id !== id));
  }

  function save() {
    if (!canSave) return;

    setNotice("");
    startTransition(async () => {
      await saveStudyLog({
        studyDate: localDateInput(),
        durationMinutes,
        notes: sessionNotes,
      });
      resetTimer();
      setSessionNotes("");
      setNotice("Çalışma kaydı eklendi.");
    });
  }

  function remove(logId: string) {
    startTransition(async () => {
      await deleteStudyLog(logId);
    });
  }

  function saveManualLog(event: React.FormEvent) {
    event.preventDefault();
    const durationMinutes = parseManualDuration(manualTime);
    if (durationMinutes <= 0) {
      setNotice("Geçmiş kayıt için geçerli bir süre gir.");
      return;
    }

    setNotice("");
    startTransition(async () => {
      await saveStudyLog({
        studyDate: manualDate,
        durationMinutes,
        notes: manualNotes,
      });
      setManualTime("");
      setManualNotes("");
      setNotice("Geçmiş çalışma kaydı eklendi.");
    });
  }

  return (
    <div className="mx-auto grid w-full max-w-[1500px] gap-5 pb-10 xl:grid-cols-[minmax(0,1.08fr)_minmax(460px,0.92fr)]">
      <div className="grid min-w-0 gap-5">
        <section className="rounded-xl border border-[color:var(--app-border)] bg-[color:var(--app-card)] p-5 shadow-[var(--app-shadow)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[color:var(--app-muted-text)]">
              Çalışma kaydı
            </p>
            <div className="inline-flex rounded-lg border border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] p-1">
              {[
                ["timer", "Sayaç"],
                ["manual", "Geçmiş ekle"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() =>
                    setActiveEntryTab(value as "timer" | "manual")
                  }
                  className={cn(
                    "h-8 rounded-md px-3 text-xs font-semibold transition",
                    activeEntryTab === value
                      ? "bg-[color:var(--app-card)] text-[color:var(--app-text)] shadow-sm"
                      : "text-[color:var(--app-muted-text)] hover:text-[color:var(--app-text)]",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {activeEntryTab === "timer" ? (
            <>
              <div className="mt-6 rounded-2xl border border-[color:var(--app-border)] bg-[linear-gradient(135deg,var(--app-accent-strong),var(--app-sidebar))] p-8 text-center text-[color:var(--app-accent-foreground)] shadow-[0_18px_55px_rgba(15,23,42,0.18)]">
                <p className="font-mono text-5xl font-semibold tracking-[-0.04em]">
                  {formatDuration(timer.elapsedSeconds)}
                </p>
                <p className="mt-2 text-sm opacity-85">
                  {timer.running
                    ? "Sayaç çalışıyor; başka sayfaya geçsen de devam eder."
                    : timer.elapsedSeconds
                      ? "Sayaç duraklatıldı."
                      : "Hazır olduğunda başlat."}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={toggleTimer}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-4 text-sm font-semibold text-[color:var(--app-accent-foreground)] shadow-sm transition hover:brightness-95"
                >
                  {timer.running ? (
                    <Pause className="size-4" />
                  ) : (
                    <Play className="size-4" />
                  )}
                  {timer.running
                    ? "Duraklat"
                    : timer.elapsedSeconds
                      ? "Devam et"
                      : "Başlat"}
                </button>
                <button
                  type="button"
                  onClick={resetTimer}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] px-4 text-sm font-semibold text-[color:var(--app-text)]"
                >
                  <RotateCcw className="size-4" />
                  Sıfırla
                </button>
              </div>

              <label className="mt-6 grid gap-1.5">
                <span className="text-sm font-semibold text-[color:var(--app-text)]">
                  Oturum notu
                </span>
                <textarea
                  value={sessionNotes}
                  onChange={(event) => setSessionNotes(event.target.value)}
                  rows={8}
                  placeholder="Bu sayaç süresince ne çalıştın?"
                  className="resize-none rounded-lg border border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] px-3 py-2 text-sm text-[color:var(--app-text)] outline-none placeholder:text-[color:var(--app-muted-text)] focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-accent-soft)]"
                />
              </label>

              <div className="mt-5 flex items-center justify-between gap-3">
                <p className="text-sm text-[color:var(--app-muted-text)]">
                  {notice ||
                    (!canSave && timer.elapsedSeconds > 0
                      ? "Kaydetmek için en az 1 dakika çalışmalısın."
                      : "")}
                </p>
                <button
                  type="button"
                  onClick={save}
                  disabled={!canSave}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-4 text-sm font-semibold text-[color:var(--app-accent-foreground)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Save className="size-4" />
                  Kaydet
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={saveManualLog} className="mt-6 grid gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-semibold text-[color:var(--app-text)]">
                  Tarih
                  <input
                    type="date"
                    value={manualDate}
                    onChange={(event) => setManualDate(event.target.value)}
                    max={localDateInput()}
                    className="h-10 rounded-lg border border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] px-3 text-sm font-medium text-[color:var(--app-text)] outline-none focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-accent-soft)]"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-semibold text-[color:var(--app-text)]">
                  Süre
                  <div className="flex h-10 items-center rounded-lg border border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] focus-within:border-[color:var(--app-accent)] focus-within:ring-2 focus-within:ring-[color:var(--app-accent-soft)]">
                    <input
                      value={manualTime}
                      onChange={(event) =>
                        setManualTime(formatManualDurationInput(event.target.value))
                      }
                      inputMode="numeric"
                      placeholder="00:00:00"
                      aria-label="Çalışma süresi"
                      className="min-w-0 flex-1 bg-transparent px-3 font-mono text-sm font-medium text-[color:var(--app-text)] outline-none placeholder:text-[color:var(--app-muted-text)]"
                    />
                    <span className="border-l border-[color:var(--app-border)] px-3 text-xs text-[color:var(--app-muted-text)]">
                      ss:dd:sn
                    </span>
                  </div>
                </label>
              </div>
              <textarea
                value={manualNotes}
                onChange={(event) => setManualNotes(event.target.value)}
                rows={7}
                placeholder="Varsa bu çalışmaya dair kısa not..."
                className="resize-none rounded-lg border border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] px-3 py-2 text-sm text-[color:var(--app-text)] outline-none placeholder:text-[color:var(--app-muted-text)] focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-accent-soft)]"
              />
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-[color:var(--app-muted-text)]">
                  {notice}
                </p>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex h-10 items-center rounded-lg bg-[color:var(--app-accent)] px-4 text-sm font-semibold text-[color:var(--app-accent-foreground)] transition hover:brightness-95 disabled:opacity-60"
                >
                  Kaydı ekle
                </button>
              </div>
            </form>
          )}
        </section>

        <section className="rounded-xl border border-[color:var(--app-border)] bg-[color:var(--app-card)] p-5 shadow-[var(--app-shadow)]">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[color:var(--app-muted-text)]">
            Geçmiş kayıtlar
          </p>
          <div className="mt-4 divide-y divide-[color:var(--app-border)]">
            {logs.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] p-5 text-sm leading-6 text-[color:var(--app-muted-text)]">
                Henüz çalışma kaydı yok. İlk oturumu kaydedince burada
                listelenecek.
              </p>
            ) : (
              logs.map((log) => (
                <article key={log.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[color:var(--app-text)]">
                        {formatMinutes(log.durationMinutes)}
                      </p>
                      <p className="mt-0.5 text-xs text-[color:var(--app-muted-text)]">
                        {new Date(log.studyDate).toLocaleDateString("tr-TR", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(log.id)}
                      disabled={isPending}
                      className="grid size-8 place-items-center rounded-lg text-[color:var(--app-muted-text)] hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Çalışma kaydını sil"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  {log.notes && (
                    <p className="mt-2 line-clamp-4 text-sm leading-6 text-[color:var(--app-muted-text)]">
                      {log.notes}
                    </p>
                  )}
                </article>
              ))
            )}
          </div>
        </section>
      </div>

      <aside className="min-w-0">
        <section className="rounded-xl border border-[color:var(--app-border)] bg-[color:var(--app-card)] p-5 shadow-[var(--app-shadow)]">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[color:var(--app-muted-text)]">
            Genel notlar
          </p>

          <label className="mt-4 grid gap-1.5">
            <span className="text-sm font-semibold text-[color:var(--app-text)]">
              Not defteri
            </span>
            <textarea
              value={generalNote}
              onChange={(event) => setGeneralNote(event.target.value)}
              rows={9}
              placeholder="Aklında kalan fikirleri, haftalık odağını veya kendine notlarını buraya yaz..."
              className="resize-none rounded-lg border border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] px-3 py-2 text-sm leading-6 text-[color:var(--app-text)] outline-none placeholder:text-[color:var(--app-muted-text)] focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-accent-soft)]"
            />
          </label>

          <div className="mt-5">
            <p className="text-sm font-semibold text-[color:var(--app-text)]">
              Maddeler
            </p>
            <div className="mt-3 flex gap-2">
              <input
                value={todoText}
                onChange={(event) => setTodoText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") addTodo();
                }}
                placeholder="Madde ekle..."
                className="h-10 min-w-0 flex-1 rounded-lg border border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] px-3 text-sm text-[color:var(--app-text)] outline-none placeholder:text-[color:var(--app-muted-text)] focus:border-[color:var(--app-accent)] focus:ring-2 focus:ring-[color:var(--app-accent-soft)]"
              />
              <button
                type="button"
                onClick={addTodo}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-3 text-sm font-semibold text-[color:var(--app-accent-foreground)]"
              >
                <Plus className="size-4" />
                Ekle
              </button>
            </div>
          </div>

          <div className="mt-4 max-h-[520px] overflow-y-auto rounded-lg border border-[color:var(--app-border)]">
            {todos.length === 0 ? (
              <p className="p-5 text-sm leading-6 text-[color:var(--app-muted-text)]">
                Gün içinde veya hafta boyunca aklında kalacak maddeleri buraya
                ekleyebilirsin.
              </p>
            ) : (
              <div className="divide-y divide-[color:var(--app-border)]">
                {todos.map((item) => (
                  <div key={item.id} className="flex items-start gap-3 p-3">
                    <button
                      type="button"
                      onClick={() => toggleTodo(item.id)}
                      className={cn(
                        "mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border",
                        item.completed
                          ? "border-[color:var(--app-accent)] bg-[color:var(--app-accent)] text-[color:var(--app-accent-foreground)]"
                          : "border-[color:var(--app-border)] text-transparent",
                      )}
                      aria-label={
                        item.completed
                          ? "Maddeyi yapılmadı olarak işaretle"
                          : "Maddeyi tamamlandı olarak işaretle"
                      }
                    >
                      <Check className="size-3.5" />
                    </button>
                    <p
                      className={cn(
                        "min-w-0 flex-1 text-sm leading-6 text-[color:var(--app-text)]",
                        item.completed &&
                          "text-[color:var(--app-muted-text)] line-through",
                      )}
                    >
                      {item.text}
                    </p>
                    <button
                      type="button"
                      onClick={() => removeTodo(item.id)}
                      className="grid size-7 shrink-0 place-items-center rounded-md text-[color:var(--app-muted-text)] hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Maddeyi sil"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}
