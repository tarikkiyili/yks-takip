"use client";

import { Moon, Sun, SunMoon } from "lucide-react";
import { useId, useSyncExternalStore } from "react";
import { update, useData, useReady } from "@/lib/store";
import type { ThemeMode } from "@/lib/store/types";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "light", label: "Açık", icon: Sun },
  { value: "dark", label: "Koyu", icon: Moon },
  { value: "system", label: "Otomatik", icon: SunMoon },
] as const;

const setMode = (mode: ThemeMode) => update((data) => ({ ...data, settings: { ...data.settings, mode } }));

/** Ekranda o an koyu tema mı var? "Otomatik" seçiliyken cihaza göre değişir. */
const useDark = () =>
  useSyncExternalStore(
    (listener) => {
      const observer = new MutationObserver(listener);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      return () => observer.disconnect();
    },
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );

/** Açık, koyu, otomatik: üç seçenek de her zaman görünür. */
export function ThemeSwitch({ className }: { className?: string }) {
  const name = useId();
  const ready = useReady();
  const { settings } = useData();
  const index = OPTIONS.findIndex((option) => option.value === settings.mode);
  return (
    <div role="radiogroup" aria-label="Görünüm" className={cn("relative grid grid-cols-3 rounded-xl bg-fill p-0.5", className)}>
      {ready && (
        <span
          aria-hidden
          className="absolute inset-y-0.5 left-0.5 w-[calc((100%-0.25rem)/3)] rounded-[0.65rem] bg-raised dark:bg-fill-strong shadow-[0_1px_4px_rgb(0_0_0/0.14)] transition-transform duration-350 ease-spring"
          style={{ transform: `translateX(${index * 100}%)` }}
        />
      )}
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const selected = ready && value === settings.mode;
        return (
          <label
            key={value} title={value === "system" ? "Cihazının temasına uyar" : undefined}
            className={cn(
              "relative flex min-h-10 min-w-0 cursor-pointer select-none flex-col items-center justify-center gap-0.5 rounded-[0.65rem] text-[0.6875rem] leading-tight touch:min-h-11",
              "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent/60",
              selected ? "font-semibold text-ink" : "font-medium text-ink-2 hover:text-ink active:opacity-50",
            )}
          >
            <input type="radio" name={name} className="sr-only" checked={selected} onChange={() => setMode(value)} />
            <Icon className="size-4" strokeWidth={selected ? 2.4 : 2} aria-hidden />
            <span className="max-w-full truncate">{label}</span>
          </label>
        );
      })}
    </div>
  );
}

/** Tek dokunuşla açık ve koyu arasında geçiş. */
export function ThemeToggle({ labelled, className }: { labelled?: boolean; className?: string }) {
  const dark = useDark();
  const label = dark ? "Açık temaya geç" : "Koyu temaya geç";
  return (
    <button
      type="button" aria-label={labelled ? undefined : label} title={label} onClick={() => setMode(dark ? "light" : "dark")}
      className={cn("press grid place-items-center", labelled ? "content-center gap-0.5 rounded-xl" : "size-11 rounded-full bg-fill", className)}
    >
      {/* Simge CSS ile seçilir; sayfa ilk boyandığında da doğrudur. */}
      <Moon className="size-5 dark:hidden" aria-hidden />
      <Sun className="hidden size-5 dark:block" aria-hidden />
      {labelled && <span className="text-[0.6875rem] font-medium leading-tight">{dark ? "Açık tema" : "Koyu tema"}</span>}
    </button>
  );
}
