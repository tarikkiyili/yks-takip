import type { Metadata } from "next";
import { AnalysisPage } from "@/components/pages/analysis";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Analiz" };

export default function Route() {
  return (
    <WhenReady title="Analiz">
      <AnalysisPage />
    </WhenReady>
  );
}
