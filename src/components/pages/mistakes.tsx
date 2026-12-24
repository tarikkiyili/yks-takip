"use client";

import { Camera, Check, CircleX, ImageOff, Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { startSubject, SubjectMark, SubjectSelect, subjectName, TopicSelect } from "@/components/shared/subject";
import { useOpenParam } from "@/components/shared/use-param";
import { Page } from "@/components/shell/page";
import { Button, IconButton } from "@/components/ui/button";
import { Chip, Field, Input, Segmented, Textarea } from "@/components/ui/fields";
import { Sheet } from "@/components/ui/sheet";
import { Badge, Card, Empty, Stat, StatGrid } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { answerMistake, putItem } from "@/lib/actions";
import { addDays, relativeDay } from "@/lib/dates";
import { newId, removeWithUndo, update, useData, useToday } from "@/lib/store";
import { getImage, putImage, shrinkImage } from "@/lib/store/images";
import { fetchImage, imageChanged } from "@/lib/sync/engine";
import type { Mistake, MistakeReason } from "@/lib/store/types";
import { getTopic } from "@/lib/yks/curriculum";

export const REASONS: Array<{ value: MistakeReason; label: string }> = [
  { value: "bilgi", label: "Bilgi eksiği" }, { value: "dikkat", label: "Dikkatsizlik" },
  { value: "islem", label: "İşlem hatası" }, { value: "yorum", label: "Soruyu yanlış anlama" },
  { value: "sure", label: "Süre yetmedi" },
];
export const reasonLabel = (value: MistakeReason) => REASONS.find((item) => item.value === value)!.label;

type Filter = "due" | "open" | "solved";

/** IndexedDB'deki fotoğrafı ekrana getirir, işi bitince adresi serbest bırakır. */
function useImage(id: string | null, version = 0) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    let created: string | undefined;
    // Başka cihazda eklenen fotoğraf, ilk görüldüğünde hesaptan gelir.
    getImage(id).then((blob) => blob ?? fetchImage(id)).then((blob) => {
      if (!alive || !blob) return;
      created = URL.createObjectURL(blob);
      setUrl(created);
    }).catch(() => {});
    return () => {
      alive = false;
      if (created) URL.revokeObjectURL(created);
      setUrl(null);
    };
  }, [id, version]);
  return id ? url : null;
}

export function MistakesPage() {
  const data = useData();
  const today = useToday();
  const [adding, setAdding] = useOpenParam("yeni");
  const [editing, setEditing] = useState<Mistake | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("due");
  const [picked, setSubjectId] = useState("");

  const all = data.mistakes;
  const open = all.filter((item) => !item.solved);
  const due = open.filter((item) => item.next <= today);
  const used = useMemo(() => [...new Set(all.map((item) => item.subjectId))], [all]);
  // Süzülen dersin son sorusu silinince liste boş kalmasın.
  const subjectId = used.includes(picked) ? picked : "";
  const list = (filter === "due" ? due : filter === "open" ? open : all.filter((item) => item.solved))
    .filter((item) => !subjectId || item.subjectId === subjectId)
    .sort((a, b) => a.next.localeCompare(b.next) || b.createdAt - a.createdAt);
  const top = REASONS.map((reason) => ({ ...reason, count: all.filter((item) => item.reason === reason.value).length })).sort((a, b) => b.count - a.count)[0];
  const current = all.find((item) => item.id === viewing);

  return (
    <Page
      title="Yanlışlar" subtitle={due.length ? `${due.length} soruyu yeniden çözme zamanı` : "Yapamadığın soruları biriktir, sonra yeniden çöz"}
      action={<Button onClick={() => setAdding(true)}><Plus className="size-4.5" aria-hidden />Yanlış ekle</Button>}
    >
      {!all.length ? (
        <Card>
          <Empty
            icon={CircleX} title="Yanlış defterin boş" detail="Yapamadığın sorunun fotoğrafını çek, nedenini seç. Çözene kadar sana düzenli olarak hatırlatılır."
            action={<Button onClick={() => setAdding(true)}>İlk soruyu ekle</Button>}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          <StatGrid className="grid-cols-3">
            <Stat label="Çözülecek" value={open.length} />
            <Stat label="Çözüldü" value={all.length - open.length} />
            <Stat label="En sık neden" value={<span className="t-headline">{top.label}</span>} detail={`${top.count} soru`} />
          </StatGrid>
          <div className="flex flex-col gap-3">
            <Segmented<Filter> label="Durum" className="w-full max-w-md" value={filter} onChange={setFilter} options={[{ value: "due", label: `Sırada (${due.length})` }, { value: "open", label: "Tüm açıklar" }, { value: "solved", label: "Çözülen" }]} />
            {used.length > 1 && (
              <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
                <Chip selected={!subjectId} onClick={() => setSubjectId("")}>Tüm dersler</Chip>
                {used.map((id) => <Chip key={id} selected={subjectId === id} onClick={() => setSubjectId(id)}>{subjectName(id)}</Chip>)}
              </div>
            )}
          </div>
          {list.length ? (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((item) => <MistakeCard key={item.id} item={item} onOpen={() => setViewing(item.id)} />)}
            </ul>
          ) : (
            <Card><Empty icon={Check} title={filter === "solved" ? "Henüz çözülen yok" : "Burada bekleyen soru yok"} detail={filter === "due" ? "Yeni sorular ertesi gün, yine yapamadıkların üç gün sonra gelir." : "Başka bir filtre seç."} /></Card>
          )}
        </div>
      )}
      <Sheet open={adding || !!editing} onClose={() => { setAdding(false); setEditing(null); }} title={editing ? "Soruyu düzenle" : "Yanlış ekle"}>
        {(adding || editing) && <MistakeForm key={editing?.id ?? "yeni"} initial={editing} onClose={() => { setAdding(false); setEditing(null); }} />}
      </Sheet>
      <Sheet open={!!current} onClose={() => setViewing(null)} title={current ? getTopic(current.topicId)?.name ?? subjectName(current.subjectId) : ""} wide>
        {current && <MistakeView key={current.id} item={current} onEdit={() => { setViewing(null); setEditing(current); }} onClose={() => setViewing(null)} />}
      </Sheet>
    </Page>
  );
}

