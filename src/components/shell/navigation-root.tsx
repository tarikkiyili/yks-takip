"use client";

import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toast";
import { Sidebar, TabBar } from "./navigation";
import { Onboarding } from "./onboarding";
import { Runtime } from "./runtime";
import { isGuestPage, usePath } from "./use-path";

export function Navigation({ children }: { children: ReactNode }) {
  const guest = isGuestPage(usePath());
  return (
    <>
      {!guest && <Sidebar />}
      <div className={guest ? undefined : "rail:pl-20 wide:pl-64"}>{children}</div>
      {!guest && <TabBar />}
      <Onboarding />
      <Toaster />
      <Runtime />
    </>
  );
}
