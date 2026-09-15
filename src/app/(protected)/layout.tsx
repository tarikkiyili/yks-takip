import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { auth } from "@clerk/nextjs/server";
import { CalendarDays } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { OnboardingModal } from "@/components/onboarding-modal";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";

export default async function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const user = await getOrCreateCurrentUser();

  const cookieStore = await cookies();
  const sidebarState = cookieStore.get("sidebar_state")?.value;
  const sidebarDefaultOpen = sidebarState !== "false";

  const rawDate = new Intl.DateTimeFormat("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Istanbul",
  }).format(new Date());
  const formattedDate =
    rawDate.charAt(0).toLocaleUpperCase("tr-TR") + rawDate.slice(1);

  return (
    <SidebarProvider
      defaultOpen={sidebarDefaultOpen}
      style={
        {
          "--sidebar-width": "17rem",
          "--sidebar-width-icon": "4.25rem",
        } as CSSProperties
      }
    >
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-[image:var(--app-shell)]">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[color:var(--app-border)] bg-[color:var(--app-topbar)] px-4 shadow-[0_1px_0_rgba(15,23,42,0.04)] backdrop-blur-md md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <SidebarTrigger className="text-slate-600 hover:bg-white/80 hover:text-slate-950" />
            <Separator
              orientation="vertical"
              className="mx-0.5 h-4 bg-[color:var(--app-accent-soft)]"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[color:var(--app-text)]">
                Çalışma alanı
              </p>
              <p className="hidden text-[10px] text-[color:var(--app-muted-text)] sm:block">
                YKS hazırlık sürecin
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-lg border border-[color:var(--app-border)] bg-[color:var(--app-card)]/70 px-2.5 py-1.5 text-xs font-medium text-[color:var(--app-muted-text)] shadow-sm sm:flex">
            <CalendarDays className="size-3.5 text-[color:var(--app-accent-strong)]" />
            <span>{formattedDate}</span>
          </div>
        </header>
        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
        {user && !user.onboardingCompleted && (
          <OnboardingModal initialExamTrack={user.examTrack} />
        )}
      </SidebarInset>
    </SidebarProvider>
  );
}
