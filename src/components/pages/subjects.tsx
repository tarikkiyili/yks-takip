"use client";

import Link from "next/link";
import { BookOpen, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { SubjectMark, subjectName } from "@/components/shared/subject";
import { Page } from "@/components/shell/page";
import { SearchInput, Segmented } from "@/components/ui/fields";
import { Bar, Card, Empty, IconTile, RowLink, Section, Stat, StatGrid } from "@/components/ui/surface";
import { allProgress, priorities, sumProgress, type SubjectProgress } from "@/lib/stats";
import { useData } from "@/lib/store";
import { subjectsForTrack } from "@/lib/yks/curriculum";
import { Target } from "lucide-react";

type Sort = "order" | "low" | "high";

export function SubjectsPage() {
  const data = useData();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("order");
  const rows = useMemo(() => allProgress(data), [data]);
  const total = sumProgress(rows);
  const focus = useMemo(() => priorities(data)[0], [data]);

  const needle = query.trim().toLocaleLowerCase("tr-TR");
  const topics = useMemo(
    () => needle.length < 2 ? [] : subjectsForTrack(data.profile.track)
      .flatMap((subject) => subject.topics)
      .filter((topic) => topic.name.toLocaleLowerCase("tr-TR").includes(needle))
      .slice(0, 30),
    [needle, data.profile.track],
  );
  const sorted = sort === "order" ? rows
    : [...rows].sort((a, b) => (sort === "low" ? a.percent - b.percent : b.percent - a.percent));

  return (
    <Page title="Dersler" subtitle={`${total.total} konunun ${total.done} tanesi bitti`}>
      <div className="flex flex-col gap-8">
        <StatGrid className="grid-cols-2 sm:grid-cols-4">
          <Stat label="Genel ilerleme" value={`%${total.percent}`} />
          <Stat label="Kalan konu" value={total.total - total.done} />
          <Stat label="Biten ders" value={`${rows.filter((row) => row.done === row.total).length}/${rows.length}`} />
          <Stat label="Başlanmamış ders" value={rows.filter((row) => row.done === 0).length} />
        </StatGrid>

        {focus && (
          <Card className="overflow-hidden">
            <RowLink
              href={`/dersler/${focus.subject.id}`} leading={<IconTile icon={Target} />}
              title={`Öncelikli ders: ${subjectName(focus.subject.id)}`} detail={focus.reasons.join(", ")}
            />
          </Card>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_20rem]">
          <SearchInput value={query} onChange={setQuery} placeholder="Bütün konularda ara" />
          <Segmented
            label="Sıralama" value={sort} onChange={setSort} className="self-center"
            options={[{ value: "order", label: "Sınav sırası" }, { value: "low", label: "En az" }, { value: "high", label: "En çok" }]}
          />
        </div>

        {needle.length >= 2 ? (
          <Section title="Bulunan konular">
            <Card className="rows overflow-hidden [--row-inset:4rem]">
              {topics.length ? topics.map((topic) => (
                <RowLink
                  key={topic.id} href={`/dersler/${topic.subjectId}`} leading={<SubjectMark id={topic.subjectId} />}
                  title={topic.name} detail={`${subjectName(topic.subjectId)}, ${data.topics[topic.id]?.done ? "bitti" : "bitmedi"}`}
                />
              )) : <Empty icon={BookOpen} title="Konu bulunamadı" detail="Daha kısa bir kelimeyle aramayı dene." />}
            </Card>
          </Section>
        ) : (
          (["TYT", "AYT", "YDT"] as const).map((exam) => {
            const list = sorted.filter((row) => row.subject.exam === exam);
            if (!list.length) return null;
            const part = sumProgress(list);
            return (
              <Section key={exam} title={exam} detail={`${part.done}/${part.total} konu, %${part.percent}`}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {list.map((row) => <SubjectCard key={row.subject.id} row={row} />)}
                </div>
              </Section>
            );
          })
        )}
      </div>
    </Page>
  );
}

function SubjectCard({ row }: { row: SubjectProgress }) {
  return (
    <Link href={`/dersler/${row.subject.id}`} className="press flex items-center gap-3.5 rounded-card bg-card p-4">
      <SubjectMark id={row.subject.id} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="t-headline truncate">{row.subject.name}</h3>
          <span className="t-foot num text-ink-2">{row.done}/{row.total}</span>
        </div>
        <Bar className="mt-2.5" value={row.percent} label={`${row.subject.name} ilerlemesi`} />
      </div>
      <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}
