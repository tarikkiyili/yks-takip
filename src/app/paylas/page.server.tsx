import type { Metadata } from "next";
import { SharedReport } from "@/components/account/report";

export const metadata: Metadata = { title: "Çalışma özeti", robots: { index: false }, referrer: "no-referrer" };

export default function Route() {
  return <SharedReport />;
}
