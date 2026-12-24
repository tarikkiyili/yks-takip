"use client";

import Link from "next/link";
import { Cloud, CloudAlert, CloudCheck, CloudOff, LoaderCircle, UserRound } from "lucide-react";
import { useSyncExternalStore } from "react";
import { hasOwner, useSync, type SyncState } from "@/lib/sync/engine";
import { cn } from "@/lib/utils";
import { useAccount } from "./context";

export function syncText({ status }: SyncState) {
  switch (status) {
    case "loading": return "Kayıtların getiriliyor";
    case "saving": return "Kaydediliyor";
    case "saved": return "Hesabına kaydedildi";
    case "offline": return "Bağlantı yok, cihazda duruyor";
    case "error": return "Hesaba kaydedilemedi";
    default: return "Bağlanıyor";
  }
}

const never = () => () => {};
/** Kayıtlar bir hesaba ait ama giriş hizmeti henüz açılmadı veya açılamıyor. */
export function useAccountPending() {
  const { enabled, loaded } = useAccount();
  const owned = useSyncExternalStore(never, hasOwner, () => false);
  return enabled && !loaded && owned;
}

export function SyncIcon({ status, className }: { status: SyncState["status"]; className?: string }) {
  const Icon = { off: Cloud, loading: LoaderCircle, saving: LoaderCircle, saved: CloudCheck, offline: CloudOff, error: CloudAlert }[status];
  return <Icon className={cn("size-4 shrink-0", (status === "loading" || status === "saving") && "animate-spin motion-reduce:animate-none", status === "error" && "text-bad", className)} aria-hidden />;
}

function Avatar({ className }: { className?: string }) {
  const { image, name } = useAccount();
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-accent-soft font-semibold text-accent-ink", className)} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- hesap sağlayıcısının küçük resmi */}
      {image ? <img src={image} alt="" className="size-full object-cover" /> : name ? name[0].toLocaleUpperCase("tr-TR") : <UserRound className="size-4.5" />}
    </span>
  );
}

/** Menüdeki hesap satırı. Dar yerde yalnızca simge görünür. */
export function AccountButton({ compact }: { compact?: boolean }) {
  const { enabled, loaded, failed, signedIn, name } = useAccount();
  const pending = useAccountPending();
  const sync = useSync();
  if (!enabled) return null;
  if (pending) {
    const text = failed ? "Hesabına ulaşılamıyor" : "Hesabın açılıyor";
    return (
      <Link href="/ayarlar" aria-label={text} title={text} className={cn("press flex items-center justify-center gap-3 rounded-xl", compact ? "size-11" : "min-h-12 px-2 hover:bg-fill wide:justify-start")}>
        <SyncIcon status={failed ? "offline" : "loading"} className="size-5 text-ink-2" />
        {!compact && <span className="t-sub hidden truncate text-ink-2 wide:block">{text}</span>}
      </Link>
    );
  }
  if (!signedIn) {
    return (
      <Link
        href="/sign-in" prefetch={false}
        className={cn(
          "press flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent text-center font-semibold text-on-accent transition-opacity",
          compact ? "t-foot rounded-full px-4" : "w-full px-2 text-[0.6875rem] leading-tight wide:text-[0.9375rem]", !loaded && "opacity-60",
        )}
      >
        {!compact && <UserRound className="hidden size-4.5 wide:block" aria-hidden />}Giriş yap
      </Link>
    );
  }
  return (
    <Link
      href="/ayarlar" aria-label={`Hesabın: ${name}. ${syncText(sync)}`} title={syncText(sync)}
      className={cn("press flex items-center gap-3 rounded-xl", !compact && "min-h-12 justify-center px-2 hover:bg-fill wide:justify-start")}
    >
      <span className="relative shrink-0">
        <Avatar className={compact ? "size-11" : undefined} />
        <SyncIcon status={sync.status} className={cn("absolute -bottom-0.5 -right-0.5 size-4.5 rounded-full bg-canvas p-0.5", !compact && "wide:hidden")} />
      </span>
      {!compact && (
        <span className="hidden min-w-0 flex-1 wide:block">
          <span className="t-sub block truncate font-medium">{name}</span>
          <span className="t-foot block truncate text-ink-2">{syncText(sync)}</span>
        </span>
      )}
      {!compact && <SyncIcon status={sync.status} className="hidden text-ink-2 wide:block" />}
    </Link>
  );
}
