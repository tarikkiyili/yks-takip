"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { UserButton, useUser } from "@clerk/nextjs";
import {
  BarChart3,
  Calendar,
  CalendarDays,
  FileText,
  GraduationCap,
  Home,
  ListChecks,
  NotebookPen,
  Settings,
  Target,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";

interface NavigationItem {
  title: string;
  url: string;
  icon: LucideIcon;
  disabled?: boolean;
  badge?: string;
}

interface NavigationGroup {
  label: string;
  items: NavigationItem[];
}

const navigationGroups: NavigationGroup[] = [
  {
    label: "Genel",
    items: [
      { title: "Ana Sayfa", url: "/", icon: Home },
      { title: "Analiz", url: "/analiz", icon: BarChart3 },
    ],
  },
  {
    label: "Çalışma",
    items: [
      { title: "Dersler", url: "/dersler", icon: ListChecks },
      { title: "Program", url: "/program", icon: CalendarDays },
      { title: "Takvim", url: "/takvim", icon: Calendar },
      { title: "Denemeler", url: "/denemeler", icon: FileText },
      { title: "Çalışma Günlüğü", url: "/calisma-gunlugu", icon: NotebookPen },
      {
        title: "Hedefler",
        url: "/hedefler",
        icon: Target,
        disabled: true,
        badge: "Yakında",
      },
    ],
  },
  {
    label: "Sistem",
    items: [{ title: "Ayarlar", url: "/ayarlar", icon: Settings }],
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function isNavigationItemActive(pathname: string, url: string) {
  return url === "/" ? pathname === "/" : pathname.startsWith(url);
}

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useUser();

  const displayName =
    user?.fullName || user?.firstName || user?.username || "Öğrenci";
  const email = user?.primaryEmailAddress?.emailAddress ?? "Hesabım";

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-white/10 bg-[color:var(--app-sidebar)] text-[color:var(--app-sidebar-foreground)]"
    >
      <SidebarHeader
        className="border-b border-white/10 bg-[color:var(--app-sidebar)] px-3 py-3"
      >
        <div className="flex h-11 items-center gap-2 overflow-hidden">
          <Link
            href="/"
            prefetch={false}
            aria-label="YKS Takip ana sayfasina git"
            onMouseEnter={() => router.prefetch("/")}
            onFocus={() => router.prefetch("/")}
            className="group/brand flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 group-data-[collapsible=icon]:justify-center"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[color:var(--app-accent)] text-[color:var(--app-accent-foreground)] shadow-[0_8px_20px_rgba(0,0,0,0.18)]">
              <GraduationCap className="size-[18px]" strokeWidth={2} />
            </span>
            <span className="min-w-0 group-data-[collapsible=icon]:hidden">
              <span className="block truncate text-[15px] font-semibold tracking-[-0.025em] text-white">
                YKS Takip
              </span>
              <span className="mt-0.5 block truncate text-[10px] font-medium tracking-[0.01em] text-slate-400">
                Akademik çalışma paneli
              </span>
            </span>
          </Link>
          <SidebarTrigger className="ml-auto shrink-0 text-slate-400 hover:bg-white/10 hover:text-white md:hidden" />
        </div>
      </SidebarHeader>

      <SidebarContent className="bg-[color:var(--app-sidebar)] px-1 py-2">
        {navigationGroups.map((group, groupIndex) => (
          <SidebarGroup
            key={group.label}
            className={cn("px-2 py-1.5", groupIndex > 0 && "mt-1")}
          >
            <SidebarGroupLabel className="h-7 px-2 text-[10px] font-semibold uppercase tracking-[0.11em] text-slate-500">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {group.items.map((item) => {
                  const isActive = isNavigationItemActive(pathname, item.url);
                  const buttonClassName = cn(
                    "relative h-10 gap-3 rounded-lg px-2.5 text-[13px] font-medium text-slate-300 transition-colors hover:bg-white/8 hover:text-white group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!",
                    isActive && "text-white hover:text-white",
                    item.disabled &&
                      "cursor-not-allowed text-slate-500 hover:bg-transparent hover:text-slate-500",
                  );

                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        render={
                          item.disabled ? (
                            <button type="button" disabled />
                          ) : (
                            <Link
                              href={item.url}
                              prefetch={false}
                              aria-current={isActive ? "page" : undefined}
                              onMouseEnter={() => router.prefetch(item.url)}
                              onFocus={() => router.prefetch(item.url)}
                            />
                          )
                        }
                        isActive={isActive}
                        tooltip={
                          item.badge
                            ? `${item.title} - ${item.badge}`
                            : item.title
                        }
                        className={buttonClassName}
                      >
                        <span
                          className={cn(
                            "grid size-7 shrink-0 place-items-center rounded-md text-slate-400 transition-colors group-hover/menu-button:text-slate-100 group-data-[collapsible=icon]:size-8",
                            isActive &&
                              "bg-white/10 text-white shadow-sm ring-1 ring-white/12",
                            item.disabled && "text-slate-600",
                          )}
                        >
                          <item.icon className="size-4" strokeWidth={1.9} />
                        </span>
                        <span className="truncate">{item.title}</span>
                        {item.badge && (
                          <span className="ml-auto rounded-md bg-white/7 px-1.5 py-0.5 text-[9px] font-semibold text-slate-400 group-data-[collapsible=icon]:hidden">
                            {item.badge}
                          </span>
                        )}
                        {isActive && (
                          <span className="ml-auto size-1.5 shrink-0 rounded-full bg-[color:var(--app-accent)] group-data-[collapsible=icon]:hidden" />
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarSeparator className="bg-white/10" />

      <SidebarFooter className="bg-[color:var(--app-sidebar)] p-3">
        <div className="flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
          <div className="shrink-0 rounded-full ring-2 ring-slate-800 group-data-[collapsible=icon]:ring-0">
            <UserButton
              appearance={{
                elements: {
                  avatarBox: "size-8",
                },
              }}
            />
          </div>
          <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-xs font-semibold text-slate-100">
              {displayName}
            </p>
            <p className="mt-0.5 truncate text-[10px] text-slate-400">
              {email}
            </p>
          </div>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
