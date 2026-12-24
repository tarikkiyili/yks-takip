import {
  BarChart3, BookOpen, CalendarDays, CalendarRange, CircleX, ClipboardList, Hash, House, LibraryBig, RefreshCw,
  Settings, Target, Timer, Trophy, UsersRound, type LucideIcon,
} from "lucide-react";

export interface NavPage {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Menüdeki bir başlık. Birbirine yakın sayfalar, sayfanın içinde sekme olarak durur. */
export interface NavItem extends NavPage {
  pages?: NavPage[];
}

const page = (href: string, label: string, icon: LucideIcon): NavPage => ({ href, label, icon });

const today = page("/", "Bugün", House);
const plan = [page("/program", "Program", CalendarRange), page("/takvim", "Takvim", CalendarDays), page("/hedefler", "Hedefler", Target)];
const subjects = [page("/dersler", "Dersler", BookOpen), page("/tekrar", "Tekrar", RefreshCw), page("/kaynaklar", "Kaynaklar", LibraryBig)];
const timer = page("/calisma-gunlugu", "Sayaç", Timer);
const questions = [page("/sorular", "Sorular", Hash), page("/yanlislar", "Yanlışlar", CircleX)];
const exams = page("/denemeler", "Denemeler", ClipboardList);
const ranking = page("/siralama", "Sıralama", Trophy);
const analysis = page("/analiz", "Analiz", BarChart3);
/** Yalnızca hesap özelliği olan yayında bulunur. */
const group = page("/grup", "Grup", UsersRound);
export const SETTINGS = page("/ayarlar", "Ayarlar", Settings);

const ITEMS: NavItem[] = [
  today, { ...plan[0], pages: plan }, { ...subjects[0], pages: subjects }, timer,
  { ...questions[0], pages: questions }, exams, ranking, analysis,
];

export const navItems = (accounts: boolean): NavItem[] => (accounts ? [...ITEMS, group] : ITEMS);

export const TAB_ITEMS = ITEMS.filter((item) => ["/", "/dersler", "/calisma-gunlugu", "/denemeler"].includes(item.href));

/** Telefondaki "Tümü" panelinde bütün sayfalar. */
export const allPages = (accounts: boolean): Array<{ label: string; pages: NavPage[] }> => [
  { label: "Planla", pages: plan },
  { label: "Çalış", pages: [...subjects, timer, ...questions] },
  { label: "Ölç", pages: [exams, ranking, analysis] },
  { label: "Genel", pages: accounts ? [today, group, SETTINGS] : [today, SETTINGS] },
];

const covers = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

/** Menüdeki başlık, altındaki sayfaların hepsinde seçili görünür. */
export function navState(path: string, item: NavItem): "page" | "true" | undefined {
  if (path === item.href) return "page";
  return (item.pages ?? [item]).some((entry) => covers(path, entry.href)) ? "true" : undefined;
}

/** Bu sayfanın sekmeleri. Alt sayfalarda ve formlarda (başlık farklıysa) sekme yoktur. */
export const tabsFor = (path: string, title: string) =>
  ITEMS.find((item) => item.pages?.some((entry) => entry.href === path && entry.label === title))?.pages;
