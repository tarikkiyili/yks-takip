"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DayInput, Field, NumberInput } from "@/components/ui/fields";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { putItem } from "@/lib/actions";
import { relativeDay } from "@/lib/dates";
import { formatNet, percent } from "@/lib/format";
import { dayStats } from "@/lib/stats";
import { getData, newId, update, useData, useToday } from "@/lib/store";
import type { QuestionLog } from "@/lib/store/types";
import { netOf } from "@/lib/yks/sections";
import { startSubject, SubjectSelect, TopicSelect } from "./subject";

export function QuestionSheet({
  open, onClose, initial,
}: {
  open: boolean;
  onClose: () => void;
  initial?: QuestionLog | null;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={initial ? "Soru kaydını düzenle" : "Soru ekle"}>
      {open && <QuestionForm key={initial?.id ?? "yeni"} initial={initial} onClose={onClose} />}
    </Sheet>
  );
}

function QuestionForm({ initial, onClose }: { initial?: QuestionLog | null; onClose: () => void }) {
  const data = useData();
  const today = useToday();
  const track = data.profile.track;
  const [subjectId, setSubjectId] = useState(
    initial?.subjectId ?? startSubject(track, data.questions.at(-1)?.subjectId),
  );
  const [topicId, setTopicId] = useState(initial?.topicId ?? "");
  const [day, setDay] = useState(initial?.day ?? today);
  const [correct, setCorrect] = useState<number | null>(initial?.correct ?? null);
  const [wrong, setWrong] = useState<number | null>(initial?.wrong ?? null);
  const [blank, setBlank] = useState<number | null>(initial?.blank ?? null);
  const [error, setError] = useState("");
  const total = (correct ?? 0) + (wrong ?? 0) + (blank ?? 0);

  const save = (another: boolean) => {
    if (!total) return setError("En az bir soru gir.");
    if (!day || day > today) return setError("İleri bir gün için kayıt eklenemez.");
    update((current) =>
      putItem(current, "questions", {
        id: initial?.id ?? newId(), day, subjectId, topicId: topicId || null,
        correct: correct ?? 0, wrong: wrong ?? 0, blank: blank ?? 0,
        createdAt: initial?.createdAt ?? Date.now(),
      }),
    );
    const sum = dayStats(getData(), day, day)[0].questions;
    toast(initial ? "Kayıt güncellendi" : `Kaydedildi. ${relativeDay(day, today)} ${sum} soru.`);
    if (!another) return onClose();
    setCorrect(null);
    setWrong(null);
    setBlank(null);
    setTopicId("");
    setError("");
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save(false);
      }}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Ders">
          {(props) => (
            <SubjectSelect
              {...props} className="bg-card" track={track} value={subjectId}
              onChange={(id) => {
                setSubjectId(id);
                setTopicId("");
              }}
            />
          )}
        </Field>
        <Field label="Konu (isteğe bağlı)">
          {(props) => <TopicSelect {...props} className="bg-card" subjectId={subjectId} value={topicId} onChange={setTopicId} />}
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Doğru">{(props) => <NumberInput {...props} className="t-title h-14 bg-card text-center" value={correct} onChange={setCorrect} max={999} placeholder="0" />}</Field>
        <Field label="Yanlış">{(props) => <NumberInput {...props} className="t-title h-14 bg-card text-center" value={wrong} onChange={setWrong} max={999} placeholder="0" />}</Field>
        <Field label="Boş">{(props) => <NumberInput {...props} className="t-title h-14 bg-card text-center" value={blank} onChange={setBlank} max={999} placeholder="0" />}</Field>
      </div>
      <p className="t-foot num min-h-5 px-0.5 text-ink-2" aria-live="polite">
        {total > 0 && `${total} soru, ${formatNet(netOf(correct ?? 0, wrong ?? 0))} net, başarı %${percent(correct ?? 0, total)}`}
      </p>
      <Field label="Gün" hint="Deneme sorularını buraya yazma, Denemeler'den kendiliğinden sayılır.">
        {(props) => <DayInput {...props} className="bg-card" max={today} value={day} onChange={setDay} />}
      </Field>
      {error && <p role="alert" className="t-sub text-bad">{error}</p>}
      <div className="flex gap-2.5">
        {!initial && <Button variant="gray" onClick={(event) => event.currentTarget.form?.reportValidity() && save(true)}>Kaydet, yenisini gir</Button>}
        <Button type="submit" className="flex-1">Kaydet</Button>
      </div>
    </form>
  );
}
