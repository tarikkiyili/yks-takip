import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, Roboto_Mono } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";
import { buildThemeStyle } from "@/lib/theme";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const robotoMono = Roboto_Mono({
  variable: "--font-roboto-mono",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "YKS Takip",
  description: "TYT ve AYT konu takibi ve çalışma programı",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getOrCreateCurrentUser();

  return (
    <html
      lang="tr"
      className={`${inter.variable} ${robotoMono.variable} h-full antialiased`}
    >
      <body
        className={`min-h-full flex flex-col ${
          user?.themeMode === "DARK" ? "app-dark" : "app-light"
        }`}
        style={buildThemeStyle(user?.themeColorHex, user?.themeMode)}
      >
        <ClerkProvider>{children}</ClerkProvider>
      </body>
    </html>
  );
}
