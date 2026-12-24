import type { Metadata } from "next";
import { ProgramPage } from "@/components/pages/program";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Program" };

export default function Route() {
  return (
    <WhenReady title="Program">
      <ProgramPage />
    </WhenReady>
  );
}
