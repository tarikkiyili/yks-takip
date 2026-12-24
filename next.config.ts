import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Sunucu yok: derleme, herhangi bir statik barındırıcıya konabilen "out" klasörünü üretir.
  output: "export",
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
  experimental: { optimizePackageImports: ["lucide-react", "@base-ui/react"] },
};

export default nextConfig;
