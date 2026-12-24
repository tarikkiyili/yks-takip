import type { Metadata } from "next";
import { ExamsPage } from "@/components/pages/exams";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Denemeler" };

export default function Route() {
  return (
    <WhenReady title="Denemeler">
      <ExamsPage />
    </WhenReady>
  );
}
