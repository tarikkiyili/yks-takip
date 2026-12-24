import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toast";
import { Sidebar, TabBar } from "./navigation";
import { Onboarding } from "./onboarding";
import { Runtime } from "./runtime";

export function Navigation({ children }: { children: ReactNode }) {
  return (
    <>
      <Sidebar />
      <div className="sm:pl-20 lg:pl-64">{children}</div>
      <TabBar />
      <Onboarding />
      <Toaster />
      <Runtime />
    </>
  );
}