function MistakeCard({ item, onOpen }: { item: Mistake; onOpen: () => void }) {
  const today = useToday();
  const url = useImage(item.hasImage ? item.id : null);
  return (
    <li>
      <button type="button" onClick={onOpen} className="press flex size-full flex-col overflow-hidden rounded-card bg-card text-left">
        {item.hasImage && (
          <span className="block h-36 w-full overflow-hidden bg-fill">
            {/* eslint-disable-next-line @next/next/no-img-element -- cihazdaki blob adresi */}
            {url && <img src={url} alt="" className="size-full object-cover object-top" />}
          </span>
        )}
        <span className="flex w-full flex-1 gap-3 p-4">
          <SubjectMark id={item.subjectId} />
          <span className="min-w-0 flex-1">
            <span className="t-sub block font-medium">{getTopic(item.topicId)?.name ?? subjectName(item.subjectId)}</span>
            {item.note && <span className="t-foot mt-0.5 line-clamp-2 block text-ink-2">{item.note}</span>}
            <span className="mt-2 flex flex-wrap gap-1.5">
              <Badge>{reasonLabel(item.reason)}</Badge>
              {item.solved ? <Badge tone="good">Çözüldü</Badge> : <Badge tone={item.next <= today ? "warn" : "gray"}>{item.next <= today ? "Sırada" : relativeDay(item.next, today)}</Badge>}
            </span>
          </span>
        </span>
      </button>
    </li>
  );
}

