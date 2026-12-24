import type { Metadata } from "next";
import { SignForm } from "@/components/account/sign-form";
import { Page } from "@/components/shell/page";

export const metadata: Metadata = { title: "Giriş yap" };

export default function Route() {
  return <Page title="Giriş yap" subtitle="Kayıtların kaldığın yerden açılır."><SignForm mode="in" /></Page>;
}
