"use client";

import { useState, useTransition } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { StarRating } from "@/components/star-rating";
import { updateTopicProgress } from "@/lib/actions/progress";

interface TopicRowProps {
  topicId: string;
  name: string;
  zorluk: number;
  uzunluk: number;
  initialCompleted: boolean;
  initialMastery: number | null;
}

export function TopicRow({
  topicId,
  name,
  zorluk,
  uzunluk,
  initialCompleted,
  initialMastery,
}: TopicRowProps) {
  const [completed, setCompleted] = useState(initialCompleted);
  const [mastery, setMastery] = useState(initialMastery);
  const [isPending, startTransition] = useTransition();

  function handleCompletedChange(checked: boolean) {
    setCompleted(checked);

    const nextMastery = checked ? mastery : null;
    if (!checked) {
      setMastery(null);
    }

    startTransition(async () => {
      await updateTopicProgress(topicId, {
        completed: checked,
        mastery: nextMastery,
      });
    });
  }

  function handleMasteryChange(value: number | null) {
    setMastery(value);

    const nextCompleted = value !== null ? true : completed;
    if (value !== null) {
      setCompleted(true);
    }

    startTransition(async () => {
      await updateTopicProgress(topicId, {
        completed: nextCompleted,
        mastery: value,
      });
    });
  }

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 py-3 last:border-b-0"
      data-pending={isPending ? "true" : undefined}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <Checkbox
          checked={completed}
          onCheckedChange={handleCompletedChange}
          disabled={isPending}
          aria-label={`${name} tamamlandi`}
        />
        <span className={completed ? "text-muted-foreground line-through" : ""}>
          {name}
        </span>
        <Badge variant="outline">Zorluk {zorluk}/5</Badge>
        <Badge variant="outline">Uzunluk {uzunluk}/5</Badge>
      </div>
      <StarRating
        value={mastery}
        onChange={handleMasteryChange}
        disabled={isPending}
      />
    </div>
  );
}
