import {
  BarChart3, BookOpen, CalendarDays, CalendarRange, CircleX, ClipboardList, Hash, RefreshCw,
  Settings, Sun, Target, Timer, Trophy, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  { label: "", items: [{ href: "/", label: "Bugün", icon: Sun }] },
  {
    label: "Planla",
    items: [
      { href: "/program", label: "Program", icon: CalendarRange },
      { href: "/takvim", label: "Takvim", icon: CalendarDays },
      { href: "/hedefler", label: "Hedefler", icon: Target },
    ],
  },
  {
    label: "Çalış",
    items: [
      { href: "/dersler", label: "Dersler", icon: BookOpen },
      { href: "/tekrar", label: "Tekrar", icon: RefreshCw },
      { href: "/calisma-gunlugu", label: "Sayaç", icon: Timer },
      { href: "/sorular", label: "Sorular", icon: Hash },
      { href: "/yanlislar", label: "Yanlışlar", icon: CircleX },
    ],
  },
  {
    label: "Ölç",
    items: [
      { href: "/denemeler", label: "Denemeler", icon: ClipboardList },
      { href: "/siralama", label: "Sıralama", icon: Trophy },
      { href: "/analiz", label: "Analiz", icon: BarChart3 },
    ],
  },
  { label: "", items: [{ href: "/ayarlar", label: "Ayarlar", icon: Settings }] },
];

const ALL = NAV_GROUPS.flatMap((group) => group.items);
export const TAB_ITEMS = ["/", "/dersler", "/calisma-gunlugu", "/denemeler"].map(
  (href) => ALL.find((item) => item.href === href)!,
);

export const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
