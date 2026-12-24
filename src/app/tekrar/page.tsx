import type { Metadata } from "next";
import { ReviewPage } from "@/components/pages/review";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Tekrar" };

export default function Route() {
  return (
    <WhenReady title="Tekrar">
      <ReviewPage />
    </WhenReady>
  );
}
