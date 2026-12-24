"use client";

import { CheckCircle2, RefreshCw } from "lucide-react";
import { useMemo } from "react";
import { SubjectMark, subjectName } from "@/components/shared/subject";
import { Page } from "@/components/shell/page";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, Empty, Section, Stat, StatGrid } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { reviewTopic } from "@/lib/actions";
import { addDays, diffDays, relativeDay } from "@/lib/dates";
import { REVIEW_STEPS, reviewQueue, reviewsPerDay, spreadReviews, unplannedReviews, type Recall, type ReviewItem } from "@/lib/review";
import { getData, update, useData, useToday } from "@/lib/store";
import { subjectsForTrack } from "@/lib/yks/curriculum";

export function ReviewPage() {
  const data = useData();
  const today = useToday();
  const queue = useMemo(() => reviewQueue(data), [data]);
  const due = queue.filter((item) => item.review.next <= today);
  const later = queue.filter((item) => item.review.next > today);
  const upcoming = later.filter((item) => item.review.next <= addDays(today, 14));
  const without = unplannedReviews(data);
  const settled = subjectsForTrack(data.profile.track).flatMap((subject) => subject.topics)
    .filter((topic) => data.topics[topic.id]?.review?.next === null).length;
  const byDay = new Map<string, ReviewItem[]>();
  for (const item of upcoming) byDay.set(item.review.next, [...(byDay.get(item.review.next) ?? []), item]);

  return (
    <Page title="Tekrar" subtitle={due.length ? `Bugün ${due.length} konuyu tazele` : "Bugünlük tekrarın yok"}>
      <div className="flex flex-col gap-8">
        <StatGrid className="grid-cols-3">
          <Stat label="Bugün" value={due.length} />
          <Stat label="Önümüzdeki 7 gün" value={later.filter((item) => item.review.next <= addDays(today, 7)).length} />
          <Stat label="Tamamlanan" value={settled} />
        </StatGrid>

        <Section title="Sırası gelenler" detail="Önce konuyu aklından anlat, sonra ne kadar hatırladığını seç.">
          <Card>
            {due.length ? (
              <ul className="rows [--row-inset:4rem]">{due.map((item) => <DueRow key={item.topicId} item={item} />)}</ul>
            ) : (
              <Empty
                icon={CheckCircle2} title={queue.length ? "Hepsi tamam" : "Tekrar sıran boş"}
                detail={queue.length
                  ? `Sıradaki tekrar: ${relativeDay(later[0].review.next, today).toLocaleLowerCase("tr-TR")}.`
                  : `Bitirdiğin her konu ${REVIEW_STEPS.join(", ")} gün aralıklarla buraya gelir. Sınav yaklaştıkça aralıklar kısalır.`}
                action={!queue.length && <LinkButton href="/dersler" variant="tinted">Biten konuları işaretle</LinkButton>}
              />
            )}
          </Card>
        </Section>

        {without > 0 && (
          <Card className="flex flex-wrap items-center gap-4 p-4">
            <RefreshCw className="size-6 text-accent-ink" aria-hidden />
            <div className="min-w-0 flex-1 basis-60">
              <p className="t-headline">{without} biten konunun tekrar planı yok</p>
              <p className="t-foot text-ink-2">Günde {reviewsPerDay(data, today)} konu olacak şekilde önündeki günlere yayılır.</p>
            </div>
            <Button variant="tinted" onClick={() => update((current) => spreadReviews(current, today))}>Sıraya ekle</Button>
          </Card>
        )}

        {byDay.size > 0 && (
          <Section title="Yaklaşanlar">
            <Card className="rows">
              {[...byDay].map(([day, items]) => (
                <div key={day} className="flex gap-4 px-4 py-3">
                  <p className="t-sub w-24 shrink-0 font-medium">{relativeDay(day, today)}</p>
                  <p className="t-sub min-w-0 text-ink-2">{items.map((item) => item.name).join(", ")}</p>
                </div>
              ))}
            </Card>
          </Section>
        )}
      </div>
    </Page>
  );
}

const ANSWERS: Array<{ value: Recall; label: string; className: string }> = [
  { value: "forgot", label: "Unuttum", className: "bg-bad-soft text-bad" },
  { value: "hard", label: "Zorlandım", className: "bg-warn-soft text-warn" },
  { value: "good", label: "Hatırladım", className: "bg-good-soft text-good" },
];

function DueRow({ item }: { item: ReviewItem }) {
  const today = useToday();
  const late = diffDays(item.review.next, today);
  const answer = (recall: Recall) => {
    const before = getData().topics[item.topicId];
    update((data) => reviewTopic(data, item.topicId, recall, today));
    const next = getData().topics[item.topicId].review?.next;
    toast(
      next ? `Yeniden: ${relativeDay(next, today).toLocaleLowerCase("tr-TR")}` : "Bu konunun tekrarları bitti",
      () => update((data) => ({ ...data, topics: { ...data.topics, [item.topicId]: before } })),
    );
  };
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <SubjectMark id={item.subjectId} />
      <div className="min-w-0 flex-1 basis-48">
        <p className="t-sub font-medium">{item.name}</p>
        <p className="t-foot text-ink-2">
          {subjectName(item.subjectId)}, {Math.min(item.review.stage + 1, REVIEW_STEPS.length)}. tekrar{late > 0 && `, ${late} gün gecikti`}
        </p>
      </div>
      <div className="grid w-full grid-cols-3 gap-2 sm:w-auto" role="group" aria-label={`${item.name} için hatırlama durumu`}>
        {ANSWERS.map((option) => (
          <Button key={option.value} size="sm" className={option.className} onClick={() => answer(option.value)}>{option.label}</Button>
        ))}
      </div>
    </li>
  );
}
