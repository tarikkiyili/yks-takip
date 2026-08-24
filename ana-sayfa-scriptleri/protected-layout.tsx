import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { CalendarDays } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";

export default async function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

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
      style={
        {
          "--sidebar-width": "17rem",
          "--sidebar-width-icon": "4.25rem",
        } as CSSProperties
      }
    >
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-slate-50/40">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <SidebarTrigger className="text-slate-500 hover:bg-slate-100 hover:text-slate-900" />
            <Separator
              orientation="vertical"
              className="mx-0.5 h-4 bg-slate-200"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800">
                Çalışma alanı
              </p>
              <p className="hidden text-[10px] text-slate-400 sm:block">
                YKS hazırlık sürecin
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 text-xs font-medium text-slate-500 sm:flex">
            <CalendarDays className="size-3.5 text-slate-400" />
            <span>{formattedDate}</span>
          </div>
        </header>
        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
