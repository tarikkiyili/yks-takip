import type { Metadata } from "next";
import { GroupsPage } from "@/components/account/groups";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Grup" };

export default function Route() {
  return <WhenReady title="Grup"><GroupsPage /></WhenReady>;
}
