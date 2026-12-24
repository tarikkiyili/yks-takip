"use client";

import { ClipboardList } from "lucide-react";
import type { ReactNode } from "react";
import { CheckCircle } from "@/components/ui/fields";
import { IconTile } from "@/components/ui/surface";
import { setPlanItemDone } from "@/lib/actions";
import { formatMinutes } from "@/lib/format";
import { update, useToday } from "@/lib/store";
import type { PlanItem } from "@/lib/store/types";
import { getTopic } from "@/lib/yks/curriculum";
import { cn } from "@/lib/utils";
import { SubjectMark, subjectName } from "./subject";

export function PlanRow({
  item, planId, trailing,
}: {
  item: PlanItem;
  planId: string;
  trailing?: ReactNode;
}) {
  const today = useToday();
  const subjectId = getTopic(item.topicId)?.subjectId;
  return (
    <li className="flex min-h-15 items-center gap-3 px-4 py-2.5">
      <CheckCircle
        checked={item.done} label={`${item.title} tamamlandı`}
        onChange={(done) => update((data) => setPlanItemDone(data, planId, item.id, done, today))}
      />
      {item.kind === "exam" ? <IconTile icon={ClipboardList} /> : <SubjectMark id={subjectId} />}
      <div className={cn("min-w-0 flex-1", item.done && "text-ink-2")}>
        <p className={cn("t-sub font-medium", item.done && "line-through decoration-ink-3")}>{item.title}</p>
        <p className="t-foot text-ink-2">
          {subjectId ? `${subjectName(subjectId)}, ` : ""}{formatMinutes(item.minutes)}
          {item.parts > 1 && `, bölüm\u00a0${item.part}/${item.parts}`}
        </p>
      </div>
      {trailing}
    </li>
  );
}
