"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Check, CloudOff, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAccount } from "@/components/account/context";
import { useAccountPending } from "@/components/account/status";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, Input, NumberInput, Stepper } from "@/components/ui/fields";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { formatMinutes } from "@/lib/format";
import { update, useData, useReady } from "@/lib/store";
import { syncNow, useSync } from "@/lib/sync/engine";
import { TRACKS, type Track } from "@/lib/yks/curriculum";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand";
import { isQuietPage, usePath } from "./use-path";

export function TrackPicker({ value, onChange }: { value: Track; onChange: (track: Track) => void }) {
  return (
    <div role="radiogroup" aria-label="Sınav alanı" className="rows overflow-hidden rounded-card bg-card">
      {TRACKS.map((track) => (
        <label key={track.value} className="press-row flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2.5 has-[:focus-visible]:bg-fill">
          <input type="radio" name="track" className="sr-only" checked={value === track.value} onChange={() => onChange(track.value)} />
          <span className="min-w-0 flex-1">
            <span className="t-sub block font-medium">{track.label}</span>
            <span className="t-foot block text-ink-2">{track.detail}</span>
          </span>
          <Check className={cn("size-5 text-accent-ink", value !== track.value && "invisible")} strokeWidth={2.6} aria-hidden />
        </label>
      ))}
    </div>
  );
}

