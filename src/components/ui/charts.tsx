"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

export interface Point {
  id: string;
  label: string;
  value: number;
  detail?: string;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Yuvarlak sayılardan oluşan eksen aralığı. */
export function niceScale(min: number, max: number, count = 4) {
  const span = Math.max(1, max - min);
  const rough = span / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((unit) => unit * power).find((unit) => unit >= rough)!;
  const low = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let value = low; value < max + step - 1e-9; value += step) ticks.push(Number(value.toFixed(6)));
  if (ticks.length < 2) ticks.push(low + step);
  return ticks;
}

/** Tek serili çizgi grafik; parmağı veya fareyi gezdirince değeri gösterir. */
export function LineChart({
  points, format, label, goal, height = 210,
}: {
  points: Point[];
  format: (value: number) => string;
  label: string;
  goal?: number | null;
  height?: number;
}) {
  const [ref, width] = useWidth();
  const [picked, setPicked] = useState<number | null>(null);
  const pad = { top: 14, right: 12, bottom: 26, left: 38 };
  const values = [...points.map((point) => point.value), ...(goal ? [goal] : [])];
  const ticks = niceScale(Math.min(...values), Math.max(...values));
  const [low, high] = [ticks[0], ticks.at(-1)!];
  const innerWidth = Math.max(0, width - pad.left - pad.right);
  const x = (index: number) =>
    pad.left + (points.length === 1 ? innerWidth / 2 : (index * innerWidth) / (points.length - 1));
  const y = (value: number) =>
    pad.top + (1 - (value - low) / (high - low)) * (height - pad.top - pad.bottom);
  const active = picked !== null && picked < points.length ? picked : null;
  const path = points.map((point, index) => `${index ? "L" : "M"}${x(index)},${y(point.value)}`).join("");

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const position = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const index = Math.round(((position - pad.left) / Math.max(1, innerWidth)) * (points.length - 1));
    setPicked(Math.min(points.length - 1, Math.max(0, index)));
  };

  return (
    <div ref={ref} className="relative" style={{ height }}>
      {width > 0 && (
        <svg
          width={width} height={height} role="img" className="touch-pan-y select-none"
          aria-label={`${label}: ${points.map((point) => `${point.label} ${format(point.value)}`).join(", ")}`}
          onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setPicked(null)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} stroke="var(--line)" strokeWidth={0.5} />
              <text x={pad.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="num fill-ink-2 text-[0.6875rem]">
                {format(tick)}
              </text>
            </g>
          ))}
          {goal ? (
            <line x1={pad.left} x2={width - pad.right} y1={y(goal)} y2={y(goal)} stroke="var(--good)" strokeWidth={1.5} strokeDasharray="5 4" />
          ) : null}
          {active !== null && (
            <line x1={x(active)} x2={x(active)} y1={pad.top} y2={height - pad.bottom} stroke="var(--ink-3)" strokeWidth={1} />
          )}
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          {points.map((point, index) =>
            points.length <= 16 || index === active ? (
              <circle
                key={point.id} cx={x(index)} cy={y(point.value)} r={index === active ? 6 : 4}
                fill="var(--accent)" stroke="var(--card)" strokeWidth={2}
              />
            ) : null,
          )}
          <text x={pad.left} y={height - 6} className="fill-ink-2 text-[0.6875rem]">{points[0].label}</text>
          {points.length > 1 && (
            <text x={width - pad.right} y={height - 6} textAnchor="end" className="fill-ink-2 text-[0.6875rem]">
              {points.at(-1)!.label}
            </text>
          )}
        </svg>
      )}
      {active !== null && (
        <div
          className="glass pointer-events-none absolute top-0 z-10 w-max max-w-44 rounded-xl px-3 py-1.5 shadow-(--shadow-float)"
          style={{ left: Math.min(Math.max(0, x(active) - 60), Math.max(0, width - 176)) }}
        >
          <p className="t-headline num">{format(points[active].value)}</p>
          <p className="t-cap truncate text-ink-2">{points[active].detail ?? points[active].label}</p>
        </div>
      )}
    </div>
  );
}

/** Günlük çubuk grafik; dokunulan günün değeri üstte yazar. */
export function BarChart({
  points, format, label, goal, height = 150, highlight,
}: {
  points: Point[];
  format: (value: number) => string;
  label: string;
  goal?: number;
  height?: number;
  highlight?: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const max = Math.max(1, goal ?? 0, ...points.map((point) => point.value));
  const shown = points.find((point) => point.id === picked);
  const total = points.reduce((sum, point) => sum + point.value, 0);
  return (
    <div>
      <p className="t-foot mb-2 text-ink-2" aria-live="polite">
        {shown
          ? <><strong className="num font-semibold text-ink">{format(shown.value)}</strong>, {shown.detail ?? shown.label}</>
          : <><strong className="num font-semibold text-ink">{format(total)}</strong> toplam</>}
      </p>
      <div className="relative" style={{ height }} role="group" aria-label={label}>
        {goal ? (
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-ink-3/70"
            style={{ bottom: `calc(1.5rem + (100% - 1.5rem) * ${goal / max})` }}
          >
            <span className="t-cap absolute -top-4 right-0 bg-card pl-1 text-ink-2">hedef</span>
          </div>
        ) : null}
        <div className="flex h-full gap-[2px]">
          {points.map((point) => (
            <button
              key={point.id} type="button" aria-label={`${point.detail ?? point.label}: ${format(point.value)}`}
              onPointerEnter={() => setPicked(point.id)} onPointerLeave={() => setPicked(null)}
              onFocus={() => setPicked(point.id)} onBlur={() => setPicked(null)}
              className="flex h-full min-w-0 flex-1 flex-col items-center"
            >
              <span className="flex w-full flex-1 items-end justify-center">
                <span
                  className={cn(
                    "w-full max-w-7 rounded-t-[4px] transition-opacity",
                    point.value ? "bg-accent" : "bg-fill-strong",
                    (picked ? picked !== point.id : highlight && highlight !== point.id) && "opacity-45",
                  )}
                  style={{ height: point.value ? `max(4px, ${(point.value / max) * 100}%)` : 2 }}
                />
              </span>
              <span className="t-cap flex h-6 items-end overflow-visible whitespace-nowrap text-ink-2">{point.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
