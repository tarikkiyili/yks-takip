import type { Metadata } from "next";
import { SubjectsPage } from "@/components/pages/subjects";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Dersler" };

export default function Route() {
  return (
    <WhenReady title="Dersler">
      <SubjectsPage />
    </WhenReady>
  );
}
