import type { Metadata } from "next";
import { QuestionsPage } from "@/components/pages/questions";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Sorular" };

export default function Route() {
  return (
    <WhenReady title="Sorular">
      <QuestionsPage />
    </WhenReady>
  );
}
