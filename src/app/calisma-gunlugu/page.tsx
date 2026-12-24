import type { Metadata } from "next";
import { TimerPage } from "@/components/pages/timer";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Sayaç" };

export default function Route() {
  return (
    <WhenReady title="Sayaç">
      <TimerPage />
    </WhenReady>
  );
}
