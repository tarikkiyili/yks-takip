"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { AccountButton } from "@/components/account/status";
import { useReady } from "@/lib/store";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand";
import { tabsFor } from "./nav";
import { ThemeToggle } from "./theme";
import { isGuestPage, usePath } from "./use-path";

interface Heading {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  back?: { href: string; label: string };
}

/** Birbirine yakın sayfalar arasında geçiş. Her sekme ayrı bir sayfadır. */
function PageTabs({ title }: { title: string }) {
  const path = usePath();
  const tabs = tabsFor(path, title);
  if (!tabs) return null;
  return (
    <nav aria-label={`${tabs[0].label} sayfaları`} className="no-print w-full">
      <ul className="flex rounded-[0.8rem] bg-fill p-0.5 rail:inline-flex">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = href === path;
          return (
            <li key={href} className="min-w-0 flex-1 rail:flex-none">
              <Link
                href={href} aria-current={active ? "page" : undefined}
                className={cn(
                  "t-sub flex min-h-11 items-center justify-center gap-2 rounded-[0.7rem] px-1 rail:px-5",
                  active ? "bg-raised font-semibold dark:bg-fill-strong text-ink shadow-[0_1px_4px_rgb(0_0_0/0.14)]" : "font-medium text-ink-2 hover:text-ink active:opacity-50",
                )}
              >
                <Icon className={cn("hidden size-4.5 shrink-0 rail:block", active && "text-accent-ink")} strokeWidth={active ? 2.3 : 1.9} aria-hidden />
                <span className="truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function PageHeader({ title, subtitle, action, back, heading }: Heading & { heading?: Ref<HTMLHeadingElement> }) {
  const guest = isGuestPage(usePath());
  const backLink = back && (
    <Link href={back.href} className="t-sub -ml-2 inline-flex min-h-11 min-w-0 items-center text-accent-ink active:opacity-50">
      <ChevronLeft className="size-5 shrink-0" aria-hidden />
      <span className="truncate">{back.label}</span>
    </Link>
  );
  return (
    <header className="mb-6 px-1">
      {/* Kenar çubuğu olmayan ekranda tema ve hesap burada durur. */}
      <div className={cn("no-print mb-3 flex min-h-11 items-center justify-between gap-2", !guest && "rail:hidden")}>
        {backLink ?? (
          <span className="flex min-w-0 items-center gap-2.5">
            <BrandMark className="size-8" />
            <span className="t-headline truncate max-[359px]:sr-only">YKS Takip</span>
          </span>
        )}
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          {!guest && <AccountButton compact />}
        </div>
      </div>
      {backLink && !guest && <div className="hidden rail:block">{backLink}</div>}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        {/* En uzun sözcük sığmıyorsa düğmeler alt satıra iner. */}
        <div className={cn("flex-1 basis-40", guest ? "min-w-0 break-words" : "min-w-min")}>
          <h1 ref={heading} className="t-large text-balance">{title}</h1>
          {subtitle && <p className="t-sub mt-1 text-ink-2">{subtitle}</p>}
        </div>
        {action && <div className="flex flex-wrap gap-2">{action}</div>}
        <PageTabs title={title} />
      </div>
    </header>
  );
}

/**
 * Büyük başlıklı sayfa. Başlık kayıp gidince üstte yarı saydam, küçük bir
 * çubuk belirir.
 */
export function Page({ children, ...props }: Heading & { children: ReactNode }) {
  const guest = isGuestPage(usePath());
  const heading = useRef<HTMLHeadingElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (!heading.current) return;
    const observer = new IntersectionObserver(([entry]) => setCompact(!entry.isIntersecting && entry.boundingClientRect.top < 30), {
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
          "no-print glass pointer-events-none fixed inset-x-0 top-0 z-30 flex h-[calc(2.75rem+env(safe-area-inset-top))] items-end justify-center pb-2.5 shadow-[0_0.5px_0_var(--line)] transition-opacity duration-200",
          !guest && "rail:left-20 wide:left-64", !compact && "opacity-0",
        )}
      >
        <span className="t-headline truncate px-16">{props.title}</span>
      </div>
      <PageHeader {...props} heading={heading} />
      <div className="page-in">{children}</div>
    </>
  );
}

/**
 * Statik HTML'de cihazdaki veri yoktur. Sayfa, veri okunduktan sonra kurulur;
 * böylece hiçbir bileşen ilk durumunu boş veriyle başlatmaz.
 */
export function WhenReady({ title, children }: { title: string; children: ReactNode }) {
  const detail = usePath().startsWith("/dersler/");
  if (useReady()) return children;
  return (
    <>
      <PageHeader title={title} subtitle={<>&nbsp;</>} back={detail ? { href: "/dersler", label: "Dersler" } : undefined} />
      <div className="grid gap-4 sm:grid-cols-2" aria-busy="true" aria-label="Yükleniyor" role="status">
        <div className="h-44 rounded-card bg-card sm:col-span-2" />
        <div className="h-64 rounded-card bg-card" />
        <div className="h-64 rounded-card bg-card" />
      </div>
    </>
  );
}
