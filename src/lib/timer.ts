"use client";

import { useSyncExternalStore } from "react";
import { toDay, type DayKey } from "@/lib/dates";
import type { Settings } from "@/lib/store/types";
import type { ExamType } from "@/lib/yks/curriculum";
import { EXAM_MINUTES } from "@/lib/yks/sections";

/** exam: gerçek sınav süresinden geri sayan deneme */
export type TimerMode = "pomodoro" | "stopwatch" | "exam";
export type Phase = "focus" | "short" | "long";

export interface TimerState {
  mode: TimerMode;
  phase: Phase;
  /** Çalışıyorsa başladığı an (ms), duruyorsa null */
  startedAt: number | null;
  /** Son başlatmadan önce biriken ms */
  elapsed: number;
  /** Tamamlanan odak sayısı */
  round: number;
  /** Henüz günlüğe yazılmamış odak süresi, ms */
  pending: number;
  subjectId: string | null;
  /** Deneme modunda hangi sınav; verilmezse TYT */
  exam?: ExamType;
  /** Bu çalışmanın ilk başlatıldığı an (ms); gece yarısını geçen kaydın günü için */
  since?: number | null;
}

export const IDLE: TimerState = {
  mode: "pomodoro", phase: "focus", startedAt: null, elapsed: 0, round: 0, pending: 0, subjectId: null, since: null,
};

type Durations = Pick<Settings, "focus" | "shortBreak" | "longBreak" | "rounds">;

export const phaseMs = (phase: Phase, settings: Durations) =>
  (phase === "focus" ? settings.focus : phase === "short" ? settings.shortBreak : settings.longBreak) * 60_000;

/** Geri sayılan toplam süre; kronometrede null. */
export const totalMs = (state: TimerState, settings: Durations) =>
  state.mode === "pomodoro" ? phaseMs(state.phase, settings)
    : state.mode === "exam" ? EXAM_MINUTES[state.exam ?? "TYT"] * 60_000 : null;

/** Sayaçta görünen süre: geri sayımda kalan, kronometrede geçen. */
export function shownMs(state: TimerState, settings: Durations, now: number) {
  const total = totalMs(state, settings);
  return total === null ? elapsedMs(state, now) : Math.max(0, total - elapsedMs(state, now));
}

/** Biten aşamanın duyurusu. */
export const endText = (state: TimerState) =>
  state.mode === "exam" ? `${state.exam ?? "TYT"} süresi doldu. Sonucunu girebilirsin.`
    : state.phase === "focus" ? "Odak bitti. Mola zamanı." : "Mola bitti. Yeniden başlayabilirsin.";

export const elapsedMs = (state: TimerState, now: number) =>
  state.elapsed + (state.startedAt === null ? 0 : Math.max(0, now - state.startedAt));

export const start = (state: TimerState, now: number): TimerState =>
  state.startedAt === null ? { ...state, startedAt: now, since: state.since ?? now } : state;

export const pause = (state: TimerState, now: number): TimerState => ({
  ...state, elapsed: elapsedMs(state, now), startedAt: null,
});

/** Günlüğe yazılabilecek toplam odak süresi, ms. */
export const focusMs = (state: TimerState, now: number) =>
  state.pending + (state.phase === "focus" ? elapsedMs(state, now) : 0);

/** Çalışmanın çoğunun geçtiği gün: 23.30'da başlayıp 00.15'te biten, başladığı güne yazılır. */
export const studyDay = (state: TimerState, now: number): DayKey =>
  toDay(new Date(Math.min(now, (state.since ?? now) + focusMs(state, now) / 2)));

