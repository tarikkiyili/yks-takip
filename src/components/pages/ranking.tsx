"use client";

import { Check, Download, RotateCcw, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Page } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { DiplomaInput, NetInput, NumberInput, Segmented, SettingRow, Switch } from "@/components/ui/fields";
import { Bar, Card, Section } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { recentNets } from "@/lib/exams";
import { formatInt, formatNet, formatRank, formatScore } from "@/lib/format";
import { update, useData } from "@/lib/store";
import { examsForTrack, type Track } from "@/lib/yks/curriculum";
import { estimate, FORMULAS, netImpact, RANK_LIMITS, rankRange, SCORE_LABEL, scoreForRank, TRACK_SCORE, type Nets, type ScoreType } from "@/lib/yks/score";
import { answersFor, nearestNet, netOf, possibleNets, sectionsFor, type SectionDef } from "@/lib/yks/sections";
import { cn } from "@/lib/utils";

type Source = "recent" | "goal" | "custom";
type Pair = { correct: number | null; wrong: number | null };

export function RankingPage() {
  const data = useData();
  const { profile, goals } = data;
  const recent = useMemo(() => recentNets(data), [data]);
  const [track, setTrack] = useState<Track>(profile.track);
  const [nets, setNets] = useState<Nets>(recent);
  const [mode, setMode] = useState<"net" | "answers">("net");
  const [pairs, setPairs] = useState<Record<string, Pair>>({});

  const type = TRACK_SCORE[track];
  const defs = examsForTrack(track).flatMap((exam) => sectionsFor(exam, track));
  const max = Object.fromEntries(defs.map((def) => [def.key, def.max]));
  const tyt = estimate("TYT", nets, profile.diploma, profile.placedLastYear);
  const main = type === "TYT" ? tyt : estimate(type, nets, profile.diploma, profile.placedLastYear);

  const setNet = (key: string, value: number) => setNets((current) => ({ ...current, [key]: value }));
  // Net sürgüyle değiştiyse eski doğru ve yanlışlar değil, o neti veren sayılar görünür.
  const pairOf = (key: string): Pair => {
    const [net, pair] = [nets[key] ?? 0, pairs[key]];
    if (pair && netOf(pair.correct ?? 0, pair.wrong ?? 0) === net) return pair;
    return net ? answersFor(net) : { correct: null, wrong: null };
  };
  const load = (source: Exclude<Source, "custom">) => {
    setNets(source === "recent" ? recent : goals.nets);
    setPairs({});
    setMode("net");
    toast(source === "recent" ? "Son netlerinin ortalaması yüklendi" : "Hedef netlerin yüklendi");
  };

  return (
    <Page title="Sıralama" subtitle="Netlerinden puanını ve yaklaşık sıranı hesapla">
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="contents lg:flex lg:flex-col lg:gap-8">
          <div className="flex flex-col gap-3 max-lg:order-1">
            <Segmented<Track>
              label="Puan türü" value={track} onChange={setTrack}
              options={[{ value: "SAYISAL", label: "SAY" }, { value: "ESIT_AGIRLIK", label: "EA" }, { value: "SOZEL", label: "SÖZ" }, { value: "DIL", label: "DİL" }, { value: "TYT", label: "TYT" }]}
            />
            <div className="flex flex-wrap gap-2">
              {Object.keys(recent).length > 0 && <Button size="sm" variant="tinted" onClick={() => load("recent")}><Download className="size-4" aria-hidden />Son denemelerim</Button>}
              {Object.keys(goals.nets).length > 0 && <Button size="sm" variant="tinted" onClick={() => load("goal")}>Hedef netlerim</Button>}
              <Button size="sm" variant="gray" onClick={() => { setNets({}); setPairs({}); }}><RotateCcw className="size-4" aria-hidden />Temizle</Button>
            </div>
          </div>

          <Section
            title="Netler" className="max-lg:order-3"
            action={<Segmented label="Giriş biçimi" className="w-48" value={mode} onChange={setMode} options={[{ value: "net", label: "Net" }, { value: "answers", label: "Doğru, yanlış" }]} />}
          >
            <div className="flex flex-col gap-4">
              {examsForTrack(track).map((exam) => {
                const list = sectionsFor(exam, track);
                const total = list.reduce((sum, def) => sum + (nets[def.key] ?? 0), 0);
                return (
                  <Card key={exam} className="px-4 py-3">
                    <div className="flex items-baseline justify-between pb-1"><h3 className="t-headline">{exam}</h3><p className="t-sub num text-ink-2">{formatNet(Math.round(total * 100) / 100)} net</p></div>
                    {list.map((def) => mode === "net" ? (
                      <NetSlider key={def.key} def={def} value={nets[def.key] ?? 0} onChange={(value) => setNet(def.key, value)} />
                    ) : (
                      <AnswerRow
                        key={def.key} def={def} pair={pairOf(def.key)} net={nets[def.key] ?? 0}
                        onChange={(pair) => {
                          const correct = pair.correct ?? 0;
                          // Doğru artınca boş kalan sorudan fazla yanlış olamaz.
                          const wrong = pair.wrong === null ? null : Math.min(pair.wrong, def.max - correct);
                          setPairs((current) => ({ ...current, [def.key]: { ...pair, wrong } }));
                          setNet(def.key, netOf(correct, wrong ?? 0));
                        }}
                      />
                    ))}
                  </Card>
                );
              })}
            </div>
          </Section>

          <Section title="Diploma" className="max-lg:order-4">
            <Card className="rows">
              <SettingRow title="Diploma notu" detail="100 üzerinden. Puana en çok 60 ekler.">
                <DiplomaInput value={profile.diploma} onChange={(diploma) => update((current) => ({ ...current, profile: { ...current.profile, diploma } }))} />
              </SettingRow>
              <SettingRow title="Geçen yıl bir programa yerleştim" detail="Kayıt yaptırmasan da diploma katkısı yarıya iner. Özel yetenekle kayıt olan da sayılır.">
                <Switch label="Geçen yıl bir programa yerleştim" checked={profile.placedLastYear} onChange={(placedLastYear) => update((current) => ({ ...current, profile: { ...current.profile, placedLastYear } }))} />
              </SettingRow>
            </Card>
          </Section>
        </div>

        <div className="contents lg:sticky lg:top-6 lg:flex lg:flex-col lg:gap-8">
          <Card className="p-5 max-lg:order-2 sm:p-6">
            <p className="t-sub text-ink-2">Yaklaşık {SCORE_LABEL[type].toLocaleLowerCase("tr-TR").replace("tyt", "TYT")} sıralaman</p>
            <div aria-live="polite">
              {main ? (
                <>
                  <p className="num mt-1 text-[clamp(2.75rem,9vw,3.75rem)] font-bold leading-none tracking-[-0.045em]">{formatRank(main.rank)}</p>
                  <p className="t-foot mt-2 text-ink-2">
                    Puanın 5 oynarsa <span className="num">{formatRank(rankRange(main)[0])}</span> ile <span className="num">{formatRank(rankRange(main)[1])}</span> arasında olursun. Hesap 2026 YKS dağılımına göre{main.rank2025 !== null && `; aynı puan 2025'te yaklaşık ${formatRank(main.rank2025)} ederdi`}.
                  </p>
                </>
              ) : (
                <p className="t-headline mt-2">{type === "TYT" ? "Türkçe veya matematikten en az 0,5 net gir." : "Puan için TYT Türkçe veya matematikten ve en az bir alan testinden 0,5 net gerekir."}</p>
              )}
            </div>
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t-[0.5px] pt-4">
              {[
                ["Sınav puanı", main && formatScore(main.exam)],
                ["Diploma", main && (main.bonus ? `+${formatNet(main.bonus)}` : "Girilmedi")],
                ["Yerleştirme", main && (main.bonus ? formatScore(main.placement) : "Diploma gerekli")],
              ].map(([label, value]) => (
                <div key={label as string}><dt className="t-foot text-ink-2">{label}</dt><dd className="t-sub num mt-0.5 font-semibold">{value || "Yok"}</dd></div>
              ))}
            </dl>
            {type !== "TYT" && tyt && <p className="t-foot mt-4 text-ink-2">Aynı netlerle TYT: <strong className="num text-ink">{formatScore(tyt.bonus ? tyt.placement : tyt.exam)}</strong> puan, yaklaşık <strong className="num text-ink">{formatRank(tyt.rank)}</strong>.</p>}
          </Card>

          <Target type={type} rank={main?.rank ?? null} score={main ? (main.bonus ? main.placement : main.exam) : null} withDiploma={!!main?.bonus} />
          {main && <Impact type={type} nets={nets} max={max} defs={defs} />}
          {main && <Limits type={type} rank={main.rank} />}
          <p className="t-foot px-1 text-ink-2 max-lg:order-8">
            Sıralar ÖSYM&apos;nin 2026 puan dağılımından hesaplanır. ÖSYM net katsayılarını yayımlamadığı için puanlar yaklaşıktır ve gerçek sonuç, sınavın zorluğuna göre her yıl değişir.
          </p>
        </div>
      </div>
    </Page>
  );
}

