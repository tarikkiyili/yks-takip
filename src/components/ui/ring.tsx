import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface RingValue {
  value: number;
  goal: number;
  color: string;
  label: string;
}

/** İç içe geçmiş ilerleme halkaları. */
export function Rings({
  rings, size = 132, stroke = 13, children, label, className,
}: {
  rings: RingValue[];
  size?: number;
  stroke?: number;
  children?: ReactNode;
  label: string;
  className?: string;
}) {
  const gap = 3;
  return (
    <div className={cn("relative aspect-square max-w-full shrink-0", className)} style={{ width: size }} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90" aria-hidden>
        {rings.map((ring, index) => {
          const radius = size / 2 - stroke / 2 - index * (stroke + gap);
          const length = 2 * Math.PI * radius;
          const ratio = ring.goal > 0 ? Math.min(1, ring.value / ring.goal) : 0;
          return (
            <g key={ring.label} fill="none" strokeWidth={stroke}>
              <circle cx={size / 2} cy={size / 2} r={radius} stroke={ring.color} opacity={0.18} />
              <circle
                cx={size / 2} cy={size / 2} r={radius} stroke={ring.color} strokeLinecap="round"
                strokeDasharray={length} strokeDashoffset={length * (1 - ratio)}
                opacity={ratio > 0 ? 1 : 0}
                style={{ transition: "stroke-dashoffset 900ms var(--ease-spring), opacity 200ms" }}
              />
            </g>
          );
        })}
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center text-center">{children}</div>}
    </div>
  );
}