function MistakeView({ item, onEdit, onClose }: { item: Mistake; onEdit: () => void; onClose: () => void }) {
  const today = useToday();
  const url = useImage(item.hasImage ? item.id : null);
  const [shown, setShown] = useState(false);
  const answer = (correct: boolean) => {
    update((data) => answerMistake(data, item.id, correct, today));
    toast(correct ? "Tebrikler, çözülenlere taşındı" : "Üç gün sonra yeniden gelecek", () => update((data) => putItem(data, "mistakes", item)));
    onClose();
  };
  return (
    <div className="flex flex-col gap-4">
      {item.hasImage && (url
        // eslint-disable-next-line @next/next/no-img-element -- cihazdaki blob adresi
        ? <img src={url} alt="Sorunun fotoğrafı" className="max-h-[52dvh] w-full rounded-card bg-white object-contain" />
        : <div className="grid h-40 place-items-center rounded-card bg-fill text-ink-3"><ImageOff aria-label="Fotoğraf yükleniyor" /></div>)}
      <p className="t-foot text-ink-2">
        {[subjectName(item.subjectId), reasonLabel(item.reason), item.source, item.tries ? `${item.tries} kez denendi` : ""].filter(Boolean).join(", ")}
      </p>
      {item.note && <p className="t-body whitespace-pre-wrap break-words">{item.note}</p>}
      {item.answer && (shown
        ? <div className="rounded-card bg-card p-4"><p className="t-foot mb-1 text-ink-2">Çözüm</p><p className="t-body whitespace-pre-wrap break-words">{item.answer}</p></div>
        : <Button variant="gray" onClick={() => setShown(true)}>Çözümü göster</Button>)}
      {!item.solved && (
        <div className="grid grid-cols-2 gap-2.5">
          <Button className="bg-bad-soft text-bad" onClick={() => answer(false)}>Yine yapamadım</Button>
          <Button className="bg-good-soft text-good" onClick={() => answer(true)}>Çözdüm</Button>
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {item.solved && <Button size="sm" variant="tinted" onClick={() => { update((data) => putItem(data, "mistakes", { ...item, solved: false, next: today })); onClose(); }}>Yeniden sıraya al</Button>}
        <Button size="sm" variant="plain" onClick={onEdit}><Pencil className="size-4" aria-hidden />Düzenle</Button>
        <Button size="sm" variant="plain" className="text-bad" onClick={() => { toast("Soru silindi", removeWithUndo("mistakes", item.id)); onClose(); }}><Trash2 className="size-4" aria-hidden />Sil</Button>
      </div>
    </div>
  );
}

function MistakeForm({ initial, onClose }: { initial: Mistake | null; onClose: () => void }) {
  const data = useData();
  const today = useToday();
  const track = data.profile.track;
  const [subjectId, setSubjectId] = useState(initial?.subjectId ?? startSubject(track, data.mistakes.at(-1)?.subjectId));
  const [topicId, setTopicId] = useState(initial?.topicId ?? "");
  const [reason, setReason] = useState<MistakeReason>(initial?.reason ?? "bilgi");
  const [source, setSource] = useState(initial?.source ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [answer, setAnswer] = useState(initial?.answer ?? "");
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [keep, setKeep] = useState(!!initial?.hasImage);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const stored = useImage(keep && initial ? initial.id : null);
  const preview = photo?.url ?? stored;
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const pick = async (picked: File | undefined) => {
    if (!picked) return;
    setBusy(true);
    setError("");
    try {
      const blob = await shrinkImage(picked);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError("Bu fotoğraf açılamadı. JPG veya PNG dene.");
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  };

  const save = async () => {
    if (!photo && !keep && !note.trim()) return setError("Fotoğraf ekle veya soruyu kısaca yaz.");
    const id = initial?.id ?? newId();
    setBusy(true);
    try {
      if (photo) {
        await putImage(id, photo.blob);
        imageChanged(id);
      }
    } catch {
      setBusy(false);
      return setError("Fotoğraf kaydedilemedi. Tarayıcının depolama alanı dolmuş olabilir.");
    }
    update((current) => putItem(current, "mistakes", {
      id, subjectId, topicId: topicId || null, reason, source: source.trim(), note: note.trim(), answer: answer.trim(),
      hasImage: !!photo || keep, solved: initial?.solved ?? false, next: initial?.next ?? addDays(today, 1),
      tries: initial?.tries ?? 0, day: initial?.day ?? today, createdAt: initial?.createdAt ?? Date.now(),
    }));
    toast(initial ? "Soru güncellendi" : "Deftere eklendi, yarın hatırlatılacak");
    onClose();
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <input ref={file} type="file" accept="image/*" className="hidden" aria-label="Soru fotoğrafı" onChange={(event) => void pick(event.target.files?.[0])} />
      {preview ? (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- cihazdaki blob adresi */}
          <img src={preview} alt="Eklenecek soru" className="max-h-64 w-full rounded-card bg-white object-contain" />
          <IconButton label="Fotoğrafı kaldır" className="glass absolute right-2 top-2" onClick={() => { setPhoto(null); setKeep(false); }}><X /></IconButton>
        </div>
      ) : (
        <button type="button" disabled={busy} onClick={() => file.current?.click()} className="press flex h-32 flex-col items-center justify-center gap-2 rounded-card bg-card text-accent-ink">
          <Camera className="size-7" strokeWidth={1.8} aria-hidden />
          <span className="t-sub font-medium">{busy ? "Fotoğraf hazırlanıyor" : "Fotoğraf çek veya seç"}</span>
        </button>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Ders">{(props) => <SubjectSelect {...props} className="bg-card" track={track} value={subjectId} onChange={(id) => { setSubjectId(id); setTopicId(""); }} />}</Field>
        <Field label="Konu">{(props) => <TopicSelect {...props} className="bg-card" subjectId={subjectId} value={topicId} onChange={setTopicId} />}</Field>
      </div>
      <div>
        <p className="t-foot mb-1.5 px-0.5 font-medium text-ink-2">Neden yanlış?</p>
        <div className="flex flex-wrap gap-2">{REASONS.map((item) => <Chip key={item.value} className={reason === item.value ? "" : "bg-card"} selected={reason === item.value} onClick={() => setReason(item.value)}>{item.label}</Chip>)}</div>
      </div>
      <Field label="Soru veya not">{(props) => <Textarea {...props} className="min-h-20 bg-card" maxLength={2000} placeholder="Nerede takıldın?" value={note} onChange={(event) => setNote(event.target.value)} />}</Field>
      <Field label="Çözüm (sonra gizli görünür)">{(props) => <Textarea {...props} className="min-h-20 bg-card" maxLength={2000} value={answer} onChange={(event) => setAnswer(event.target.value)} />}</Field>
      <Field label="Kaynak">{(props) => <Input {...props} className="bg-card" maxLength={120} placeholder="Örn. 3. deneme, 24. soru" value={source} onChange={(event) => setSource(event.target.value)} />}</Field>
      {error && <p role="alert" className="t-sub font-medium text-bad">{error}</p>}
      <Button type="submit" size="lg" disabled={busy}>Kaydet</Button>
    </form>
  );
}
