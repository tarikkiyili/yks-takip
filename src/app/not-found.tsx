import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center text-center">
      <h1 className="t-large">Bu sayfa yok</h1>
      <p className="t-sub mt-2 max-w-sm text-ink-2">Adres değişmiş veya yanlış yazılmış olabilir. Kayıtların yerinde duruyor.</p>
      <Link href="/" className={buttonClass({}, "mt-5")}>Bugün sayfasına dön</Link>
    </div>
  );
}
