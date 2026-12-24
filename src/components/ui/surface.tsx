import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-card bg-card", className)} {...props} />;
}

/** Başlığı kartın dışında duran bölüm. */
export function Section({
  title, detail, action, children, className,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("min-w-0", className)}>
      <div className="mb-2.5 flex min-h-9 items-end justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="t-title">{title}</h2>
          {detail && <p className="t-foot mt-0.5 text-ink-2">{detail}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="t-sub -my-2 shrink-0 rounded-lg py-2 text-accent-ink active:opacity-50">
      {children}
    </Link>
  );
}

const TONES = {
  accent: "bg-accent-soft text-accent-ink",
  good: "bg-good-soft text-good",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  gray: "bg-fill text-ink-2",
};
export type Tone = keyof typeof TONES;

export function Badge({ tone = "gray", className, ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "t-cap inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-semibold",
        TONES[tone], className,
      )}
      {...props}
    />
  );
}

export function IconTile({ icon: Icon, tone = "accent" }: { icon: LucideIcon; tone?: Tone }) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-[0.7rem]", TONES[tone])}>
      <Icon className="size-[1.125rem]" strokeWidth={2.1} aria-hidden />
    </span>
  );
}

/** Dokununca başka sayfaya götüren liste satırı. */
export function RowLink({
  href, leading, title, detail, trailing,
}: {
  href: string;
  leading?: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <Link href={href} className="press-row flex min-h-14 items-center gap-3 px-4 py-2.5">
      {leading}
      <span className="min-w-0 flex-1">
        <span className="t-sub block font-medium">{title}</span>
        {detail && <span className="t-foot mt-0.5 block text-ink-2">{detail}</span>}
      </span>
      {trailing}
      <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}

export function Empty({
  icon: Icon, title, detail, action, className,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-10 text-center", className)}>
      <Icon className="size-9 text-ink-3" strokeWidth={1.5} aria-hidden />
      <p className="t-headline mt-3">{title}</p>
      <p className="t-sub mt-1 max-w-sm text-balance text-ink-2">{detail}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Stat({
  label, value, detail, tone,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  tone?: "good" | "bad";
}) {
  return (
    <div className="min-w-0 px-4 py-3.5">
      <p className="t-foot text-ink-2">{label}</p>
      <p className={cn("t-title num mt-0.5", tone === "good" && "text-good", tone === "bad" && "text-bad")}>
        {value}
      </p>
      {detail && <p className="t-foot mt-0.5 text-ink-2">{detail}</p>}
    </div>
  );
}

/** Yan yana özet sayıları; aralarında ince çizgi olan tek kart. */
export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-px overflow-hidden rounded-card bg-line [&>*]:bg-card", className)}>
      {children}
    </div>
  );
}

export function Bar({
  value, className, color = "var(--accent)", label,
}: {
  value: number;
  className?: string;
  color?: string;
  label?: string;
}) {
  const safe = Math.min(100, Math.max(0, value));
  return (
    <div
      role={label ? "progressbar" : undefined} aria-label={label}
      aria-valuenow={label ? safe : undefined} aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      className={cn("h-1.5 overflow-hidden rounded-full bg-fill", className)}
    >
      <div
        className="h-full origin-left rounded-full transition-transform duration-500 ease-spring"
        style={{ background: color, transform: `translateX(${safe - 100}%)` }}
      />
    </div>
  );
}
