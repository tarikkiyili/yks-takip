"use client";

import { ChevronDown, Minus, Plus, Search, X } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "@/components/ui/toast";
import { fullDay, isDay } from "@/lib/dates";
import { formatNet } from "@/lib/format";
import { nearestNet } from "@/lib/yks/sections";
import { cn } from "@/lib/utils";

const control =
  "w-full rounded-control bg-fill px-3.5 text-ink placeholder:text-ink-3 outline-none " +
  "focus-visible:outline-3 focus-visible:outline-accent/60 focus-visible:outline-offset-0 " +
  "aria-invalid:outline-2 aria-invalid:outline-bad";

export function Field({
  label, hint, error, children, className,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="t-foot mb-1.5 block px-0.5 font-medium text-ink-2">{label}</label>
      {children({
        id,
        ...(note ? { "aria-describedby": `${id}-note` } : {}),
        ...(error ? { "aria-invalid": true as const } : {}),
      })}
      {note && (
        <p id={`${id}-note`} className={cn("t-foot mt-1.5 px-0.5", error ? "text-bad" : "text-ink-2")}>
          {note}
        </p>
      )}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(control, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-24 resize-y py-2.5 leading-normal", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select className={cn(control, "h-11 appearance-none truncate pr-9", className)} {...props}>{children}</select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
    </span>
  );
}

export function SearchInput({
  value, onChange, placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
      <input
        type="search" value={value} placeholder={placeholder} aria-label={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={cn(control, "h-11 pl-9.5 pr-10 [&::-webkit-search-cancel-button]:hidden")}
      />
      {value && (
        <button
          type="button" aria-label="Aramayı temizle" onClick={() => onChange("")}
          className="absolute right-0.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center text-ink-3"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

const show = (value: number | null) => (value === null ? "" : String(value).replace(".", ","));

/** Türkçe virgülü anlayan, yazarken karışmayan sayı alanı. */
export function NumberInput({
  value, onChange, min = 0, max, decimals = 0, fix, onFixed, className, ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "min" | "max"> & {
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max: number;
  decimals?: number;
  /** Yazılanı geçerli en yakın değere çevirir. */
  fix?: (value: number) => number;
  /** Yazılan değer çevrildiyse veya en azına yükseltildiyse alandan çıkarken haber verir. */
  onFixed?: (typed: number, fixed: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="text" inputMode={decimals ? "decimal" : "numeric"} autoComplete="off"
      value={draft ?? show(value)}
      onFocus={(event) => event.target.select()}
      onChange={(event) => {
        const text = event.target.value.replace(".", ",");
        if (!(decimals ? /^\d*,?\d*$/ : /^\d*$/).test(text)) return;
        const parsed = Number(text.replace(",", "."));
        if (parsed > max) {
          setDraft(show(max));
          onChange(max);
          return;
        }
        setDraft(text);
        const next = Number(parsed.toFixed(decimals));
        onChange(text === "" || text === "," ? null : fix ? fix(next) : next);
      }}
      onBlur={() => {
        const typed = draft && draft !== "," ? Number(draft.replace(",", ".")) : null;
        setDraft(null);
        // Dokunulmamış alan değişmez; eksi net, üstünden geçince sıfırlanmasın.
        if (typed === null || value === null) return;
        if (value < min) {
          onChange(min);
          onFixed?.(typed, min);
        } else if (fix && typed !== value) onFixed?.(typed, value);
      }}
      className={cn(control, "num h-11", className)}
      {...props}
    />
  );
}

/** Net alanı: o kadar soruda çıkamayacak bir net yazılırsa en yakınına çevirir. */
export function NetInput({
  questions, ...props
}: Omit<ComponentProps<typeof NumberInput>, "max" | "decimals" | "fix" | "onFixed"> & { questions: number }) {
  return (
    <NumberInput
      max={questions} decimals={2} fix={(value) => nearestNet(value, questions)}
      onFixed={(typed, fixed) => toast(`${questions} soruda ${formatNet(typed)} net çıkmaz, ${formatNet(fixed)} yazıldı`)}
      {...props}
    />
  );
}

/** Diploma notu, 50 ile 100 arası; boş bırakılabilir. */
export function DiplomaInput({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  return (
    <NumberInput
      aria-label="Diploma notu" className="w-24 text-center" min={50} max={100} decimals={2} placeholder="Yok"
      value={value} onChange={(next) => onChange(next || null)}
      onFixed={() => toast("Diploma notu en az 50 olur, 50 yazıldı")}
    />
  );
}

/**
 * Gün alanı. Tarih elle yazılırken geçen yarım veya sınır dışı değerler dışarı
 * verilmez. Form içinde tarayıcının kendi uyarısı kaydı durdurur; form dışında
 * alandan çıkınca son geçerli güne dönülür.
 */
export function DayInput({
  value, onChange, min = "2020-01-01", max = "2035-12-31", ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "min" | "max" | "type"> & {
  value: string;
  onChange: (day: string) => void;
  min?: string;
  max?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      type="date" required min={min} max={max} value={draft ?? value} aria-invalid={draft !== null || undefined}
      onChange={(event) => {
        const next = event.target.value;
        if (!isDay(next) || next < min || next > max) return setDraft(next);
        setDraft(null);
        onChange(next);
      }}
      onBlur={(event) => {
        if (draft === null || event.target.form) return;
        if (isDay(draft)) toast(draft < min ? `En erken ${fullDay(min)} seçilebilir` : `En geç ${fullDay(max)} seçilebilir`);
        setDraft(null);
      }}
      {...props}
    />
  );
}

export function Stepper({
  label, value, onChange, min, max, step = 1, format = String,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
}) {
  const move = (direction: 1 | -1) => {
    const target = direction === 1
      ? Math.floor(value / step) * step + step
      : Math.ceil(value / step) * step - step;
    onChange(Math.min(max, Math.max(min, target)));
  };
  const button = "press grid h-9 w-11 place-items-center disabled:opacity-35 touch:h-11";
  return (
    <div className="flex items-center gap-3" role="group" aria-label={label}>
      <output className="t-sub num min-w-16 text-right font-medium" aria-live="polite">{format(value)}</output>
      <div className="flex shrink-0 items-center rounded-full bg-fill">
        <button type="button" className={button} disabled={value <= min} onClick={() => move(-1)} aria-label={`${label}: azalt`}>
          <Minus className="size-4" />
        </button>
        <span className="h-4 w-px bg-line" />
        <button type="button" className={button} disabled={value >= max} onClick={() => move(1)} aria-label={`${label}: artır`}>
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  );
}

export function Switch({
  checked, onChange, label, disabled,
}: {
  disabled?: boolean;
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button" role="switch" disabled={disabled} aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn(
        "relative h-8 w-13 shrink-0 rounded-full p-0.5 transition-colors duration-200 disabled:opacity-50",
        // Dokunma alanı görünenden yüksektir.
        "before:absolute before:inset-x-0 before:-inset-y-1.5",
        checked ? "bg-accent" : "bg-fill-strong",
      )}
    >
      <span
        className="block size-7 rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.22)] transition-transform duration-300 ease-spring"
        style={{ transform: checked ? "translateX(1.25rem)" : "none" }}
      />
    </button>
  );
}

/** Ayar satırı: solda açıklama, sağda denetim. */
export function SettingRow({
  title, detail, children, stack,
}: {
  title: string;
  detail?: string;
  children: ReactNode;
  stack?: boolean;
}) {
  return (
    <div className={cn("flex gap-x-4 gap-y-2 px-4 py-3", stack ? "flex-col" : "min-h-14 flex-wrap items-center justify-between")}>
      <div className={cn("min-w-0", !stack && "flex-1 basis-28")}>
        <p className="t-sub font-medium">{title}</p>
        {detail && <p className="t-foot mt-0.5 text-ink-2">{detail}</p>}
      </div>
      {children}
    </div>
  );
}

/** Parçalı seçim. Seçili arka plan, seçenekler arasında kayar. */
export function Segmented<T extends string>({
  label, options, value, onChange, className,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const name = useId();
  const index = options.findIndex((option) => option.value === value);
  return (
    <div
      role="radiogroup" aria-label={label}
      className={cn("relative grid rounded-[0.7rem] bg-fill p-0.5", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {index >= 0 && (
        <span
          aria-hidden
          className="absolute inset-y-0.5 left-0.5 rounded-[0.6rem] bg-raised shadow-[0_1px_4px_rgb(0_0_0/0.14)] transition-transform duration-350 ease-spring"
          style={{
            width: `calc((100% - 0.25rem) / ${options.length})`,
            transform: `translateX(${index * 100}%)`,
          }}
        />
      )}
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "t-foot relative flex min-h-8 cursor-pointer select-none items-center justify-center rounded-[0.6rem] px-2 text-center touch:min-h-11",
            "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent/60",
            option.value === value ? "font-semibold text-ink" : "font-medium text-ink-2 active:opacity-50",
          )}
        >
          <input
            type="radio" name={name} className="sr-only" checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <span className="truncate">{option.label}</span>
        </label>
      ))}
    </div>
  );
}

export function Chip({
  selected, onClick, children, className,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button" aria-pressed={selected} onClick={onClick}
      className={cn(
        "press t-foot inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-left font-medium touch:min-h-11",
        selected ? "bg-accent text-on-accent" : "bg-fill text-ink", className,
      )}
    >
      {children}
    </button>
  );
}

/** Yuvarlak onay işareti; dokunma alanı görünenden büyüktür. */
export function CheckCircle({
  checked, onChange, label, color = "var(--accent)",
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  color?: string;
}) {
  return (
    <button
      type="button" role="checkbox" aria-checked={checked} aria-label={label}
      onClick={() => onChange(!checked)}
      className="-m-2.5 grid size-11 shrink-0 place-items-center rounded-full"
    >
      <span
        key={String(checked)}
        className={cn("grid size-6 place-items-center rounded-full border-2", checked ? "pop border-transparent" : "border-ink-3/60")}
        style={checked ? { background: color } : undefined}
      >
        {checked && (
          <svg viewBox="0 0 12 12" className="size-3.5" fill="none" stroke="var(--on-accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m2.5 6.4 2.3 2.3 4.7-5.2" />
          </svg>
        )}
      </span>
    </button>
  );
}
