import type { Settings, TextSize } from "@/lib/store/types";

type Rgb = [number, number, number];

const HEX = /^#[0-9a-f]{6}$/i;
const toRgb = (hex: string): Rgb =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)) as Rgb;
const toHex = (rgb: Rgb) =>
  `#${rgb.map((value) => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, "0")).join("")}`;

export function mix(a: string, b: string, amount: number) {
  const [first, second] = [toRgb(a), toRgb(b)];
  return toHex(first.map((value, i) => value + (second[i] - value) * amount) as Rgb);
}

function luminance(hex: string) {
  const [r, g, b] = toRgb(hex).map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

export function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Rengi, zemin üstünde yeterli karşıtlığa ulaşana kadar koyulaştırır veya açar. */
function readable(hex: string, background: string, ratio: number) {
  const target = luminance(background) > 0.4 ? "#000000" : "#ffffff";
  let color = hex;
  for (let step = 1; step <= 20 && contrast(color, background) < ratio; step += 1) {
    color = mix(hex, target, step / 20);
  }
  return color;
}

export const ACCENTS = [
  { value: "#0b63d8", label: "Mavi" },
  { value: "#4f46c8", label: "Çivit" },
  { value: "#8b3fc7", label: "Mor" },
  { value: "#d12f6a", label: "Pembe" },
  { value: "#c8452a", label: "Kiremit" },
  { value: "#b36a00", label: "Kehribar" },
  { value: "#1d8348", label: "Yeşil" },
  { value: "#0f7c86", label: "Turkuaz" },
];

/** Vurgu rengi seçimi ne olursa olsun okunur kalan renk takımı. */
export function accentTokens(accent: string, dark: boolean) {
  const base = HEX.test(accent) ? accent.toLowerCase() : ACCENTS[0].value;
  const card = dark ? "#1c1c1e" : "#ffffff";
  let fill = readable(base, card, 3);
  // Ne beyaz ne siyah yazının rahat okunduğu dar aralık: rengi biraz koyulaştır.
  if (Math.max(contrast(fill, "#ffffff"), contrast(fill, "#111113")) < 4.5) fill = readable(fill, "#ffffff", 4.5);
  const soft = mix(fill, card, dark ? 0.78 : 0.88);
  return {
    "--accent": fill,
    "--accent-ink": readable(readable(fill, soft, 4.6), card, 4.6),
    "--accent-soft": soft,
    "--on-accent": contrast(fill, "#ffffff") >= 4.5
      ? "#ffffff"
      : contrast(fill, "#111113") > contrast(fill, "#ffffff") ? "#111113" : "#ffffff",
  };
}

export const TEXT_SCALE: Record<TextSize, string> = {
  small: "93.75%", normal: "100%", large: "112.5%",
};

export const THEME_KEY = "yks-takip:tema";
const css = (tokens: Record<string, string>) =>
  Object.entries(tokens).map(([key, value]) => `${key}:${value}`).join(";");

/** Sayfa boyanmadan önce okunan, önceden hesaplanmış tema özeti. */
export function themeSnapshot(settings: Settings) {
  return JSON.stringify({
    m: settings.mode,
    s: TEXT_SCALE[settings.textSize],
    l: css(accentTokens(settings.accent, false)),
    d: css(accentTokens(settings.accent, true)),
  });
}

/** <head> içinde eşzamanlı çalışır; açılışta renk sıçramasını önler. */
export const THEME_SCRIPT = `(function(){var r=document.documentElement,q=matchMedia("(prefers-color-scheme: dark)");function a(){var t={};try{t=JSON.parse(localStorage.getItem("${THEME_KEY}"))||{}}catch(e){}var d=t.m==="dark"||(t.m!=="light"&&q.matches);r.classList.toggle("dark",d);r.style.cssText=((d?t.d:t.l)||"")+";font-size:"+(t.s||"100%")+";color-scheme:"+(d?"dark":"light");var m=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<m.length;i++)m[i].content=d?"#000000":"#f2f2f7"}window.__applyTheme=a;a();q.addEventListener("change",a)})()`;
