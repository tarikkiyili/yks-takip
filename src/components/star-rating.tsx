"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  label?: string;
}

export function StarRating({
  value,
  onChange,
  disabled,
  label = "Hakimiyet",
}: StarRatingProps) {
  const currentValue = value ?? 0;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            disabled={disabled}
            aria-label={`${star}/5 hakimiyet`}
            aria-pressed={star <= currentValue}
            onClick={() => onChange(currentValue === star ? null : star)}
            className="rounded-sm p-0.5 transition hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:pointer-events-none disabled:opacity-50"
          >
            <Star
              className={cn(
                "size-4 text-muted-foreground transition-colors",
                star <= currentValue && "fill-amber-400 text-amber-400"
              )}
            />
          </button>
        ))}
      </div>
      <span className="w-8 text-right text-xs text-slate-400">
        {value ? `${value}/5` : "-"}
      </span>
    </div>
  );
}
