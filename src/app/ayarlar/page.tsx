import type { Metadata } from "next";
import { SettingsPage } from "@/components/pages/settings";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Ayarlar" };

export default function Route() {
  return (
    <WhenReady title="Ayarlar">
      <SettingsPage />
    </WhenReady>
  );
}
