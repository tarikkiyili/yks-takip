"use client";

import { Copy, History, LogOut, RefreshCw, Share2, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { SettingRow, Switch } from "@/components/ui/fields";
import { Sheet } from "@/components/ui/sheet";
import { Card, Section } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { longDay } from "@/lib/dates";
import { getData, update } from "@/lib/store";
import { normalize } from "@/lib/store/normalize";
import type { AppData } from "@/lib/store/types";
import { ApiError, api, apiJson, syncNow, useSync } from "@/lib/sync/engine";
import { useAccount } from "./context";
import { SyncIcon, syncText, useAccountPending } from "./status";

export const errorText = (error: unknown) => (error instanceof ApiError ? error.message : "İnternet bağlantını kontrol et.");

export async function copyText(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast("Kopyalanamadı, metni elle seç");
  }
}

/** Ayarlar'ın en üstündeki hesap bölümü. */
export function AccountPanel() {
  const account = useAccount();
  const sync = useSync();
  const pending = useAccountPending();
  const [history, setHistory] = useState(false);
  const [erasing, setErasing] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!account.enabled) return null;

  if (pending) {
    return (
      <Section title="Hesabın">
        <Card>
          <SettingRow
            title={account.failed ? "Hesabına ulaşılamıyor" : "Hesabın açılıyor"}
            detail={account.failed ? "Uygulamayı kullanmaya devam edebilirsin. Kayıtların bu cihazda duruyor, bağlantı gelince hesabına gönderilir." : "Birkaç saniye sürer."}
          >
            {account.failed && <Button size="sm" variant="tinted" onClick={() => location.reload()}>Yeniden dene</Button>}
          </SettingRow>
        </Card>
      </Section>
    );
  }
  if (!account.signedIn) {
    return (
      <Section title="Hesabın">
        <Card className="flex flex-wrap items-center gap-4 p-4">
          <div className="min-w-0 flex-1 basis-56">
            <p className="t-headline">Kayıtlarını hesabına bağla</p>
            <p className="t-sub mt-1 text-ink-2">Telefonunda, tabletinde ve bilgisayarında aynı yerden devam et. Bu cihazdaki kayıtların da hesabına eklenir.</p>
          </div>
          <div className="flex gap-2"><LinkButton href="/sign-in" prefetch={false}>Giriş yap</LinkButton><LinkButton href="/sign-up" prefetch={false} variant="tinted">Hesap aç</LinkButton></div>
        </Card>
      </Section>
    );
  }

  const act = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      toast(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Hesabın">
      <Card className="rows overflow-hidden">
        <SettingRow title={account.name || "Hesabın"} detail={account.email}><Button size="sm" variant="gray" onClick={account.manage}>Yönet</Button></SettingRow>
        <SettingRow title={syncText(sync)} detail={sync.message || "Değişiklikler kendiliğinden kaydedilir."}>
          <Button size="sm" variant="tinted" disabled={sync.status === "saving" || sync.status === "loading"} onClick={() => void syncNow()}>
            {sync.status === "saving" ? <SyncIcon status="saving" /> : <RefreshCw className="size-4" aria-hidden />}Eşitle
          </Button>
        </SettingRow>
        <SettingRow title="Önceki günlere dön" detail="Hesabın son 14 günün hâlini saklar."><Button size="sm" variant="tinted" onClick={() => setHistory(true)}><History className="size-4" aria-hidden />Gör</Button></SettingRow>
        <ShareRow />
        <SettingRow title="Çıkış yap" detail="Kayıtların hesabında kalır, bu cihazdan kaldırılır.">
          <Button size="sm" variant="gray" disabled={busy} onClick={() => void act(account.signOut)}>{busy && !erasing ? <SyncIcon status="saving" /> : <LogOut className="size-4" aria-hidden />}{busy && !erasing ? "Çıkılıyor" : "Çık"}</Button>
        </SettingRow>
        <SettingRow title="Hesabı sil"><Button size="sm" variant="danger" onClick={() => setErasing(true)}><Trash2 className="size-4" aria-hidden />Sil</Button></SettingRow>
      </Card>
      <Sheet open={history} onClose={() => setHistory(false)} title="Önceki günler" description="Seçtiğin günün sonundaki kayıtların geri gelir.">
        {history && <HistoryList onClose={() => setHistory(false)} />}
      </Sheet>
      <Sheet open={erasing} onClose={() => setErasing(false)} title="Hesabın silinsin mi?" description="Hesabın; içindeki kayıtlar, fotoğraflar, paylaşım bağlantın ve kurduğun gruplarla birlikte kalıcı olarak silinir. Bu cihazdaki kopya kalır.">
        <Button variant="danger" className="w-full" disabled={busy} onClick={() => void act(account.erase)}>{busy ? "Siliniyor" : "Hesabımı kalıcı olarak sil"}</Button>
      </Sheet>
    </Section>
  );
}

