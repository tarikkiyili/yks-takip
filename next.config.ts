import type { NextConfig } from "next";

/**
 * Aynı projeden iki çıktı:
 * - olağan derleme: giriş, hesaba kaydetme ve grup özellikleriyle Next.js sunucusu
 * - STATIC_EXPORT=1: GitHub Pages için, yalnızca cihazda çalışan "out" klasörü
 * Sunucuya özgü dosyalar ".server.ts(x)" ile biter ve statik derlemeye girmez.
 */
const isStatic = process.env.STATIC_EXPORT === "1";
const accounts = !isStatic && !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

const nextConfig: NextConfig = {
  ...(isStatic
    ? { output: "export" as const, basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined }
    : { pageExtensions: ["server.tsx", "server.ts", "tsx", "ts"] }),
  env: { NEXT_PUBLIC_ACCOUNTS: accounts ? "1" : "" },
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  serverExternalPackages: ["pg"],
  experimental: { optimizePackageImports: ["lucide-react", "@base-ui/react"] },
};

export default nextConfig;
