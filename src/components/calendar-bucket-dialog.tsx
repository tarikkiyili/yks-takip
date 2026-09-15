"use client";

import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import type { ScheduleTopic } from "@/lib/schedule";
import type { CalendarEntryData } from "@/lib/calendar-data";

interface CalendarBucketDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  entries: CalendarEntryData[];
  topics: ScheduleTopic[];
  onAdd: (topicId: string) => void;
  onRemove: (id: string) => void;
  onToggleComplete: (id: string, completed: boolean) => void;
}

function EntryRow({
  entry,
  onRemove,
  onToggleComplete,
}: {
  entry: CalendarEntryData;
  onRemove: (id: string) => void;
  onToggleComplete: (id: string, completed: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <Checkbox
        checked={entry.completed}
        onCheckedChange={(checked) => onToggleComplete(entry.id, checked)}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="shrink-0">
            {entry.examType}
          </Badge>
          <span className="truncate text-xs text-slate-500">
            {entry.subjectName}
          </span>
        </div>
        <p
          className={
            entry.completed
              ? "truncate text-sm text-slate-400 line-through"
              : "truncate text-sm text-slate-800"
          }
        >
          {entry.topicName}
        </p>
      </div>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label="Kaldır"
        onClick={() => onRemove(entry.id)}
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}

export function CalendarBucketDialog({
  open,
  onOpenChange,
  title,
  description,
  entries,
  topics,
  onAdd,
  onRemove,
  onToggleComplete,
}: CalendarBucketDialogProps) {
  const [query, setQuery] = useState("");

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr-TR");
    if (!q) return [];
    return topics
      .filter(
        (topic) =>
          topic.name.toLocaleLowerCase("tr-TR").includes(q) ||
          topic.subjectName.toLocaleLowerCase("tr-TR").includes(q)
      )
      .slice(0, 30);
  }, [topics, query]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] w-full flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="capitalize">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto">
          {entries.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {entries.map((entry) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  onRemove={onRemove}
                  onToggleComplete={onToggleComplete}
                />
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Input
              placeholder="Ders veya konu ara..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query.trim() && (
              <div className="flex flex-col gap-1">
                {filteredTopics.length === 0 ? (
                  <p className="py-4 text-center text-sm text-slate-500">
                    Sonuç bulunamadı.
                  </p>
                ) : (
                  filteredTopics.map((topic) => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => {
                        onAdd(topic.id);
                        setQuery("");
                      }}
                      className="flex flex-col items-start gap-0.5 rounded-lg border border-transparent px-3 py-2 text-left transition-colors hover:border-slate-200 hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="shrink-0">
                          {topic.examType}
                        </Badge>
                        <span className="truncate text-xs text-slate-500">
                          {topic.subjectName}
                        </span>
                      </div>
                      <span className="text-sm text-slate-800">{topic.name}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
