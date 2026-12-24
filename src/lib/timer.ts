"use client";

import { useSyncExternalStore } from "react";
import type { Settings } from "@/lib/store/types";

export type TimerMode = "pomodoro" | "stopwatch";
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
}

export const IDLE: TimerState = {
  mode: "pomodoro", phase: "focus", startedAt: null, elapsed: 0, round: 0, pending: 0, subjectId: null,
};

type Durations = Pick<Settings, "focus" | "shortBreak" | "longBreak" | "rounds">;

export const phaseMs = (phase: Phase, settings: Durations) =>
  (phase === "focus" ? settings.focus : phase === "short" ? settings.shortBreak : settings.longBreak) * 60_000;

export const elapsedMs = (state: TimerState, now: number) =>
  state.elapsed + (state.startedAt === null ? 0 : Math.max(0, now - state.startedAt));

export const start = (state: TimerState, now: number): TimerState =>
  state.startedAt === null ? { ...state, startedAt: now } : state;

export const pause = (state: TimerState, now: number): TimerState => ({
  ...state, elapsed: elapsedMs(state, now), startedAt: null,
});

/** Günlüğe yazılabilecek toplam odak süresi, ms. */
export const focusMs = (state: TimerState, now: number) =>
  state.pending + (state.phase === "focus" ? elapsedMs(state, now) : 0);

/** Aşamayı bitirip sıradakine geçer; yeni aşama başlatılmayı bekler. */
export function nextPhase(state: TimerState, settings: Durations, now: number): TimerState {
  if (state.phase !== "focus") return { ...state, phase: "focus", startedAt: null, elapsed: 0 };
  const round = state.round + 1;
  return {
    ...state,
    pending: state.pending + Math.min(elapsedMs(state, now), phaseMs("focus", settings)),
    round,
    phase: round % settings.rounds === 0 ? "long" : "short",
    startedAt: null,
    elapsed: 0,
  };
}

export const isPhaseOver = (state: TimerState, settings: Durations, now: number) =>
  state.mode === "pomodoro" && state.startedAt !== null &&
  elapsedMs(state, now) >= phaseMs(state.phase, settings);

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
      mode: value.mode === "stopwatch" ? "stopwatch" : "pomodoro",
      phase: value.phase === "short" || value.phase === "long" ? value.phase : "focus",
      startedAt: typeof value.startedAt === "number" ? value.startedAt : null,
      elapsed: ms(value.elapsed),
      round: ms(value.round),
      pending: ms(value.pending),
      subjectId: typeof value.subjectId === "string" ? value.subjectId : null,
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
  localStorage.setItem(KEY, JSON.stringify(current));
  listeners.forEach((listener) => listener());
}

export const useTimer = () =>
  useSyncExternalStore(
    (listener) => {
      ensure();
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getTimer,
    () => IDLE,
  );

/* ---------- Saniyelik saat ---------- */

let now = 0;
export const useNow = (active: boolean) =>
  useSyncExternalStore(
    (listener) => {
      now = Date.now();
      if (!active) return () => {};
      const timer = setInterval(() => {
        now = Date.now();
        listener();
      }, 250);
      return () => clearInterval(timer);
    },
    () => (now ||= Date.now()),
    () => 0,
  );
