"use client";

import Link from "next/link";
import { Check, Download, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AccountPanel } from "@/components/account/panel";
import { useAccount } from "@/components/account/context";
import { TrackPicker } from "@/components/shell/onboarding";
import { Page } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { DayInput, DiplomaInput, Input, Segmented, SettingRow, Stepper, Switch } from "@/components/ui/fields";
import { Sheet } from "@/components/ui/sheet";
import { Card, Section } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { fullDay } from "@/lib/dates";
import type { OpenedBackup } from "@/lib/store/backup";
import { getData, update, useData, useToday } from "@/lib/store";
import { DEFAULT_EXAM_DAY, emptyData } from "@/lib/store/defaults";
import type { AppData, Profile, Settings, TextSize, ThemeMode } from "@/lib/store/types";
import { ACCENTS } from "@/lib/theme";
import { cn } from "@/lib/utils";

const setSettings = (change: Partial<Settings>) => update((data) => ({ ...data, settings: { ...data.settings, ...change } }));
const setProfile = (change: Partial<Profile>) => update((data) => ({ ...data, profile: { ...data.profile, ...change } }));

export function SettingsPage() {
  const { settings, profile } = useData();
  const { enabled } = useAccount();
  const custom = !ACCENTS.some((item) => item.value === settings.accent);
  return (
    <Page title="Ayarlar">
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-8">
          <AccountPanel />
          <Section title="Görünüm">
            <Card className="rows">
              <SettingRow title="Tema" stack>
                <Segmented<ThemeMode> label="Tema" value={settings.mode} onChange={(mode) => setSettings({ mode })} options={[{ value: "system", label: "Otomatik" }, { value: "light", label: "Açık" }, { value: "dark", label: "Koyu" }]} />
              </SettingRow>
              <SettingRow title="Renk" detail="Seçtiğin renk, yazılar okunur kalacak şekilde ayarlanır." stack>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Vurgu rengi">
                  {ACCENTS.map((item) => (
                    <button
                      key={item.value} type="button" role="radio" aria-checked={settings.accent === item.value} aria-label={item.label} title={item.label}
                      onClick={() => setSettings({ accent: item.value })}
                      className={cn("press grid size-11 place-items-center rounded-full text-white", settings.accent === item.value && "outline-3 outline-offset-2 outline-ink-3/50")}
                      style={{ background: item.value }}
                    >
                      {settings.accent === item.value && <Check className="size-5" strokeWidth={3} aria-hidden />}
                    </button>
                  ))}
                  <label title="Kendi rengin" className={cn("press relative grid size-11 cursor-pointer place-items-center overflow-hidden rounded-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent", custom && "outline-3 outline-offset-2 outline-ink-3/50")} style={{ background: custom ? settings.accent : "conic-gradient(#e5484d,#f5a524,#30a46c,#0090ff,#8e4ec6,#e5484d)" }}>
                    <input type="color" aria-label="Kendi rengini seç" className="absolute inset-0 size-full cursor-pointer opacity-0" value={settings.accent} onChange={(event) => setSettings({ accent: event.target.value })} />
                  </label>
                </div>
              </SettingRow>
              <SettingRow title="Yazı boyutu" stack>
                <Segmented<TextSize> label="Yazı boyutu" value={settings.textSize} onChange={(textSize) => setSettings({ textSize })} options={[{ value: "small", label: "Küçük" }, { value: "normal", label: "Normal" }, { value: "large", label: "Büyük" }]} />
              </SettingRow>
            </Card>
          </Section>

          <Section title="Sınav">
            <div className="flex flex-col gap-3">
              <TrackPicker value={profile.track} onChange={(track) => { setProfile({ track }); toast("Alanın değişti, kayıtların duruyor"); }} />
              <Card className="rows">
                <SettingRow title="Adın"><Input aria-label="Adın" className="w-44" maxLength={60} value={profile.name} onChange={(event) => setProfile({ name: event.target.value })} /></SettingRow>
                <SettingRow title="TYT günü" detail={profile.examDay === DEFAULT_EXAM_DAY ? "2027 YKS takvimine göre" : undefined}>
                  <DayInput aria-label="TYT günü" className="w-auto" value={profile.examDay} onChange={(examDay) => setProfile({ examDay })} />
                </SettingRow>
                <SettingRow title="Diploma notu" detail="Sıralama hesabında kullanılır.">
                  <DiplomaInput value={profile.diploma} onChange={(diploma) => setProfile({ diploma })} />
                </SettingRow>
              </Card>
            </div>
          </Section>
        </div>

        <div className="flex flex-col gap-8">
          <Backup />
          <Section title="Sayaç ve tekrar">
            <Card className="rows">
              <SettingRow title="Odak"><Stepper label="Odak süresi" value={settings.focus} onChange={(focus) => setSettings({ focus })} min={5} max={180} step={5} format={(value) => `${value} dk`} /></SettingRow>
              <SettingRow title="Kısa mola"><Stepper label="Kısa mola" value={settings.shortBreak} onChange={(shortBreak) => setSettings({ shortBreak })} min={1} max={60} format={(value) => `${value} dk`} /></SettingRow>
              <SettingRow title="Uzun mola"><Stepper label="Uzun mola" value={settings.longBreak} onChange={(longBreak) => setSettings({ longBreak })} min={5} max={90} step={5} format={(value) => `${value} dk`} /></SettingRow>
              <SettingRow title="Uzun molaya kadar"><Stepper label="Uzun molaya kadar odak sayısı" value={settings.rounds} onChange={(rounds) => setSettings({ rounds })} min={1} max={12} format={(value) => `${value} odak`} /></SettingRow>
              <SettingRow title="Süre bitince ses çal"><Switch label="Süre bitince ses çal" checked={settings.sound} onChange={(sound) => setSettings({ sound })} /></SettingRow>
              <SettingRow title="Biten konuyu tekrara ekle" detail="1, 3, 7, 14, 30 ve 60 gün sonra hatırlatır."><Switch label="Biten konuyu tekrara ekle" checked={settings.autoReview} onChange={(autoReview) => setSettings({ autoReview })} /></SettingRow>
            </Card>
          </Section>
          <p className="t-foot px-1 text-ink-2">
            YKS Takip açık kaynaklı ve ücretsizdir.{" "}
            {enabled && <><Link className="font-medium text-accent-ink underline underline-offset-2" href="/gizlilik">Gizlilik</Link>,{" "}</>}
            <a className="font-medium text-accent-ink underline underline-offset-2" href="https://github.com/tarikkiyili/yks-takip" target="_blank" rel="noreferrer">GitHub&apos;da incele</a>
          </p>
        </div>
      </div>
    </Page>
  );
}

