/** Uygulamadaki bütün günler yerel "YYYY-MM-DD" metnidir. */
export type DayKey = string;

const pad = (value: number) => String(value).padStart(2, "0");

export function toDay(date: Date): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Yaz saati geçişlerinden etkilenmemek için öğlen saatine sabitlenir. */
export function fromDay(day: DayKey): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date, 12);
}

export function isDay(value: unknown): value is DayKey {
  return (
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && toDay(fromDay(value)) === value
  );
}

export function addDays(day: DayKey, amount: number): DayKey {
  const date = fromDay(day);
  date.setDate(date.getDate() + amount);
  return toDay(date);
}

export function diffDays(from: DayKey, to: DayKey): number {
  return Math.round((fromDay(to).getTime() - fromDay(from).getTime()) / 86_400_000);
}

/** Pazartesi = 0 */
export const weekdayOf = (day: DayKey) => (fromDay(day).getDay() + 6) % 7;
export const weekStart = (day: DayKey) => addDays(day, -weekdayOf(day));
export const monthOf = (day: DayKey) => day.slice(0, 7);

export function daysBetween(from: DayKey, to: DayKey): DayKey[] {
  return Array.from({ length: Math.max(0, diffDays(from, to) + 1) }, (_, i) => addDays(from, i));
}

export function addMonths(month: string, amount: number) {
  const [year, value] = month.split("-").map(Number);
  const date = new Date(year, value - 1 + amount, 1, 12);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** Ay ızgarası: pazartesiden başlayan tam haftalar. */
export function monthGrid(month: string): DayKey[][] {
  const first = `${month}-01`;
  const last = addDays(`${addMonths(month, 1)}-01`, -1);
  const days = daysBetween(weekStart(first), addDays(weekStart(last), 6));
  return Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
}

const formatters = new Map<string, Intl.DateTimeFormat>();
export function formatDay(day: DayKey, options: Intl.DateTimeFormatOptions) {
  const key = JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) formatters.set(key, (formatter = new Intl.DateTimeFormat("tr-TR", options)));
  return formatter.format(fromDay(day));
}

export const shortDay = (day: DayKey) => formatDay(day, { day: "numeric", month: "short" });
export const longDay = (day: DayKey) =>
  formatDay(day, { weekday: "long", day: "numeric", month: "long" });
export const fullDay = (day: DayKey) =>
  formatDay(day, { day: "numeric", month: "long", year: "numeric" });
export const WEEKDAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

export function relativeDay(day: DayKey, today: DayKey) {
  const diff = diffDays(today, day);
  if (diff === 0) return "Bugün";
  if (diff === 1) return "Yarın";
  if (diff === -1) return "Dün";
  return Math.abs(diff) < 7 && diff > 0 ? formatDay(day, { weekday: "long" }) : shortDay(day);
}
