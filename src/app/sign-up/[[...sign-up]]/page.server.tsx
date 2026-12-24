import type { Metadata } from "next";
import { SignForm } from "@/components/account/sign-form";
import { Page } from "@/components/shell/page";

export const metadata: Metadata = { title: "Hesap aç" };

export default function Route() {
  return <Page title="Hesap aç" subtitle="Kayıtların bütün cihazlarında seninle olur."><SignForm mode="up" /></Page>;
}
