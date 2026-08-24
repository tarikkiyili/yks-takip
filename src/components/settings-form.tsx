"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { CSSProperties } from "react";
import type { ExamTrack, ThemeMode } from "@prisma/client";
import { useRouter } from "next/navigation";
import { Check, Moon, Palette, Save, Sun } from "lucide-react";
import {
  saveExamTrackSettings,
  saveThemeSettings,
} from "@/lib/actions/settings";
import { buildThemeStyle } from "@/lib/theme";

const trackOptions: Array<{
  value: ExamTrack;
  label: string;
  description: string;
}> = [
  {
    value: "SAYISAL",
    label: "Sayısal",
    description: "TYT + AYT matematik, fizik, kimya, biyoloji.",
  },
  {
    value: "ESIT_AGIRLIK",
    label: "Eşit ağırlık",
    description: "TYT + AYT matematik, edebiyat, tarih-1, coğrafya-1.",
  },
  {
    value: "SOZEL",
    label: "Sözel",
    description: "TYT + AYT edebiyat, tarih, coğrafya ve felsefe grubu.",
  },
];

const suggestedColors = [
  "#2563eb",
  "#7c3aed",
  "#059669",
  "#dc2626",
  "#0891b2",
  "#4f46e5",
  "#be123c",
  "#475569",
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function applyThemeToShell(
  element: HTMLElement | null,
  colorHex: string,
  mode: ThemeMode,
) {
  const shell = element?.closest(".app-light, .app-dark") as HTMLElement | null;
  if (!shell) return;

  shell.classList.toggle("app-dark", mode === "DARK");
  shell.classList.toggle("app-light", mode !== "DARK");

  const themeStyle = buildThemeStyle(colorHex, mode) as Record<
    string,
    CSSProperties[keyof CSSProperties]
  >;

  for (const [key, value] of Object.entries(themeStyle)) {
    shell.style.setProperty(key, String(value));
  }
}

export function SettingsForm({
  initialExamTrack,
  initialThemeColorHex,
  initialThemeMode,
}: {
  initialExamTrack: ExamTrack;
  initialThemeColorHex: string;
  initialThemeMode: ThemeMode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const firstThemeRender = useRef(true);
  const [examTrack, setExamTrack] = useState(initialExamTrack);
  const [themeColorHex, setThemeColorHex] = useState(initialThemeColorHex);
  const [themeMode, setThemeMode] = useState(initialThemeMode);
  const [themeNotice, setThemeNotice] = useState("");
  const [trackNotice, setTrackNotice] = useState("");
  const [isThemePending, startThemeTransition] = useTransition();
  const [isTrackPending, startTrackTransition] = useTransition();
  const router = useRouter();

  useEffect(() => {
    applyThemeToShell(rootRef.current, themeColorHex, themeMode);

    if (firstThemeRender.current) {
      firstThemeRender.current = false;
      return;
    }

    setThemeNotice("Tema kaydediliyor...");
    const timeout = window.setTimeout(() => {
      startThemeTransition(async () => {
        const result = await saveThemeSettings({ themeColorHex, themeMode });
        if (result.ok) setThemeNotice("Tema kaydedildi.");
      });
    }, 450);

    return () => window.clearTimeout(timeout);
  }, [themeColorHex, themeMode]);

  function saveExamTrack() {
    setTrackNotice("");
    startTrackTransition(async () => {
      const result = await saveExamTrackSettings({ examTrack });
      if (result.ok) {
        setTrackNotice("Sınav alanı kaydedildi.");
        router.refresh();
      }
    });
  }

  return (
    <div
      ref={rootRef}
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-10"
    >
      <header>
        <p className="text-xs font-medium text-[color:var(--app-muted-text)]">
          Akademik Takip / Ayarlar
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[color:var(--app-text)]">
          Uygulama ayarları
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-[color:var(--app-muted-text)]">
          Tema seçimi anında uygulanır ve otomatik kaydedilir. Sınav alanı
          değişikliği ise ders ve program yapısını etkilediği için ayrı
          kaydedilir.
        </p>
      </header>

      <section className="rounded-xl border border-[color:var(--app-border)] bg-[color:var(--app-card)] p-5 shadow-[var(--app-shadow)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Palette className="size-4 text-[color:var(--app-accent-strong)]" />
            <h2 className="text-base font-semibold text-[color:var(--app-text)]">
              Görünüm
            </h2>
          </div>
          <p className="text-xs font-medium text-[color:var(--app-muted-text)]">
            {isThemePending ? "Tema kaydediliyor..." : themeNotice}
          </p>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_0.82fr]">
          <div>
            <p className="text-sm font-semibold text-[color:var(--app-text)]">
              Tema rengi
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="inline-flex h-11 items-center gap-3 rounded-lg border border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] px-3">
                <input
                  type="color"
                  value={themeColorHex}
                  onChange={(event) => setThemeColorHex(event.target.value)}
                  className="size-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  aria-label="Tema rengini seç"
                />
                <span className="font-mono text-sm text-[color:var(--app-text)]">
                  {themeColorHex}
                </span>
              </label>

              <div className="flex flex-wrap gap-2">
                {suggestedColors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setThemeColorHex(color)}
                    className={cn(
                      "grid size-9 place-items-center rounded-lg border transition",
                      themeColorHex.toLowerCase() === color
                        ? "border-[color:var(--app-text)]"
                        : "border-transparent",
                    )}
                    style={{ backgroundColor: color }}
                    aria-label={`${color} rengini seç`}
                  >
                    {themeColorHex.toLowerCase() === color && (
                      <Check className="size-4 text-white drop-shadow" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-[color:var(--app-text)]">
              Tema modu
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { value: "LIGHT" as ThemeMode, label: "Aydınlık", icon: Sun },
                { value: "DARK" as ThemeMode, label: "Karanlık", icon: Moon },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setThemeMode(option.value)}
                  className={cn(
                    "inline-flex h-11 items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition",
                    themeMode === option.value
                      ? "border-[color:var(--app-accent)] bg-[color:var(--app-accent)] text-[color:var(--app-accent-foreground)]"
                      : "border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] text-[color:var(--app-text)]",
                  )}
                >
                  <option.icon className="size-4" />
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-[color:var(--app-border)] bg-[color:var(--app-card)] p-5 shadow-[var(--app-shadow)]">
        <h2 className="text-base font-semibold text-[color:var(--app-text)]">
          Sınav alanı
        </h2>
        <p className="mt-1 text-sm leading-6 text-[color:var(--app-muted-text)]">
          Bu seçim ders listesi, program önerileri, ana sayfa ve analiz
          hesaplarını filtreler.
        </p>
        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          {trackOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setExamTrack(option.value)}
              className={cn(
                "rounded-xl border p-4 text-left transition",
                examTrack === option.value
                  ? "border-[color:var(--app-accent)] bg-[color:var(--app-accent-soft)] ring-1 ring-[color:var(--app-accent)]"
                  : "border-[color:var(--app-border)] bg-[color:var(--app-card-muted)] hover:brightness-[0.98]",
              )}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-[color:var(--app-text)]">
                  {option.label}
                </span>
                {examTrack === option.value && (
                  <Check className="size-4 text-[color:var(--app-accent-strong)]" />
                )}
              </span>
              <span className="mt-1.5 block text-xs leading-5 text-[color:var(--app-muted-text)]">
                {option.description}
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[color:var(--app-muted-text)]">{trackNotice}</p>
        <button
          type="button"
          onClick={saveExamTrack}
          disabled={isTrackPending || examTrack === initialExamTrack}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[color:var(--app-accent)] px-4 text-sm font-semibold text-[color:var(--app-accent-foreground)] transition hover:brightness-95 disabled:opacity-60"
        >
          <Save className="size-4" />
          {isTrackPending ? "Kaydediliyor..." : "Sınav alanını kaydet"}
        </button>
      </div>
    </div>
  );
}