function NetSlider({ def, value, onChange }: { def: SectionDef; value: number; onChange: (value: number) => void }) {
  // Sürgü yalnızca olası netlerde durur.
  const steps = possibleNets(def.max);
  const index = steps.indexOf(nearestNet(value, def.max));
  return (
    <div className="grid grid-cols-[1fr_4.75rem] items-center gap-x-4 py-1.5">
      <label htmlFor={`net-${def.key}`} className="t-sub">{def.name} <span className="t-foot text-ink-2">/ {def.max}</span></label>
      <NetInput aria-label={`${def.name} net`} className="row-span-2 h-11 px-1 text-center font-semibold" value={value} questions={def.max} onChange={(next) => onChange(next ?? 0)} />
      <input
        id={`net-${def.key}`} type="range" className="slider" min={0} max={steps.length - 1} step={1} value={index}
        aria-valuetext={`${formatNet(value)} net`} style={{ "--value": `${(index / (steps.length - 1)) * 100}%` } as React.CSSProperties}
        onChange={(event) => onChange(steps[Number(event.target.value)])}
      />
    </div>
  );
}

function AnswerRow({ def, pair, net, onChange }: { def: SectionDef; pair: Pair; net: number; onChange: (pair: Pair) => void }) {
  const blank = def.max - (pair.correct ?? 0) - (pair.wrong ?? 0);
  return (
    <div className="flex min-h-13 items-center gap-2 py-1">
      <div className="min-w-0 flex-1">
        <p className="t-sub truncate">{def.name}</p>
        <p className="t-cap num text-ink-2">{def.max} soru, {blank} boş</p>
      </div>
      <NumberInput aria-label={`${def.name} doğru`} placeholder="D" className="w-14 px-1 text-center" max={def.max} value={pair.correct} onChange={(correct) => onChange({ ...pair, correct })} />
      <NumberInput aria-label={`${def.name} yanlış`} placeholder="Y" className="w-14 px-1 text-center" max={def.max - (pair.correct ?? 0)} value={pair.wrong} onChange={(wrong) => onChange({ ...pair, wrong })} />
      <output className="t-headline num w-13 text-right">{formatNet(net)}</output>
    </div>
  );
}

