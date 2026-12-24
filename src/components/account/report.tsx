"use client";

import { Link2Off } from "lucide-react";
import { useEffect, useState } from "react";
import { SubjectMark, subjectName } from "@/components/shared/subject";
import { Page } from "@/components/shell/page";
import { BarChart } from "@/components/ui/charts";
import { Bar, Card, Empty, Section, Stat, StatGrid } from "@/components/ui/surface";
import { diffDays, fullDay, shortDay } from "@/lib/dates";
import { formatInt, formatMinutes, formatNet, percent } from "@/lib/format";
import type { Summary } from "@/lib/server/api";

/** Koç veya ailenin açtığı salt okunur özet. */
export function SharedReport() {
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const token = new URLSearchParams(location.search).get("k") ?? "";
    fetch(`/api/ozet/?k=${encodeURIComponent(token)}`)
      .then(async (response) => {
        const value = await response.json();
        if (response.ok) setData(value as Summary);
        else setError((value as { error?: string }).error ?? "Özet açılamadı.");
      })
      .catch(() => setError("İnternet bağlantını kontrol et."));
  }, []);

  if (error) return <Page title="Çalışma özeti"><Card><Empty icon={Link2Off} title="Özet açılamadı" detail={error} /></Card></Page>;
  if (!data) return <Page title="Çalışma özeti" subtitle="Getiriliyor"><div className="h-64 rounded-card bg-card" role="status" aria-label="Yükleniyor" /></Page>;
  const week = data.days.slice(-7);
  const sum = (key: "minutes" | "questions" | "correct") => week.reduce((all, day) => all + day[key], 0);
  const left = diffDays(data.today, data.examDay);
  return (
    <Page title={data.name ? `${data.name}, çalışma özeti` : "Çalışma özeti"} subtitle={`${fullDay(data.today)}${left > 0 ? `. Sınava ${left} gün` : ""}`}>
      <div className="flex flex-col gap-8">
        <StatGrid className="grid-cols-2 sm:grid-cols-4">
          <Stat label="Son 7 gün" value={formatMinutes(sum("minutes"))} detail={`Hedef günde ${formatMinutes(data.goals.minutes)}`} />
          <Stat label="Çözülen soru" value={formatInt(sum("questions"))} detail={sum("questions") ? `%${percent(sum("correct"), sum("questions"))} doğru` : "Son 7 gün"} />
          <Stat label="Seri" value={`${data.streak} gün`} />
          <Stat label="Biten konu" value={`%${data.progress.percent}`} detail={`${data.progress.done}/${data.progress.total}`} />
        </StatGrid>
        <Section title="Son 14 gün">
          <Card className="p-4"><BarChart points={data.days.map((day) => ({ id: day.day, label: shortDay(day.day), value: day.minutes }))} label="Günlük çalışma süresi" format={formatMinutes} /></Card>
        </Section>
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
          <Section title="Denemeler">
            <Card>
              {data.exams.length ? (
                <ul className="rows">
                  {data.exams.map((exam) => (
                    <li key={exam.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0"><p className="t-sub truncate font-medium">{exam.name}</p><p className="t-foot text-ink-2">{exam.exam}, {shortDay(exam.day)}</p></div>
                      <p className="t-headline num shrink-0">{formatNet(exam.net)} net</p>
                    </li>
                  ))}
                </ul>
              ) : <p className="t-sub px-4 py-6 text-ink-2">Henüz deneme yok.</p>}
            </Card>
          </Section>
          <Section title="Dersler">
            <Card>
              <ul className="rows">
                {data.subjects.map((row) => (
                  <li key={row.id} className="flex items-center gap-3 px-4 py-3">
                    <SubjectMark id={row.id} />
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-3"><p className="t-sub truncate font-medium">{subjectName(row.id)}</p><p className="t-foot num shrink-0 text-ink-2">{row.done}/{row.total}</p></div>
                      <Bar className="mt-1.5 h-1.5" value={row.percent} label={`${subjectName(row.id)} ilerlemesi`} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </Section>
        </div>
      </div>
    </Page>
  );
}
