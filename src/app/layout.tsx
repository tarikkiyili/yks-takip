import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AccountRoot } from "@/components/account/root";
import { Navigation } from "@/components/shell/navigation-root";
import { BASE_PATH } from "@/lib/base-path";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://tarikkiyili.github.io"),
  title: { default: "YKS Takip", template: "%s | YKS Takip" },
  description:
    "TYT ve AYT için konu takibi, çalışma programı, deneme analizi, tekrar planı ve sıralama hesaplama. Ücretsiz, internetsiz de çalışır.",
  manifest: `${BASE_PATH}/manifest.webmanifest`,
  icons: { icon: `${BASE_PATH}/icon.svg`, apple: `${BASE_PATH}/apple-icon.png` },
  appleWebApp: { capable: true, title: "YKS Takip", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  openGraph: {
    title: "YKS Takip",
    description: "Konu takibi, program, deneme analizi ve sıralama hesaplama. Ücretsiz ve reklamsız.",
    locale: "tr_TR",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f2f2f7",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <a href="#icerik" className="t-sub fixed left-3 top-3 z-[70] -translate-y-20 rounded-full bg-accent px-4 py-2 font-semibold text-on-accent focus:translate-y-0">
          İçeriğe geç
        </a>
        <AccountRoot>
        <Navigation>
          <main id="icerik" className="mx-auto w-full max-w-5xl px-4 pb-[calc(var(--tabbar)+2.5rem)] pt-[calc(1.25rem+env(safe-area-inset-top))] sm:px-6 sm:pt-8 lg:px-10 lg:pt-10">
            {children}
          </main>
        </Navigation>
        </AccountRoot>
      </body>
    </html>
  );
}