function Target({ type, rank, score, withDiploma }: { type: ScoreType; rank: number | null; score: number | null; withDiploma: boolean }) {
  const { goals } = useData();
  const need = goals.rank ? scoreForRank(type, goals.rank, withDiploma ? "placement2026" : "exam2026") : null;
  const gap = need !== null && score !== null ? Math.round((need - score) * 100) / 100 : null;
  return (
    <Section title="Hedef sıran" className="max-lg:order-5">
      <Card>
        <SettingRow title="Hedeflediğin sıra">
          <NumberInput
            aria-label="Hedef sıra" className="w-32 text-center" max={3_000_000} placeholder="Örn. 50000" value={goals.rank}
            onChange={(value) => update((current) => ({ ...current, goals: { ...current.goals, rank: value || null } }))}
          />
        </SettingRow>
        {need !== null && (
          <p className="t-sub px-4 pb-4">
            Yaklaşık <strong className="num">{formatScore(need)}</strong> {withDiploma ? "yerleştirme" : "sınav"} puanı gerekir.{" "}
            {gap === null || rank === null ? "" : gap <= 0
              ? <span className="font-medium text-good">Bu netlerle hedefinin önündesin.</span>
              : <span>Şu an <strong className="num">{formatScore(gap)}</strong> puan eksiğin var.</span>}
          </p>
        )}
      </Card>
    </Section>
  );
}

function Impact({ type, nets, max, defs }: { type: ScoreType; nets: Nets; max: Record<string, number>; defs: SectionDef[] }) {
  const { profile } = useData();
  const list = netImpact(type, nets, max, profile.diploma, profile.placedLastYear).slice(0, 5);
  if (!list.length) return null;
  const top = Math.max(...Object.values(FORMULAS[type].perNet));
  return (
    <Section title="Bir netin değeri" detail="En çok kazandıran dersler" className="max-lg:order-6">
      <Card className="rows">
        {list.map((item) => {
          const def = defs.find((section) => section.key === item.key);
          return (
            <div key={item.key} className="px-4 py-2.5">
              <div className="flex justify-between gap-3">
                <p className="t-sub font-medium">{def?.exam} {def?.short}</p>
                <p className="t-sub num text-ink-2">+{formatNet(item.points)} puan, <strong className="font-semibold text-ink">~{formatInt(item.places)} sıra</strong></p>
              </div>
              <Bar className="mt-1.5" value={(item.points / top) * 100} />
            </div>
          );
        })}
      </Card>
    </Section>
  );
}

function Limits({ type, rank }: { type: ScoreType; rank: number }) {
  const list = RANK_LIMITS.filter((item) => item.type === type);
  if (!list.length) return null;
  return (
    <Section title="Başarı sırası şartları" detail="2026 kılavuzuna göre; 2027 için değişebilir" className="max-lg:order-7">
      <Card className="rows">
        {list.map((item) => {
          const ok = rank <= item.rank;
          return (
            <div key={item.name} className="flex min-h-12 items-center gap-3 px-4 py-2">
              <span className={cn("grid size-6 place-items-center rounded-full", ok ? "bg-good-soft text-good" : "bg-fill text-ink-2")}>
                {ok ? <Check className="size-3.5" strokeWidth={3} aria-label="Karşılıyor" /> : <X className="size-3.5" strokeWidth={3} aria-label="Karşılamıyor" />}
              </span>
              <div className="min-w-0 flex-1"><p className="t-sub font-medium">{item.name}</p>{item.note && <p className="t-foot text-ink-2">{item.note}</p>}</div>
              <p className="t-sub num text-ink-2">ilk {formatInt(item.rank)}</p>
            </div>
          );
        })}
      </Card>
    </Section>
  );
}
