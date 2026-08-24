import type { CSSProperties } from "react";
import type { ThemeMode } from "@prisma/client";

function clamp(value: number) {
  return Math.min(255, Math.max(0, Math.round(value)));
}

function hexToRgb(hex: string) {
  const safe = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#7c3aed";
  return {
    r: Number.parseInt(safe.slice(1, 3), 16),
    g: Number.parseInt(safe.slice(3, 5), 16),
    b: Number.parseInt(safe.slice(5, 7), 16),
  };
}

function rgbToHex({ r, g, b }: { r: number; g: number; b: number }) {
  return `#${[r, g, b]
    .map((value) => clamp(value).toString(16).padStart(2, "0"))
    .join("")}`;
}

function mix(hex: string, target: string, amount: number) {
  const a = hexToRgb(hex);
  const b = hexToRgb(target);
  return rgbToHex({
    r: a.r + (b.r - a.r) * amount,
    g: a.g + (b.g - a.g) * amount,
    b: a.b + (b.b - a.b) * amount,
  });
}

function luminance(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  const values = [r, g, b].map((value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
}

export function buildThemeStyle(
  colorHex: string | null | undefined,
  mode: ThemeMode | null | undefined,
): CSSProperties {
  const accent = /^#[0-9a-fA-F]{6}$/.test(colorHex ?? "")
    ? colorHex!.toLowerCase()
    : "#7c3aed";
  const dark = mode === "DARK";
  const accentForeground = luminance(accent) > 0.46 ? "#0f172a" : "#ffffff";
  const accentStrong = mix(accent, "#000000", 0.18);
  const accentSoft = mix(accent, dark ? "#111827" : "#ffffff", dark ? 0.72 : 0.86);
  const sidebar = dark ? mix(accent, "#020617", 0.72) : mix(accent, "#020617", 0.62);
  const sidebarSoft = mix(sidebar, "#ffffff", dark ? 0.08 : 0.04);

  return {
    "--app-accent": accent,
    "--app-accent-strong": accentStrong,
    "--app-accent-soft": accentSoft,
    "--app-accent-foreground": accentForeground,
    "--app-shell": dark
      ? `linear-gradient(180deg, ${mix(accent, "#020617", 0.78)} 0%, #0f172a 34%, #111827 100%)`
      : `linear-gradient(180deg, ${accentSoft} 0%, #f8fafc 28%, #f7fafc 100%)`,
    "--app-topbar": dark ? "rgb(15 23 42 / 0.86)" : "rgb(255 255 255 / 0.78)",
    "--app-card": dark ? "#111827" : "#ffffff",
    "--app-card-muted": dark ? "#0f172a" : "#f8fafc",
    "--app-text": dark ? "#e5e7eb" : "#0f172a",
    "--app-muted-text": dark ? "#94a3b8" : "#64748b",
    "--app-border": dark ? "rgb(255 255 255 / 0.10)" : "#dbe3ee",
    "--app-shadow": dark
      ? "0 14px 50px rgba(0,0,0,0.22)"
      : "0 1px 2px rgba(15,23,42,0.04)",
    "--app-sidebar": sidebar,
    "--app-sidebar-soft": sidebarSoft,
    "--app-sidebar-foreground": "#ffffff",
  } as CSSProperties;
}
