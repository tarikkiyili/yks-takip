"use client";

import { useSyncExternalStore } from "react";
import { newId, removeItem, restoreItem } from "@/lib/actions";
import { toDay, type DayKey } from "@/lib/dates";
import { THEME_KEY, themeSnapshot } from "@/lib/theme";
import { emptyData } from "./defaults";
import { normalize } from "./normalize";
import type { AppData, ListKey } from "./types";

export const DATA_KEY = "yks-takip:veri";
const BROKEN_KEY = "yks-takip:bozuk-veri";
const SAVE_DELAY = 250;

let data: AppData = emptyData();
let loaded = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const errorListeners = new Set<(message: string) => void>();

const emit = () => listeners.forEach((listener) => listener());

function read(): AppData {
  const raw = localStorage.getItem(DATA_KEY);
  if (!raw) return emptyData();
  try {
    return normalize(JSON.parse(raw));
  } catch {
    // Bozuk veri silinmez; kurtarılabilsin diye kenara alınır.
    localStorage.setItem(BROKEN_KEY, raw);
    return emptyData();
  }
}

function applyTheme() {
  const snapshot = themeSnapshot(data.settings);
  if (localStorage.getItem(THEME_KEY) === snapshot) return;
  localStorage.setItem(THEME_KEY, snapshot);
  (window as { __applyTheme?: () => void }).__applyTheme?.();
}

/** Bekleyen değişiklikleri hemen yazar. */
export function flush() {
  if (saveTimer === undefined) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch {
    errorListeners.forEach((listener) =>
      listener("Tarayıcının depolama alanı doldu. Ayarlar'dan yedek alıp eski kayıtları sil."),
    );
  }
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  data = read();
  applyTheme();
  window.addEventListener("storage", (event) => {
    if (event.key !== DATA_KEY) return;
    // Başka sekmedeki değişiklik kazanır; buradaki bekleyen yazma iptal edilir.
    clearTimeout(saveTimer);
    saveTimer = undefined;
    data = read();
    applyTheme();
    emit();
  });
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getData(): AppData {
  load();
  return data;
}

export function update(change: (current: AppData) => AppData) {
  load();
  const next = change(data);
  if (next === data) return;
  data = next;
  applyTheme();
  emit();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, SAVE_DELAY);
}

export function onStorageError(listener: (message: string) => void) {
  errorListeners.add(listener);
  return () => {
    errorListeners.delete(listener);
  };
}

const serverData = emptyData();
export const useData = () => useSyncExternalStore(subscribe, getData, () => serverData);

const noop = () => () => {};
/** Statik HTML'de false, tarayıcıda veri okunduktan sonra true. */
export const useReady = () => useSyncExternalStore(noop, () => true, () => false);

/* ---------- Bugün: gece yarısını geçince kendiliğinden yenilenir ---------- */

let today: DayKey = "";
const todayListeners = new Set<() => void>();
function refreshToday() {
  const now = toDay(new Date());
  if (now === today) return;
  today = now;
  todayListeners.forEach((listener) => listener());
}
function subscribeToday(listener: () => void) {
  todayListeners.add(listener);
  const timer = setInterval(refreshToday, 30_000);
  document.addEventListener("visibilitychange", refreshToday);
  return () => {
    todayListeners.delete(listener);
    clearInterval(timer);
    document.removeEventListener("visibilitychange", refreshToday);
  };
}
export function getToday(): DayKey {
  if (!today) today = toDay(new Date());
  return today;
}
export const useToday = () => useSyncExternalStore(subscribeToday, getToday, () => "2026-01-01");

/* ---------- Yardımcılar ---------- */

/** Kaydı siler ve geri alma işlevini döndürür. */
export function removeWithUndo(key: ListKey, id: string) {
  const list = getData()[key] as Array<{ id: string }>;
  const index = list.findIndex((item) => item.id === id);
  if (index < 0) return () => {};
  const item = list[index];
  update((current) => removeItem(current, key, id));
  return () => update((current) => restoreItem(current, key, item as never, index));
}

export { newId };
