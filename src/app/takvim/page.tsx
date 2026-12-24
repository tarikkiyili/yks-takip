import type { Metadata } from "next";
import { CalendarPage } from "@/components/pages/calendar";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Takvim" };

export default function Route() {
  return (
    <WhenReady title="Takvim">
      <CalendarPage />
    </WhenReady>
  );
}
