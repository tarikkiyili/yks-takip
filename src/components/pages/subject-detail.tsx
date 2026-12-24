"use client";

import { CircleCheckBig, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { subjectName } from "@/components/shared/subject";
import { Page } from "@/components/shell/page";
import { CheckCircle, SearchInput, Segmented } from "@/components/ui/fields";
import { Bar, Card, Empty, Stat } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { setMastery, setTopicDone, topicState } from "@/lib/actions";
import { relativeDay, shortDay } from "@/lib/dates";
import { weakTopicCounts } from "@/lib/exams";
import { formatNet, percent } from "@/lib/format";
import { questionsBySubject, subjectProgress } from "@/lib/stats";
import { update, useData, useToday } from "@/lib/store";
import { getSubject, type Topic } from "@/lib/yks/curriculum";
import { cn } from "@/lib/utils";

type Filter = "all" | "todo" | "done";
const LEVELS = ["", "Çok kolay", "Kolay", "Orta", "Zor", "Çok zor"];

export function SubjectDetailPage({ subjectId }: { subjectId: string }) {
  const subject = getSubject(subjectId)!;
  const data = useData();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const progress = subjectProgress(data, subject);
  const questions = questionsBySubject(data.questions).find((row) => row.subjectId === subjectId);
  const weak = useMemo(() => new Map(weakTopicCounts(data.exams).map((item) => [item.topicId, item.count])), [data.exams]);
  const byTopic = useMemo(() => {
    const map = new Map<string, { total: number; correct: number }>();
    for (const log of data.questions) {
      if (!log.topicId) continue;
      const row = map.get(log.topicId) ?? { total: 0, correct: 0 };
      map.set(log.topicId, { total: row.total + log.correct + log.wrong + log.blank, correct: row.correct + log.correct });
    }
    return map;
  }, [data.questions]);
  const needle = query.trim().toLocaleLowerCase("tr-TR");
  const list = subject.topics.filter((topic) => {
    const done = topicState(data, topic.id).done;
    return (filter === "all" || (filter === "done") === done) && topic.name.toLocaleLowerCase("tr-TR").includes(needle);
  });
  const next = subject.topics.find((topic) => !topicState(data, topic.id).done);

  return (
    <Page title={subjectName(subjectId)} subtitle={next ? `Sıradaki konu: ${next.name}` : "Bütün konular bitti"} back={{ href: "/dersler", label: "Dersler" }}>
      <div className="flex flex-col gap-6">
        <Card className="overflow-hidden">
          <div className="px-4 pt-4"><Bar value={progress.percent} label="Ders ilerlemesi" className="h-2" /></div>
          <div className="grid grid-cols-2 sm:grid-cols-4">
            <Stat label="Biten konu" value={`${progress.done}/${progress.total}`} detail={`%${progress.percent}`} />
            <Stat label="Hâkimiyet" value={progress.mastery ? formatNet(Math.round(progress.mastery * 10) / 10) : "Yok"} detail={progress.mastery ? "5 üzerinden" : "Yıldızlarla puanla"} />
            <Stat label="Çözülen soru" value={questions?.total ?? 0} detail={questions ? `%${questions.accuracy} doğru` : "Henüz kayıt yok"} />
            <Stat label="Açık yanlış" value={data.mistakes.filter((item) => item.subjectId === subjectId && !item.solved).length} detail="Yanlış defterinde" />
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_20rem]">
          <SearchInput value={query} onChange={setQuery} placeholder="Konu ara" />
          <Segmented
            label="Konu durumu" value={filter} onChange={setFilter} className="self-center"
            options={[{ value: "all", label: "Tümü" }, { value: "todo", label: "Kalan" }, { value: "done", label: "Biten" }]}
          />
        </div>

        <Card>
          {list.length ? (
            <ul className="rows [--row-inset:3.25rem]">
              {list.map((topic) => <TopicRow key={topic.id} topic={topic} misses={weak.get(topic.id) ?? 0} solved={byTopic.get(topic.id)} />)}
            </ul>
          ) : (
            <Empty
              icon={CircleCheckBig} title={filter === "todo" && !needle ? "Kalan konu yok" : "Konu bulunamadı"}
              detail={filter === "todo" && !needle ? "Şimdi tekrar ve soru çözümü zamanı." : "Aramayı veya filtreyi değiştir."}
            />
          )}
        </Card>
      </div>
    </Page>
  );
}

function TopicRow({ topic, misses, solved }: { topic: Topic; misses: number; solved?: { total: number; correct: number } }) {
  const data = useData();
  const today = useToday();
  const state = topicState(data, topic.id);
  const review = state.review?.next;
  const notes = [
    LEVELS[topic.level],
    state.doneAt && `${shortDay(state.doneAt)} bitti`,
    review && `tekrar: ${review < today ? "gecikti" : relativeDay(review, today).toLocaleLowerCase("tr-TR")}`,
    solved && `${solved.total} soru, %${percent(solved.correct, solved.total)} doğru`,
    misses > 0 && `denemelerde ${misses} kez eksik`,
  ].filter(Boolean);
  return (
    <li className="flex flex-wrap items-center gap-x-3 px-4 py-2.5">
      <CheckCircle
        checked={state.done} label={`${topic.name} bitti`}
        onChange={(done) => {
          const before = data;
          update((current) => setTopicDone(current, topic.id, done, today));
          if (!done && (state.mastery || state.review)) {
            toast("Konu yeniden açıldı", () =>
              update((current) => ({ ...current, topics: before.topics, plans: before.plans, calendar: before.calendar })),
            );
          }
        }}
      />
      <div className="min-w-0 flex-1 basis-52 py-1">
        <p className={cn("t-sub font-medium", state.done && "text-ink-2")}>{topic.name}</p>
        <p className="t-foot text-ink-2">{notes.join(", ")}</p>
      </div>
      <Stars value={state.mastery} label={topic.name} onChange={(value) => {
        const before = data;
        update((current) => setMastery(current, topic.id, value, today));
        // Yıldız vermek konuyu da bitirir; yanlışlıkla dokunan geri alabilsin.
        if (value !== null && !state.done) toast(`${topic.name} bitti olarak işaretlendi`, () => update((current) => ({ ...current, topics: before.topics, plans: before.plans, calendar: before.calendar })));
      }} />
    </li>
  );
}

function Stars({ value, label, onChange }: { value: number | null; label: string; onChange: (value: number | null) => void }) {
  return (
    <div className="-mr-1.5 ml-8 flex sm:ml-0" role="group" aria-label={`${label} hâkimiyeti`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star} type="button" aria-label={`${star} yıldız`} aria-pressed={value === star}
          onClick={() => onChange(value === star ? null : star)}
          className="press grid h-10 w-8 place-items-center touch:h-11 touch:w-9"
        >
          <Star
            className={cn("size-[1.125rem]", value && star <= value ? "text-(--ring-question)" : "text-ink-3/60")}
            fill={value && star <= value ? "currentColor" : "none"} strokeWidth={1.8} aria-hidden
          />
        </button>
      ))}
    </div>
  );
}
