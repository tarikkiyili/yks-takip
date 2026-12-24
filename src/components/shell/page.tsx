"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReady } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * Büyük başlıklı sayfa. Başlık kayıp gidince telefonda üstte yarı saydam,
 * küçük bir çubuk belirir.
 */
export function Page({
  title, subtitle, action, back, children,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (!heading.current) return;
    const observer = new IntersectionObserver(([entry]) => setCompact(!entry.isIntersecting), {
      rootMargin: "-30px 0px 0px",
    });
    observer.observe(heading.current);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div
        aria-hidden
        className={cn(
          "no-print glass fixed inset-x-0 top-0 z-30 flex h-[calc(2.75rem+env(safe-area-inset-top))] items-end justify-center pb-2.5 shadow-[0_0.5px_0_var(--line)] transition-opacity duration-200 sm:left-20 lg:left-64",
          compact ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <span className="t-headline truncate px-16">{title}</span>
      </div>
      <header className="mb-6 px-1">
        {back && (
          <Link href={back.href} className="t-sub -ml-2 mb-1 inline-flex min-h-10 items-center text-accent-ink active:opacity-50">
            <ChevronLeft className="size-5" aria-hidden />
            {back.label}
          </Link>
        )}
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h1 ref={heading} className="t-large text-balance">{title}</h1>
            {subtitle && <p className="t-sub mt-1 text-ink-2">{subtitle}</p>}
          </div>
          {action && <div className="flex flex-wrap gap-2">{action}</div>}
        </div>
      </header>
      <div className="page-in">{children}</div>
    </>
  );
}

/**
 * Statik HTML'de cihazdaki veri yoktur. Sayfa, veri okunduktan sonra kurulur;
 * böylece hiçbir bileşen ilk durumunu boş veriyle başlatmaz.
 */
export function WhenReady({ title, children }: { title: string; children: ReactNode }) {
  if (useReady()) return children;
  return (
    <header className="mb-6 px-1">
      <h1 className="t-large text-balance">{title}</h1>
      <p className="t-sub mt-1">&nbsp;</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2" aria-busy="true" aria-label="Yükleniyor" role="status">
        <div className="h-44 rounded-card bg-card sm:col-span-2" />
        <div className="h-64 rounded-card bg-card" />
        <div className="h-64 rounded-card bg-card" />
      </div>
    </header>
  );
}
