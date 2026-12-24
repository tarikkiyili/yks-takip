import type { Metadata } from "next";
import { GoalsPage } from "@/components/pages/goals";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Hedefler" };

export default function Route() {
  return (
    <WhenReady title="Hedefler">
      <GoalsPage />
    </WhenReady>
  );
}
