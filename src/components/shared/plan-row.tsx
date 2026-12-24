"use client";

import { ClipboardList, Play, Repeat2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { CheckCircle } from "@/components/ui/fields";
import { IconButton } from "@/components/ui/button";
import { IconTile } from "@/components/ui/surface";
import { setPlanItemDone } from "@/lib/actions";
import { formatMinutes } from "@/lib/format";
import { routineSubject } from "@/lib/schedule";
import { focusMs, setTimer } from "@/lib/timer";
import { toast } from "@/components/ui/toast";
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
  const router = useRouter();
  const subjectId = getTopic(item.topicId)?.subjectId ?? routineSubject(item.title);
  const study = () => {
    // Süren bir çalışmanın dersi değiştirilmez.
    setTimer((state) => {
      const busy = state.startedAt !== null || focusMs(state, Date.now()) > 0;
      if (busy) toast("Sayaçta kaydedilmemiş bir çalışman var");
      return busy ? state : { ...state, subjectId };
    });
    router.push("/calisma-gunlugu");
  };
  return (
    <li className="flex min-h-15 items-center gap-3 px-4 py-2.5">
      <CheckCircle
        checked={item.done} label={`${item.title} tamamlandı`}
        onChange={(done) => update((data) => setPlanItemDone(data, planId, item.id, done, today))}
      />
      {item.kind === "exam" ? <IconTile icon={ClipboardList} /> : item.kind === "routine" ? <IconTile icon={Repeat2} /> : <SubjectMark id={subjectId} />}
      <div className={cn("min-w-0 flex-1", item.done && "text-ink-2")}>
        <p className={cn("t-sub font-medium", item.done && "line-through decoration-ink-3")}>{item.title}</p>
        <p className="t-foot text-ink-2">
          {subjectId ? `${subjectName(subjectId)}, ` : ""}{formatMinutes(item.minutes)}
          {item.parts > 1 && `, bölüm\u00a0${item.part}/${item.parts}`}
        </p>
      </div>
      {item.day === today && !item.done && item.kind !== "exam" && (
        <IconButton label={`${item.title} için sayacı aç`} variant="tinted" onClick={study}><Play fill="currentColor" /></IconButton>
      )}
      {trailing}
    </li>
  );
}