function Backup() {
  const { signedIn } = useAccount();
  const data = useData();
  const today = useToday();
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<OpenedBackup | null>(null);
  const [wiping, setWiping] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted);
  }, []);

  const save = async () => {
    const { createBackup } = await import("@/lib/store/backup");
    const blob = await createBackup(getData());
    const name = `yks-takip-${today}.json`;
    const shared = new File([blob], name, { type: blob.type });
    const phone = matchMedia("(pointer: coarse)").matches;
    if (phone && navigator.canShare?.({ files: [shared] })) {
      try {
        await navigator.share({ files: [shared], title: "YKS Takip yedeği" });
      } catch {
        return;
      }
    } else {
      const url = URL.createObjectURL(blob);
      const link = Object.assign(document.createElement("a"), { href: url, download: name });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
    update((current) => ({ ...current, lastBackup: today }));
    toast("Yedeğin hazır");
  };

  const read = async (picked: File | undefined) => {
    if (!picked) return;
    try {
      const { readBackup } = await import("@/lib/store/backup");
      setPending(readBackup(await picked.text()));
    } catch (error) {
      toast(error instanceof Error ? error.message : "Yedek okunamadı");
    } finally {
      if (file.current) file.current.value = "";
    }
  };

  const count = (value: AppData) =>
    `${Object.values(value.topics).filter((topic) => topic.done).length} biten konu, ${value.exams.length} deneme, ${value.sessions.length} çalışma, ${value.questions.length} soru kaydı`;

  return (
    <Section title="Verilerin">
      <Card className="rows overflow-hidden">
        <SettingRow title="Yedek al" detail={data.lastBackup ? `Son yedek: ${fullDay(data.lastBackup)}` : "Henüz yedek almadın"}>
          <Button size="sm" onClick={() => void save()}><Download className="size-4" aria-hidden />Yedekle</Button>
        </SettingRow>
        <SettingRow title="Yedekten yükle" detail="Başka cihazdan geçerken veya eski verini geri getirirken.">
          <Button size="sm" variant="tinted" onClick={() => file.current?.click()}><Upload className="size-4" aria-hidden />Dosya seç</Button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Yedek dosyası" onChange={(event) => void read(event.target.files?.[0])} />
        </SettingRow>
        {persisted === false && (
          <SettingRow title="Kalıcı depolama" detail="Yer azalınca tarayıcının verini silmesini önler.">
            <Button
              size="sm" variant="tinted"
              onClick={() => void navigator.storage.persist().then((ok) => {
                setPersisted(ok);
                toast(ok ? "Kalıcı depolama açıldı" : "Tarayıcı izin vermedi. Düzenli yedek al.");
              })}
            >
              Aç
            </Button>
          </SettingRow>
        )}
        <SettingRow title="Bütün verileri sil"><Button size="sm" variant="danger" onClick={() => setWiping(true)}><Trash2 className="size-4" aria-hidden />Sil</Button></SettingRow>
      </Card>
      <p className="t-foot mt-2 px-1 text-ink-2">{signedIn ? "Kayıtların bu cihazda ve hesabında durur. Yedek, elindeki ek kopyadır." : "Kayıtların yalnızca bu tarayıcıda durur, hiçbir yere gönderilmez."}</p>

      <Sheet open={!!pending} onClose={() => setPending(null)} title="Yedek yüklensin mi?" description="Bu cihazdaki kayıtların yerine geçer.">
        {pending && (
          <div className="flex flex-col gap-4">
            <Card className="rows">
              <SettingRow title="Yedekte" detail={count(pending.data)}>{null}</SettingRow>
              <SettingRow title="Şu an bu cihazda" detail={count(data)}>{null}</SettingRow>
            </Card>
            <Button
              size="lg"
              onClick={async () => {
                const before = getData();
                const { applyBackup } = await import("@/lib/store/backup");
                try {
                  const next = await applyBackup(pending);
                  update(() => next);
                } catch {
                  toast("Fotoğraflar kaydedilemedi, yedek yüklenmedi. Depolama alanını kontrol et.");
                  return;
                }
                setPending(null);
                toast("Yedeğin yüklendi", () => update(() => before));
              }}
            >
              Yükle
            </Button>
          </div>
        )}
      </Sheet>
      <Sheet open={wiping} onClose={() => setWiping(false)} title="Bütün veriler silinsin mi?" description={signedIn ? "Konu, deneme, program, soru ve fotoğrafların bu cihazdan, hesabından ve öteki cihazlarından silinir. Yalnızca bu cihazı temizlemek için çıkış yapman yeterli." : "Konu, deneme, program, soru ve fotoğrafların bu cihazdan kalıcı olarak silinir."}>
        <div className="flex flex-col gap-2.5">
          <Button variant="tinted" onClick={() => void save()}>Önce yedek al</Button>
          <Button
            variant="danger"
            onClick={async () => {
              const { clearImages } = await import("@/lib/store/images");
              await clearImages().catch(() => {});
              update(() => emptyData());
              setWiping(false);
            }}
          >
            Hepsini kalıcı olarak sil
          </Button>
        </div>
      </Sheet>
    </Section>
  );
}
