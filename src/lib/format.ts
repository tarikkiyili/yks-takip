const net = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
const int = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const score = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatNet = (value: number) => net.format(value);
export const formatInt = (value: number) => int.format(value);
export const formatScore = (value: number) => score.format(value);
export const signed = (value: number, format = formatNet) =>
  value > 0 ? `+${format(value)}` : value < 0 ? `−${format(Math.abs(value))}` : format(0);

/** Tahmini sırayı, yalancı kesinlik vermeyecek şekilde yuvarlar. */
export function formatRank(rank: number) {
  if (rank < 1_000) return int.format(rank);
  const step = rank < 10_000 ? 50 : rank < 100_000 ? 100 : 1_000;
  return int.format(Math.round(rank / step) * step);
}

export function formatMinutes(minutes: number) {
  const total = Math.round(minutes);
  if (total < 60) return `${total} dk`;
  const rest = total % 60;
  return rest ? `${Math.floor(total / 60)} sa ${rest} dk` : `${Math.floor(total / 60)} sa`;
}

export function formatClock(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const base = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return hours ? `${hours}:${base}` : base;
}

export const percent = (part: number, total: number) =>
  total > 0 ? Math.round((part / total) * 100) : 0;
