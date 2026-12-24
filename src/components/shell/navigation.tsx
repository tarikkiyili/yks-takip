"use client";

import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useAccount } from "@/components/account/context";
import { AccountButton } from "@/components/account/status";
import { Sheet } from "@/components/ui/sheet";
import { diffDays } from "@/lib/dates";
import { formatClock } from "@/lib/format";
import { useData, useReady, useToday } from "@/lib/store";
import { shownMs, useNow, useTimer, type TimerState } from "@/lib/timer";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand";
import { allPages, navItems, navState, SETTINGS, TAB_ITEMS, type NavPage } from "./nav";
import { ThemeSwitch, ThemeToggle } from "./theme";
import { usePath } from "./use-path";

/** Çalışan sayacın kısa göstergesi; başka sayfadayken de görünür. */
function TimerDot({ className }: { className?: string }) {
  const timer = useTimer();
  return timer.startedAt !== null && <TimerClock timer={timer} className={className} />;
}

function TimerClock({ timer, className }: { timer: TimerState; className?: string }) {
  const now = useNow(true);
  const { settings } = useData();
  const ms = shownMs(timer, settings, now);
  return (
    <span className={cn("t-cap num rounded-full bg-accent px-1.5 font-semibold text-on-accent", className)}>
      {formatClock(Math.ceil(ms / 1000))}
    </span>
  );
}

/** Yalnızca yer bolken ve sayfanın kendisi söylemiyorken görünür. */
function Countdown() {
  const ready = useReady();
  const today = useToday();
  const { profile } = useData();
  const days = diffDays(today, profile.examDay);
  if (!ready || days <= 0) return null;
  return (
    <div className="mb-2 hidden rounded-2xl bg-fill px-4 py-3 wide:tall:block">
      <p className="t-title num">{days} gün</p>
      <p className="t-foot text-ink-2">TYT sınavına kaldı</p>
    </div>
  );
}

const itemClass =
  "press relative flex w-full flex-col items-center justify-center gap-0.5 rounded-xl px-1 wide:flex-row wide:justify-start wide:gap-3 wide:px-3";
const idleClass = "text-ink-2 hover:bg-fill hover:text-ink";

function SideLink({ href, label, icon: Icon, current, className, children }: NavPage & {
  current: "page" | "true" | undefined;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Link href={href} aria-current={current} className={cn(itemClass, current ? "bg-accent-soft text-accent-ink" : idleClass, className)}>
      <Icon className="size-5 shrink-0" strokeWidth={current ? 2.3 : 1.9} aria-hidden />
      <span className="text-[0.6875rem] font-medium leading-tight wide:text-[0.9375rem]">{label}</span>
      {children}
    </Link>
  );
}

/**
 * Tablette ikon şeridi, bilgisayarda geniş kenar çubuğu. Satırlar pencerenin
 * yüksekliğine göre sıkışır; hiçbir öğe kaydırınca bulunacak yerde kalmaz.
 */
export function Sidebar() {
  const path = usePath();
  const { enabled } = useAccount();
  return (
    <nav
      aria-label="Ana gezinme"
      className="no-print fixed inset-y-0 left-0 z-30 hidden w-20 flex-col overflow-y-auto px-2 py-2 rail:flex wide:w-64 wide:px-3 tall:py-4"
    >
      <Link href="/" className="mb-3 hidden shrink-0 items-center justify-center gap-3 rounded-xl px-2 py-1 tall:flex wide:justify-start">
        <BrandMark />
        <span className="t-headline hidden wide:block">YKS Takip</span>
        <span className="sr-only wide:hidden">YKS Takip</span>
      </Link>
      <ul className="flex flex-1 flex-col tall:gap-0.5">
        {navItems(enabled).map((item) => (
          <li key={item.href} className="flex max-h-13 min-h-[32px] flex-1 touch:min-h-[44px] wide:max-h-11">
            <SideLink {...item} current={navState(path, item)}>
              {item.href === "/calisma-gunlugu" && <TimerDot className="absolute inset-x-0 top-[calc(50%-1.25rem)] mx-auto grid h-5.5 w-fit place-items-center wide:static wide:mx-0 wide:ml-auto" />}
            </SideLink>
          </li>
        ))}
      </ul>
      <div className="flex shrink-0 flex-col gap-1 pt-2">
        {path !== "/" && <Countdown />}
        <SideLink {...SETTINGS} current={navState(path, SETTINGS)} className="min-h-[36px] touch:min-h-[44px] tall:min-h-11" />
        <ThemeSwitch className="hidden wide:grid" />
        <ThemeToggle labelled className={cn("min-h-[36px] touch:min-h-[44px] tall:min-h-12 wide:hidden", idleClass)} />
        <AccountButton />
      </div>
    </nav>
  );
}

export function TabBar() {
  const path = usePath();
  const { enabled } = useAccount();
  const [open, setOpen] = useState(false);
  const inTabs = TAB_ITEMS.some((item) => navState(path, item));
  const tabClass = (active: boolean) =>
    cn(
      "relative flex h-13.5 min-w-0 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-medium active:opacity-50",
      active ? "text-accent-ink" : "text-ink-2",
    );
  return (
    <>
      <nav
        aria-label="Alt gezinme"
        className="no-print glass fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 pb-[env(safe-area-inset-bottom)] shadow-[0_-0.5px_0_var(--line)] rail:hidden"
      >
        {TAB_ITEMS.map((item) => {
          const { href, label, icon: Icon } = item;
          const current = navState(path, item);
          return (
            <Link key={href} href={href} aria-current={current} className={tabClass(!!current)}>
              <Icon className="size-6" strokeWidth={current ? 2.3 : 1.8} aria-hidden />
              {label}
              {href === "/calisma-gunlugu" && <TimerDot className="absolute top-0.5 ml-9" />}
            </Link>
          );
        })}
        <button type="button" className={tabClass(!inTabs)} aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <LayoutGrid className="size-6" strokeWidth={inTabs ? 1.8 : 2.3} aria-hidden />
          Tümü
        </button>
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} title="Tüm sayfalar">
        <div className="flex flex-col gap-4">
          <ThemeSwitch />
          {allPages(enabled).map((group) => (
            <div key={group.label}>
              <p className="t-foot mb-1.5 px-1 font-medium text-ink-2">{group.label}</p>
              <ul className="grid grid-cols-3 gap-2">
                {group.pages.map((item) => <MenuTile key={item.href} {...item} active={path === item.href} onPick={() => setOpen(false)} />)}
              </ul>
            </div>
          ))}
        </div>
      </Sheet>
    </>
  );
}

function MenuTile({ href, label, icon: Icon, active, onPick }: NavPage & { active: boolean; onPick: () => void }) {
  return (
    <li className="min-w-0">
      <Link
        href={href} onClick={onPick} aria-current={active ? "page" : undefined}
        className={cn(
          "press flex h-18 flex-col items-center justify-center gap-1 rounded-2xl",
          active ? "bg-accent-soft text-accent-ink" : "bg-card",
        )}
      >
        <Icon className="size-6" strokeWidth={1.9} aria-hidden />
        <span className="t-foot max-w-full truncate px-1 font-medium">{label}</span>
      </Link>
    </li>
  );
}
