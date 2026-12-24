import type { Metadata } from "next";
import { MistakesPage } from "@/components/pages/mistakes";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Yanlışlar" };

export default function Route() {
  return (
    <WhenReady title="Yanlışlar">
      <MistakesPage />
    </WhenReady>
  );
}
