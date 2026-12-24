"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { diffDays } from "@/lib/dates";
import { formatClock } from "@/lib/format";
import { useData, useReady, useToday } from "@/lib/store";
import { elapsedMs, phaseMs, useNow, useTimer } from "@/lib/timer";
import { cn } from "@/lib/utils";
import { isActive, NAV_GROUPS, TAB_ITEMS } from "./nav";

function usePath() {
  return usePathname().replace(/\/$/, "") || "/";
}

/** Çalışan sayacın kısa göstergesi; başka sayfadayken de görünür. */
function TimerDot({ className }: { className?: string }) {
  const timer = useTimer();
  const running = timer.startedAt !== null;
  const now = useNow(running);
  const { settings } = useData();
  if (!running) return null;
  const elapsed = elapsedMs(timer, now);
  const ms = timer.mode === "pomodoro" ? phaseMs(timer.phase, settings) - elapsed : elapsed;
  return (
    <span className={cn("t-cap num rounded-full bg-accent px-1.5 font-semibold text-on-accent", className)}>
      {formatClock(Math.ceil(ms / 1000))}
    </span>
  );
}

function Countdown() {
  const ready = useReady();
  const today = useToday();
  const { profile } = useData();
  const days = diffDays(today, profile.examDay);
  if (!ready || days < 0) return null;
  return (
    <div className="mx-3 mb-3 hidden rounded-2xl bg-fill px-4 py-3 lg:block">
      <p className="t-title num">{days} gün</p>
      <p className="t-foot text-ink-2">TYT sınavına kaldı</p>
    </div>
  );
}

/** Tablette ikon şeridi, bilgisayarda geniş kenar çubuğu. */
export function Sidebar() {
  const path = usePath();
  return (
    <nav
      aria-label="Ana gezinme"
      className="no-print no-scrollbar fixed inset-y-0 left-0 z-30 hidden w-20 flex-col overflow-y-auto pt-4 sm:flex lg:w-64 lg:pt-6"
    >
      <Link href="/" className="mb-3 flex items-center justify-center gap-3 px-3 lg:justify-start lg:px-6">
        <span className="grid size-9 place-items-center rounded-[0.7rem] bg-accent text-on-accent">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m5 12.5 4.5 4.5L19 7" />
          </svg>
        </span>
        <span className="t-headline hidden lg:block">YKS Takip</span>
        <span className="sr-only lg:hidden">YKS Takip</span>
      </Link>
      <div className="flex flex-1 flex-col gap-3 px-2 pb-3 lg:px-3">
        {NAV_GROUPS.map((group, index) => (
          <div key={index} className={cn(index === NAV_GROUPS.length - 1 && "mt-auto")}>
            {group.label && <p className="t-foot hidden px-3 pb-1 pt-2 font-medium text-ink-3 lg:block">{group.label}</p>}
            <ul className="flex flex-col gap-0.5">
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = isActive(path, href);
                return (
                  <li key={href}>
                    <Link
                      href={href} aria-current={active ? "page" : undefined}
                      className={cn(
                        "press relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 lg:min-h-10 lg:flex-row lg:justify-start lg:gap-3 lg:px-3",
                        active ? "bg-accent-soft text-accent-ink" : "text-ink-2 hover:bg-fill hover:text-ink",
                      )}
                    >
                      <Icon className="size-5 lg:size-[1.125rem]" strokeWidth={active ? 2.3 : 1.9} aria-hidden />
                      <span className="text-[0.6875rem] font-medium leading-tight lg:text-[0.9375rem]">{label}</span>
                      {href === "/calisma-gunlugu" && <TimerDot className="absolute right-0 top-0 lg:static lg:ml-auto" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <Countdown />
    </nav>
  );
}

export function TabBar() {
  const path = usePath();
  const [open, setOpen] = useState(false);
  const inTabs = TAB_ITEMS.some((item) => isActive(path, item.href));
  const itemClass = (active: boolean) =>
    cn(
      "relative flex h-13.5 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-medium active:opacity-50",
      active ? "text-accent-ink" : "text-ink-2",
    );
  return (
    <>
      <nav
        aria-label="Alt gezinme"
        className="no-print glass fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 pb-[env(safe-area-inset-bottom)] shadow-[0_-0.5px_0_var(--line)] sm:hidden"
      >
        {TAB_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(path, href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={itemClass(active)}>
              <Icon className="size-6" strokeWidth={active ? 2.3 : 1.8} aria-hidden />
              {label}
              {href === "/calisma-gunlugu" && <TimerDot className="absolute top-0.5 ml-9" />}
            </Link>
          );
        })}
        <button type="button" className={itemClass(!inTabs)} aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <LayoutGrid className="size-6" strokeWidth={inTabs ? 1.8 : 2.3} aria-hidden />
          Tümü
        </button>
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} title="Tüm sayfalar">
        <div className="flex flex-col gap-5">
          {NAV_GROUPS.filter((group) => group.label).map((group) => (
            <div key={group.label}>
              <p className="t-foot mb-2 px-1 font-medium text-ink-2">{group.label}</p>
              <ul className="grid grid-cols-3 gap-2">
                {group.items.map((item) => <MenuTile key={item.href} {...item} active={isActive(path, item.href)} onPick={() => setOpen(false)} />)}
              </ul>
            </div>
          ))}
          <Link href="/ayarlar" onClick={() => setOpen(false)} className="press t-sub flex min-h-12 items-center justify-center rounded-2xl bg-card font-medium">
            Ayarlar
          </Link>
        </div>
      </Sheet>
    </>
  );
}

function MenuTile({
  href, label, icon: Icon, active, onPick,
}: (typeof TAB_ITEMS)[number] & { active: boolean; onPick: () => void }) {
  return (
    <li>
      <Link
        href={href} onClick={onPick} aria-current={active ? "page" : undefined}
        className={cn(
          "press flex h-21 flex-col items-center justify-center gap-1.5 rounded-2xl",
          active ? "bg-accent-soft text-accent-ink" : "bg-card",
        )}
      >
        <Icon className="size-6" strokeWidth={1.9} aria-hidden />
        <span className="t-foot font-medium">{label}</span>
      </Link>
    </li>
  );
}
