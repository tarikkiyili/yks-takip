"use client";

import { Page } from "@/components/shell/page";
import { LinkButton } from "@/components/ui/button";
import { Field, Input, NetInput, NumberInput, SettingRow, Stepper } from "@/components/ui/fields";
import { Bar, Card, Section } from "@/components/ui/surface";
import { addDays, diffDays, weekStart } from "@/lib/dates";
import { goalTotal, recentNets } from "@/lib/exams";
import { formatInt, formatMinutes, formatNet, formatRank, percent } from "@/lib/format";
import { dayStats, trackEstimate } from "@/lib/stats";
import { update, useData, useToday } from "@/lib/store";
import type { Goals } from "@/lib/store/types";
import { examsForTrack } from "@/lib/yks/curriculum";
import { sectionsFor } from "@/lib/yks/sections";

const setGoals = (change: Partial<Goals>) => update((data) => ({ ...data, goals: { ...data.goals, ...change } }));

export function GoalsPage() {
  const data = useData();
  const today = useToday();
  const { goals, profile } = data;
  const recent = recentNets(data);
  const now = trackEstimate(data, recent);
  const planned = trackEstimate(data, goals.nets);
  const from = weekStart(today);
  const week = dayStats(data, from, addDays(from, 6));
  const minutes = week.reduce((sum, day) => sum + day.minutes, 0);
  const questions = week.reduce((sum, day) => sum + day.questions, 0);
  const left = diffDays(today, profile.examDay);

  return (
    <Page title="Hedefler" subtitle={left > 0 ? `Hedefine ulaşmak için ${left} günün var` : undefined}>
      <div className="flex flex-col gap-8">
        <Card className="grid grid-cols-1 gap-6 p-5 sm:p-6 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Field label="Hedef üniversite">{(props) => <Input {...props} maxLength={120} placeholder="Örn. Boğaziçi Üniversitesi" value={goals.university} onChange={(event) => setGoals({ university: event.target.value })} />}</Field>
            <Field label="Hedef bölüm">{(props) => <Input {...props} maxLength={120} placeholder="Örn. Bilgisayar mühendisliği" value={goals.department} onChange={(event) => setGoals({ department: event.target.value })} />}</Field>
            <Field label="Bölümün geçen yılki sırası" hint="YÖK Atlas'ta bölümün başarı sırası olarak geçer.">{(props) => <NumberInput {...props} max={3_000_000} placeholder="Örn. 25000" value={goals.rank} onChange={(rank) => setGoals({ rank: rank || null })} />}</Field>
          </div>
          <div className="flex flex-col justify-center gap-4 md:border-l-[0.5px] md:pl-6">
            {[
              ["Şu anki netlerinle", now?.rank], ["Hedef netlerinle", planned?.rank], ["Hedef bölüm", goals.rank],
            ].map(([label, rank]) => (
              <div key={label} className="flex items-baseline justify-between gap-4">
                <p className="t-sub text-ink-2">{label}</p>
                <p className="t-title num">{rank ? formatRank(rank as number) : "Yok"}</p>
              </div>
            ))}
            {goals.rank && planned && (
              <p className={planned.rank <= goals.rank ? "t-sub font-medium text-good" : "t-sub font-medium text-warn"}>
                {planned.rank <= goals.rank ? "Hedef netlerin bu bölüme yetiyor." : "Hedef netlerini biraz yükseltmen gerekiyor."}
              </p>
            )}
            {!planned && <p className="t-foot text-ink-2">Hedef netlerinle sıranı görmek için aşağıdaki bütün testlere bir hedef yaz.</p>}
            <LinkButton href="/siralama" variant="tinted">Sıralama hesapla</LinkButton>
          </div>
        </Card>

        <Section title="Bu hafta" detail="Günlük hedeflerinin yedi katı üzerinden">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Card className="p-4">
              <div className="flex items-center justify-between gap-3"><p className="t-headline">Çalışma</p><p className="t-foot num text-ink-2">{formatMinutes(minutes)} / {formatMinutes(goals.dailyMinutes * 7)}</p></div>
              <Bar className="my-3 h-2" value={percent(minutes, goals.dailyMinutes * 7)} label="Haftalık çalışma hedefi" />
              <div className="flex items-center justify-between"><p className="t-foot text-ink-2">Günlük hedef</p><Stepper label="Günlük çalışma hedefi" value={goals.dailyMinutes} onChange={(dailyMinutes) => setGoals({ dailyMinutes })} min={30} max={960} step={30} format={formatMinutes} /></div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between gap-3"><p className="t-headline">Soru</p><p className="t-foot num text-ink-2">{formatInt(questions)} / {formatInt(goals.dailyQuestions * 7)}</p></div>
              <Bar className="my-3 h-2" color="var(--ring-question)" value={percent(questions, goals.dailyQuestions * 7)} label="Haftalık soru hedefi" />
              <div className="flex items-center justify-between"><p className="t-foot text-ink-2">Günlük hedef</p><Stepper label="Günlük soru hedefi" value={goals.dailyQuestions} onChange={(dailyQuestions) => setGoals({ dailyQuestions })} min={0} max={1000} step={20} /></div>
            </Card>
          </div>
        </Section>

        <Section title="Net hedeflerin" detail="Karşılaştırma, her testteki son üç sonucunun ortalamasıyla yapılır.">
          <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
            {examsForTrack(profile.track).map((exam) => {
              const list = sectionsFor(exam, profile.track);
              const sum = (nets: Record<string, number>) => formatNet(Math.round(list.reduce((all, def) => all + (nets[def.key] ?? 0), 0) * 100) / 100);
              return (
                <Card key={exam} className="rows">
                  <div className="flex items-baseline justify-between px-4 py-3"><h3 className="t-headline">{exam}</h3><p className="t-foot num text-ink-2">{list.some((def) => recent[def.key] !== undefined) && `şimdi ${sum(recent)}, `}hedef {goalTotal(goals.nets, exam, profile.track) === null ? "eksik" : sum(goals.nets)}</p></div>
                  {list.map((def) => {
                    const goal = goals.nets[def.key] ?? null;
                    const current = recent[def.key];
                    return (
                      <SettingRow key={def.key} title={def.name} detail={current === undefined ? "Henüz deneme yok" : `Şimdi ${formatNet(current)} net${goal ? (current >= goal ? ", hedefe ulaştın" : `, ${formatNet(Math.round((goal - current) * 100) / 100)} eksik`) : ""}`}>
                        <NetInput
                          aria-label={`${def.name} hedef net`} className="w-20 px-1 text-center font-semibold" questions={def.max} placeholder={`/${def.max}`} value={goal}
                          onChange={(value) => {
                            const nets = { ...goals.nets };
                            if (value === null) delete nets[def.key];
                            else nets[def.key] = value;
                            setGoals({ nets });
                          }}
                        />
                      </SettingRow>
                    );
                  })}
                </Card>
              );
            })}
          </div>
        </Section>
      </div>
    </Page>
  );
}
