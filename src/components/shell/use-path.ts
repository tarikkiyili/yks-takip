"use client";

import { usePathname } from "next/navigation";

/** Sondaki eğik çizgi olmadan sayfa yolu. */
export const usePath = () => usePathname().replace(/\/$/, "") || "/";

const under = (path: string, bases: string[]) => bases.some((base) => path === base || path.startsWith(`${base}/`));

/** Koç veya ailenin açtığı sayfa: uygulamanın menüsü gösterilmez. */
export const isGuestPage = (path: string) => under(path, ["/paylas"]);

/** İlk açılış sorularının araya girmemesi gereken sayfalar. */
export const isQuietPage = (path: string) => under(path, ["/paylas", "/sign-in", "/sign-up"]);
