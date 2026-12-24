"use client";

import { Check } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, NumberInput, Stepper } from "@/components/ui/fields";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { formatMinutes } from "@/lib/format";
import { update, useData, useReady } from "@/lib/store";
import { TRACKS, type Track } from "@/lib/yks/curriculum";
import { cn } from "@/lib/utils";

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

export function Onboarding() {
  const ready = useReady();
  const { profile, goals } = useData();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [track, setTrack] = useState<Track>("SAYISAL");
  const [diploma, setDiploma] = useState<number | null>(null);
  const [minutes, setMinutes] = useState(goals.dailyMinutes);
  const [questions, setQuestions] = useState(goals.dailyQuestions);
  const file = useRef<HTMLInputElement>(null);

  const finish = () =>
    update((data) => ({
      ...data,
      profile: { ...data.profile, name: name.trim(), track, diploma, onboarded: true },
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

  return (
    <Sheet
      open={ready && !profile.onboarded} onClose={finish}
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
      {step === 0 ? <TrackPicker value={track} onChange={setTrack} /> : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Adın">
              {(props) => <Input {...props} className="bg-card" value={name} maxLength={60} autoComplete="given-name" onChange={(event) => setName(event.target.value)} />}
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
            Kayıtların yalnızca bu cihazda durur. Başka cihaza geçerken Ayarlar&apos;dan yedek al.
          </p>
        </div>
      )}
    </Sheet>
  );
}
