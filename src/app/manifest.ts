import type { MetadataRoute } from "next";
import { BASE_PATH } from "@/lib/base-path";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const page = (path: string) => `${BASE_PATH}${path}`;
  return {
    id: page("/"),
    name: "YKS Takip",
    short_name: "YKS Takip",
    description: "Konu takibi, program, deneme analizi ve sıralama hesaplama.",
    lang: "tr",
    start_url: page("/"),
    scope: page("/"),
    display: "standalone",
    background_color: "#f2f2f7",
    theme_color: "#f2f2f7",
    categories: ["education", "productivity"],
    icons: [
      { src: page("/icon-192.png"), sizes: "192x192", type: "image/png" },
      { src: page("/icon-512.png"), sizes: "512x512", type: "image/png" },
      { src: page("/icon-maskable.png"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Sayacı aç", url: page("/calisma-gunlugu/") },
      { name: "Soru ekle", url: page("/sorular/?yeni=1") },
      { name: "Deneme ekle", url: page("/denemeler/?yeni=1") },
    ],
  };
}