/** Hesaptaki kayıtlar beklenirken ilk açılış soruları sorulmaz. */
function Waiting({ signedIn, failed, onRetry, onSkip }: {
  signedIn: boolean;
  failed: boolean;
  onRetry: () => void;
  onSkip: () => void;
}) {
  const [slow, setSlow] = useState(false);
  const popup = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Popup ref={popup} initialFocus={popup} className="fixed inset-0 z-50 grid place-items-center content-center gap-6 overflow-y-auto bg-canvas p-6 outline-none">
          <div className="flex max-w-sm flex-col items-center text-center" role="status">
            <BrandMark className="size-14 rounded-2xl [&_svg]:size-8" />
            <Dialog.Title className="t-title mt-6">
              {failed ? "Kayıtlarına ulaşılamadı" : signedIn ? "Kayıtların getiriliyor" : "Hazırlanıyor"}
            </Dialog.Title>
            <Dialog.Description className="t-sub mt-1.5 text-balance text-ink-2">
              {failed
                ? "Hesabındaki kayıtlar yerinde duruyor. İnternet bağlantını denetleyip yeniden dene."
                : slow ? "Beklenenden uzun sürdü. İnternet bağlantın yavaş olabilir." : "Birkaç saniye sürer."}
            </Dialog.Description>
            {failed
              ? <CloudOff className="mt-6 size-6 text-ink-3" aria-hidden />
              : <LoaderCircle className="mt-6 size-6 animate-spin text-ink-3 motion-reduce:animate-none" aria-hidden />}
          </div>
          {(failed || slow) && (
            <div className="flex flex-wrap justify-center gap-2.5">
              {failed && <Button onClick={onRetry}>Yeniden dene</Button>}
              <Button variant="gray" onClick={onSkip}>Beklemeden devam et</Button>
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Onboarding() {
  const quiet = isQuietPage(usePath());
  const account = useAccount();
  const pending = useAccountPending();
  const sync = useSync();
  const [skipped, setSkipped] = useState(false);
  const ready = useReady();
  const { profile, goals } = useData();
  const [step, setStep] = useState(0);
  const [name, setName] = useState<string | null>(null);
  const [track, setTrack] = useState<Track>("SAYISAL");
  const [diploma, setDiploma] = useState<number | null>(null);
  const [minutes, setMinutes] = useState(goals.dailyMinutes);
  const [questions, setQuestions] = useState(goals.dailyQuestions);
  const file = useRef<HTMLInputElement>(null);

  const finish = () =>
    update((data) => ({
      ...data,
      profile: { ...data.profile, name: (name ?? account.name).trim(), track, diploma, onboarded: true },
      goals: { ...data.goals, dailyMinutes: minutes, dailyQuestions: questions },
    }));

  const restore = async (picked: File | undefined) => {
    if (!picked) return;
    try {
      const { applyBackup, readBackup } = await import("@/lib/store/backup");
      const data = await applyBackup(readBackup(await picked.text()));
      update(() => data);
      toast("Yedeğin yüklendi");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Yedek yüklenemedi");
    }
  };

  if (!ready || quiet) return null;
  // Bu oturumda hesapla bir kez eşitlenmeden yeni kullanıcı sayılmaz.
  const unsynced = account.signedIn && sync.savedAt === null;
  const waiting = account.enabled && !skipped && (unsynced || (!account.loaded && (!account.failed || pending)));
  if (!profile.onboarded && waiting) {
    return (
      <Waiting
        signedIn={account.signedIn || pending}
        failed={account.failed || (unsynced && (sync.status === "error" || sync.status === "offline"))}
        onRetry={() => (account.signedIn ? void syncNow() : location.reload())}
        onSkip={() => setSkipped(true)}
      />
    );
  }

  const storage = !account.enabled
    ? "Kayıtların yalnızca bu cihazda durur. Başka cihaza geçerken Ayarlar'dan yedek al."
    : account.signedIn
      ? "Kayıtların hesabına da kaydedilir; giriş yaptığın her cihazda açılır."
      : "Kayıtların şimdilik yalnızca bu cihazda durur. Giriş yaparsan hesabına da kaydedilir.";

  return (
    <Sheet
      open={!profile.onboarded} onClose={finish}
      title={step === 0 ? "Hangi alana hazırlanıyorsun?" : "Son birkaç ayrıntı"}
      description={step === 0
        ? "Dersler, denemeler ve sıralama hesabı buna göre düzenlenir."
        : "Hepsini sonra Ayarlar ve Hedefler sayfasından değiştirebilirsin."}
      footer={step === 0 ? (
        <>
          <Button variant="gray" onClick={() => file.current?.click()}>Yedeğim var</Button>
          <Button className="flex-1" onClick={() => setStep(1)}>Devam et</Button>
          <input
            ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Yedek dosyası"
            onChange={(event) => void restore(event.target.files?.[0])}
          />
        </>
      ) : (
        <>
          <Button variant="gray" onClick={() => setStep(0)}>Geri</Button>
          <Button className="flex-1" onClick={finish}>Başla</Button>
        </>
      )}
    >
      {step === 0 ? (
        <div className="flex flex-col gap-4">
          <TrackPicker value={track} onChange={setTrack} />
          {account.enabled && !account.signedIn && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-accent-soft px-4 py-3">
              <p className="t-sub min-w-0 flex-1 basis-40 font-medium text-accent-ink">Daha önce kullandıysan kayıtların geri gelir.</p>
              <LinkButton href="/sign-in" prefetch={false} className="bg-card text-accent-ink">Hesabım var, giriş yap</LinkButton>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Adın">
              {(props) => <Input {...props} className="bg-card" value={name ?? account.name} maxLength={60} autoComplete="given-name" onChange={(event) => setName(event.target.value)} />}
            </Field>
            <Field label="Diploma notun">
              {(props) => <NumberInput {...props} className="bg-card" value={diploma} onChange={setDiploma} min={50} max={100} decimals={2} placeholder="Örn. 85" />}
            </Field>
          </div>
          <div className="rows rounded-card bg-card">
            <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <span className="t-sub font-medium">Günlük çalışma</span>
              <Stepper label="Günlük çalışma" value={minutes} onChange={setMinutes} min={30} max={960} step={30} format={formatMinutes} />
            </div>
            <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <span className="t-sub font-medium">Günlük soru</span>
              <Stepper label="Günlük soru" value={questions} onChange={setQuestions} min={0} max={1000} step={20} />
            </div>
          </div>
          <p className="t-foot px-1 text-ink-2">
            {storage}
          </p>
        </div>
      )}
    </Sheet>
  );
}