function ShareRow() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  useEffect(() => {
    apiJson<{ token: string | null }>("paylas/").then((reply) => { setToken(reply.token); setError(""); }, (reason) => setError(errorText(reason)));
  }, [round]);
  const link = token ? `${location.origin}/paylas/?k=${token}` : "";
  const change = async (on: boolean) => {
    setBusy(true);
    try {
      setToken((await apiJson<{ token: string | null }>("paylas/", { method: on ? "POST" : "DELETE" })).token);
      if (!on) toast("Bağlantı kapatıldı");
    } catch (reason) {
      toast(errorText(reason));
    } finally {
      setBusy(false);
    }
  };
  // Durum bilinmiyorken kapalı gösterilmez: bağlantı hâlâ açık olabilir.
  if (error) {
    return (
      <SettingRow title="Koçunla veya ailenle paylaş" detail={`Durumu öğrenilemedi. ${error}`}>
        <Button size="sm" variant="tinted" onClick={() => setRound((value) => value + 1)}>Yeniden dene</Button>
      </SettingRow>
    );
  }
  return (
    <>
      <SettingRow title="Koçunla veya ailenle paylaş" detail="Bağlantıyı açan ilerlemeni, sürelerini ve denemelerini görür; not ve fotoğraflarını göremez, bir şey değiştiremez.">
        <Switch label="Paylaşım bağlantısı" checked={!!token} disabled={busy || token === undefined} onChange={(on) => void change(on)} />
      </SettingRow>
      {token && (
        <div className="flex flex-wrap gap-2 px-4 py-3">
          <Button size="sm" onClick={() => void copyText(link, "Bağlantı kopyalandı")}><Copy className="size-4" aria-hidden />Kopyala</Button>
          <LinkButton size="sm" variant="tinted" href={`/paylas/?k=${token}`} prefetch={false}><Share2 className="size-4" aria-hidden />Nasıl göründüğüne bak</LinkButton>
        </div>
      )}
    </>
  );
}

function HistoryList({ onClose }: { onClose: () => void }) {
  const [days, setDays] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    apiJson<{ days: string[] }>("gecmis/").then((reply) => setDays(reply.days), (reason) => setError(errorText(reason)));
  }, []);
  const restore = async (day: string) => {
    setBusy(true);
    try {
      const reply = (await (await api(`gecmis/${day}/`)).json()) as { data: AppData };
      const before = getData();
      const next = normalize(reply.data);
      update(() => next);
      toast(`${longDay(day)} kaydına dönüldü`, () => update(() => before));
      onClose();
    } catch (reason) {
      toast(errorText(reason));
      setBusy(false);
    }
  };
  if (error) return <p role="alert" className="t-sub text-bad">{error}</p>;
  if (!days) return <p className="t-sub text-ink-2" role="status">Getiriliyor</p>;
  if (!days.length) return <p className="t-sub text-ink-2">Henüz saklanan gün yok. İlk kayıt bugün oluşur.</p>;
  return (
    <Card className="rows">
      {days.map((day) => <SettingRow key={day} title={longDay(day)}><Button size="sm" variant="tinted" disabled={busy} onClick={() => void restore(day)}>Bu güne dön</Button></SettingRow>)}
    </Card>
  );
}
