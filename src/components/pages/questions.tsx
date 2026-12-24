"use client";

import { Hash, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { QuestionSheet } from "@/components/shared/question-form";
import { SubjectMark, subjectName } from "@/components/shared/subject";
import { useOpenParam } from "@/components/shared/use-param";
import { Page } from "@/components/shell/page";
import { Button, IconButton } from "@/components/ui/button";
import { BarChart } from "@/components/ui/charts";
import { Segmented } from "@/components/ui/fields";
import { Bar, Card, Empty, Section, Stat, StatGrid } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { addDays, formatDay, longDay, relativeDay } from "@/lib/dates";
import { formatInt, formatNet, percent } from "@/lib/format";
import { dayStats, questionsBySubject } from "@/lib/stats";
import { removeWithUndo, useData, useToday } from "@/lib/store";
import type { QuestionLog } from "@/lib/store/types";
import { getTopic } from "@/lib/yks/curriculum";
import { netOf } from "@/lib/yks/sections";

type Range = "7" | "30" | "all";

export function QuestionsPage() {
  const data = useData();
  const today = useToday();
  const [adding, setAdding] = useOpenParam("yeni");
  const [editing, setEditing] = useState<QuestionLog | null>(null);
  const [range, setRange] = useState<Range>("30");
  const [limit, setLimit] = useState(10);

  const logs = useMemo(() => {
    const from = range === "all" ? "" : addDays(today, 1 - Number(range));
    return data.questions.filter((item) => item.day >= from);
  }, [data.questions, range, today]);
  const rows = questionsBySubject(logs);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const correct = rows.reduce((sum, row) => sum + row.correct, 0);
  const wrong = rows.reduce((sum, row) => sum + row.wrong, 0);
  const days = dayStats(data, addDays(today, -13), today);
  const count = days.at(-1)!.questions;
  const goal = data.goals.dailyQuestions;
  const recent = [...data.questions].sort((a, b) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt);
  const activeDayCount = new Set(logs.map((item) => item.day)).size;

  return (
    <Page
      title="Sorular"
      subtitle={goal ? (count >= goal ? `Bugünkü hedefini geçtin: ${count} soru` : `Bugün ${count} soru, hedefe ${goal - count} kaldı`) : `Bugün ${count} soru`}
      action={<Button onClick={() => setAdding(true)}><Plus className="size-4.5" aria-hidden />Soru ekle</Button>}
    >
      {data.questions.length === 0 ? (
        <Card>
          <Empty
            icon={Hash} title="Çözdüğün soruları say" detail="Ders ders doğru, yanlış ve boşlarını gir; hangi derste ne kadar başarılı olduğunu gör."
            action={<Button onClick={() => setAdding(true)}>İlk kaydı ekle</Button>}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-8">
          <Section title="Son 14 gün" detail="Denemelerde çözdüklerin dahil">
            <Card className="p-4 sm:p-5">
              <BarChart
                label="Günlük soru sayısı" format={(value) => `${formatInt(value)} soru`} goal={goal || undefined} highlight={today}
                points={days.map((day) => ({ id: day.day, label: formatDay(day.day, { day: "numeric" }), detail: longDay(day.day), value: day.questions }))}
              />
            </Card>
          </Section>

          <Section
            title="Dersler"
            action={<Segmented<Range> label="Dönem" className="w-56" value={range} onChange={setRange} options={[{ value: "7", label: "7 gün" }, { value: "30", label: "30 gün" }, { value: "all", label: "Tümü" }]} />}
          >
            <div className="flex flex-col gap-3">
              <StatGrid className="grid-cols-2 sm:grid-cols-4">
                <Stat label="Toplam soru" value={formatInt(total)} />
                <Stat label="Başarı" value={`%${percent(correct, total)}`} />
                <Stat label="Net" value={formatNet(netOf(correct, wrong))} />
                <Stat label="Günlük ortalama" value={activeDayCount ? formatInt(total / activeDayCount) : 0} detail="çalışılan günlerde" />
              </StatGrid>
              <Card>
                {rows.length ? (
                  <ul className="rows [--row-inset:4rem]">
                    {rows.map((row) => (
                      <li key={row.subjectId} className="flex items-center gap-3 px-4 py-3">
                        <SubjectMark id={row.subjectId} />
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between gap-3">
                            <p className="t-sub truncate font-medium">{subjectName(row.subjectId)}</p>
                            <p className="t-sub num font-semibold">%{row.accuracy}</p>
                          </div>
                          <Bar className="my-1.5" value={row.accuracy} />
                          <p className="t-foot num text-ink-2">{formatInt(row.total)} soru: {row.correct} doğru, {row.wrong} yanlış, {row.blank} boş</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : <p className="t-sub px-4 py-5 text-ink-2">Bu dönemde kayıt yok.</p>}
              </Card>
            </div>
          </Section>

          <Section title="Kayıtlar">
            <Card>
              <ul className="rows [--row-inset:4rem]">
                {recent.slice(0, limit).map((item) => {
                  const sum = item.correct + item.wrong + item.blank;
                  return (
                    <li key={item.id} className="flex items-center gap-3 py-2.5 pl-4 pr-2">
                      <SubjectMark id={item.subjectId} />
                      <div className="min-w-0 flex-1">
                        <p className="t-sub font-medium">{getTopic(item.topicId)?.name ?? subjectName(item.subjectId)}</p>
                        <p className="t-foot num text-ink-2">{relativeDay(item.day, today)}, {sum} soru, %{percent(item.correct, sum)}</p>
                      </div>
                      <IconButton label="Kaydı düzenle" variant="plain" className="text-ink-3" onClick={() => setEditing(item)}><Pencil /></IconButton>
                      <IconButton label="Kaydı sil" variant="plain" className="-ml-2 text-ink-3" onClick={() => toast("Kayıt silindi", removeWithUndo("questions", item.id))}><Trash2 /></IconButton>
                    </li>
                  );
                })}
              </ul>
              {recent.length > limit && <button type="button" className="press-row t-sub w-full py-3 font-medium text-accent-ink shadow-[0_-0.5px_0_var(--line)]" onClick={() => setLimit(limit + 30)}>Daha fazla göster</button>}
            </Card>
          </Section>
        </div>
      )}
      <QuestionSheet open={adding || !!editing} initial={editing} onClose={() => { setAdding(false); setEditing(null); }} />
    </Page>
  );
}
