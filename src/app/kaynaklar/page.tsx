import type { Metadata } from "next";
import { BooksPage } from "@/components/pages/books";
import { WhenReady } from "@/components/shell/page";

export const metadata: Metadata = { title: "Kaynaklar" };

export default function Route() {
  return (
    <WhenReady title="Kaynaklar">
      <BooksPage />
    </WhenReady>
  );
}