/** Aşamayı bitirip sıradakine geçer; yeni aşama başlatılmayı bekler. */
export function nextPhase(state: TimerState, settings: Durations, now: number): TimerState {
  // Denemenin sırası yoktur; süre dolunca durur ve kaydedilmeyi bekler.
  if (state.mode === "exam") {
    return { ...state, startedAt: null, elapsed: Math.min(elapsedMs(state, now), totalMs(state, settings)!) };
  }
  if (state.phase !== "focus") return { ...state, phase: "focus", startedAt: null, elapsed: 0 };
  // Yarısı bile çalışılmadan geçilen odak, tamamlanmış sayılmaz.
  const counted = elapsedMs(state, now) >= phaseMs("focus", settings) / 2;
  const round = state.round + (counted ? 1 : 0);
  return {
    ...state,
    pending: state.pending + Math.min(elapsedMs(state, now), phaseMs("focus", settings)),
    round,
    phase: counted && round % settings.rounds === 0 ? "long" : "short",
    startedAt: null,
    elapsed: 0,
  };
}

export function isPhaseOver(state: TimerState, settings: Durations, now: number) {
  const total = totalMs(state, settings);
  return total !== null && state.startedAt !== null && elapsedMs(state, now) >= total;
}

/** Çalışma kaydedilince sıfırlanan sayaç; tür ve ders seçimi kalır. */
export const cleared = (state: TimerState): TimerState =>
  ({ ...IDLE, mode: state.mode, exam: state.exam, subjectId: state.subjectId });

/* ---------- Kalıcı sayaç durumu ---------- */

const KEY = "yks-takip:sayac";
let current: TimerState = IDLE;
let ready = false;
const listeners = new Set<() => void>();

function parse(raw: string | null): TimerState {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<TimerState> | null;
    if (!value || typeof value !== "object") return IDLE;
    const ms = (input: unknown) => (typeof input === "number" && input >= 0 ? input : 0);
    return {
      mode: value.mode === "stopwatch" || value.mode === "exam" ? value.mode : "pomodoro",
      exam: value.exam === "AYT" || value.exam === "YDT" ? value.exam : "TYT",
      phase: value.phase === "short" || value.phase === "long" ? value.phase : "focus",
      startedAt: typeof value.startedAt === "number" ? value.startedAt : null,
      elapsed: ms(value.elapsed),
      round: ms(value.round),
      pending: ms(value.pending),
      subjectId: typeof value.subjectId === "string" ? value.subjectId : null,
      since: typeof value.since === "number" ? value.since : null,
    };
  } catch {
    return IDLE;
  }
}

function ensure() {
  if (ready || typeof window === "undefined") return;
  ready = true;
  current = parse(localStorage.getItem(KEY));
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    current = parse(event.newValue);
    listeners.forEach((listener) => listener());
  });
}

export function getTimer() {
  ensure();
  return current;
}

export function setTimer(change: (state: TimerState) => TimerState) {
  ensure();
  current = change(current);
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Depo doluysa sayaç yine de bu sekmede sürer.
  }
  listeners.forEach((listener) => listener());
}

// Abonelik işlevleri modül düzeyinde durur: çizimde yeniden yaratılırsa React her
// çizimde yeniden abone olur ve saat ilerledikçe sonsuz döngüye girer.
function subscribeTimer(listener: () => void) {
  ensure();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const idleTimer = () => IDLE;
export const useTimer = () => useSyncExternalStore(subscribeTimer, getTimer, idleTimer);

/* ---------- Saniyelik saat ---------- */

let now = 0;
let ticker: ReturnType<typeof setInterval> | undefined;
const clockListeners = new Set<() => void>();
function tick() {
  now = Date.now();
  clockListeners.forEach((listener) => listener());
}
/** Bütün çalışan saatler tek zamanlayıcıyı paylaşır, aynı anı gösterir. */
function subscribeClock(listener: () => void) {
  if (!clockListeners.size) {
    now = Date.now();
    ticker = setInterval(tick, 250);
  }
  clockListeners.add(listener);
  return () => {
    clockListeners.delete(listener);
    if (!clockListeners.size) clearInterval(ticker);
  };
}
const subscribeNothing = () => () => {};
const readClock = () => (now ||= Date.now());
const zero = () => 0;
export const useNow = (active: boolean) =>
  useSyncExternalStore(active ? subscribeClock : subscribeNothing, readClock, zero);
