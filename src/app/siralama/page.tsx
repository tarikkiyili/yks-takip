import type { Metadata } from "next";
import { RankingPage } from "@/components/pages/ranking";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "YKS Sıralama Hesaplama" };

export default function Route() {
  return (
    <WhenReady title="Sıralama">
      <RankingPage />
    </WhenReady>
  );
}
