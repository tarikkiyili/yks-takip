"use client";

import { LibraryBig, Minus, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { SubjectMark, SubjectSelect, subjectName } from "@/components/shared/subject";
import { useOpenParam } from "@/components/shared/use-param";
import { Page } from "@/components/shell/page";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Input, NumberInput, Segmented } from "@/components/ui/fields";
import { Sheet } from "@/components/ui/sheet";
import { Bar, Card, Empty, Section, Stat, StatGrid } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { advanceBook, putItem } from "@/lib/actions";
import { diffDays, relativeDay } from "@/lib/dates";
import { formatInt, percent } from "@/lib/format";
import { newId, removeWithUndo, update, useData, useToday } from "@/lib/store";
import type { Book, BookUnit } from "@/lib/store/types";

const UNITS: Array<{ value: BookUnit; label: string }> = [
  { value: "test", label: "Test" }, { value: "sayfa", label: "Sayfa" }, { value: "video", label: "Video" }, { value: "deneme", label: "Deneme" },
];
/** Sayfalar onar, ötekiler birer ilerler. */
const stepOf = (unit: BookUnit) => (unit === "sayfa" ? 10 : 1);

export function BooksPage() {
  const { books, profile } = useData();
  const today = useToday();
  const [adding, setAdding] = useOpenParam("yeni");
  const [editing, setEditing] = useState<Book | null>(null);
  const open = books.filter((book) => book.done < book.total)
    .sort((a, b) => (b.last ?? "").localeCompare(a.last ?? "") || b.createdAt - a.createdAt);
  const finished = books.filter((book) => book.done >= book.total);
  const stale = open.filter((book) => book.last && diffDays(book.last, today) >= 14).length;
  const left = diffDays(today, profile.examDay);

  return (
    <Page
      title="Kaynaklar" subtitle={open.length ? `${open.length} kaynak sürüyor` : "Kitapların nerede kaldığını unutma"}
      action={<Button onClick={() => setAdding(true)}><Plus className="size-4.5" aria-hidden />Kaynak ekle</Button>}
    >
      {!books.length ? (
        <Card>
          <Empty
            icon={LibraryBig} title="Kitaplığın boş" detail="Soru bankalarını, konu kitaplarını, video derslerini ve deneme setlerini ekle. Ne kadarının bittiğini ve sınava yetişmesi için gereken hızı gör."
            action={<Button onClick={() => setAdding(true)}>İlk kaynağını ekle</Button>}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-8">
          <StatGrid className="grid-cols-3">
            <Stat label="Süren" value={open.length} />
            <Stat label="Biten" value={finished.length} />
            <Stat label="Ara verilen" value={stale} detail="14 gündür açılmadı" />
          </StatGrid>
          {open.length > 0 && (
            <Section title="Sürenler">
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {open.map((book) => <BookCard key={book.id} book={book} daysLeft={left} onEdit={() => setEditing(book)} />)}
              </ul>
            </Section>
          )}
          {finished.length > 0 && (
            <Section title="Bitenler">
              <Card>
                <ul className="rows [--row-inset:4rem]">
                  {finished.map((book) => (
                    <li key={book.id} className="flex items-center gap-3 py-2.5 pl-4 pr-2">
                      <SubjectMark id={book.subjectId} />
                      <div className="min-w-0 flex-1">
                        <p className="t-sub font-medium">{book.name}</p>
                        <p className="t-foot num text-ink-2">{formatInt(book.total)} {book.unit}, bitti</p>
                      </div>
                      <IconButton label={`${book.name} kaynağını düzenle`} variant="plain" className="text-ink-3" onClick={() => setEditing(book)}><Pencil /></IconButton>
                    </li>
                  ))}
                </ul>
              </Card>
            </Section>
          )}
        </div>
      )}
      <Sheet open={adding || !!editing} onClose={() => { setAdding(false); setEditing(null); }} title={editing ? "Kaynağı düzenle" : "Kaynak ekle"}>
        {(adding || editing) && <BookForm key={editing?.id ?? "yeni"} initial={editing} onClose={() => { setAdding(false); setEditing(null); }} />}
      </Sheet>
    </Page>
  );
}

function BookCard({ book, daysLeft, onEdit }: { book: Book; daysLeft: number; onEdit: () => void }) {
  const today = useToday();
  const step = stepOf(book.unit);
  const rest = book.total - book.done;
  const weekly = daysLeft > 7 ? Math.ceil((rest / daysLeft) * 7) : null;
  const daily = daysLeft > 0 && daysLeft <= 7 ? Math.ceil(rest / daysLeft) : null;
  const move = (amount: number) => {
    update((data) => advanceBook(data, book.id, amount, today));
    if (book.done + amount >= book.total) toast(`${book.name} bitti`, () => update((data) => (data.books.some((item) => item.id === book.id) ? putItem(data, "books", book) : data)));
  };
  return (
    <li className="flex flex-col rounded-card bg-card p-4">
      <div className="flex items-start gap-3">
        <SubjectMark id={book.subjectId} />
        <div className="min-w-0 flex-1">
          <p className="t-sub break-words font-medium">{book.name}</p>
          <p className="t-foot text-ink-2">{subjectName(book.subjectId)}{book.last && `, ${relativeDay(book.last, today).toLocaleLowerCase("tr-TR")} çalışıldı`}</p>
        </div>
        <IconButton label={`${book.name} kaynağını düzenle`} variant="plain" className="-mr-2 -mt-1 text-ink-3" onClick={onEdit}><Pencil /></IconButton>
      </div>
      <Bar className="mb-3 mt-4 h-2" value={percent(book.done, book.total)} label={`${book.name} ilerlemesi`} />
      <div className="mt-auto flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="t-headline num">{formatInt(book.done)}/{formatInt(book.total)} <span className="t-foot font-normal text-ink-2">{book.unit}</span></p>
          {weekly !== null && <p className="t-foot num text-ink-2">Yetişmesi için haftada {formatInt(weekly)}</p>}
          {daily !== null && <p className="t-foot num text-ink-2">Yetişmesi için günde {formatInt(daily)}</p>}
        </div>
        <div className="flex shrink-0 gap-2">
          <IconButton label={`${book.name}: ${step} ${book.unit} geri al`} disabled={!book.done} onClick={() => move(-step)}><Minus /></IconButton>
          <Button size="sm" variant="tinted" aria-label={`${book.name}: ${step} ${book.unit} ilerlet`} onClick={() => move(step)}><Plus className="size-4" aria-hidden />{step}</Button>
        </div>
      </div>
    </li>
  );
}

function BookForm({ initial, onClose }: { initial: Book | null; onClose: () => void }) {
  const { profile } = useData();
  const [name, setName] = useState(initial?.name ?? "");
  const [subjectId, setSubjectId] = useState(initial?.subjectId ?? "");
  const [unit, setUnit] = useState<BookUnit>(initial?.unit ?? "test");
  const [total, setTotal] = useState<number | null>(initial?.total ?? null);
  const [done, setDone] = useState<number | null>(initial?.done ?? null);
  const [error, setError] = useState("");
  const today = useToday();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return setError("Kaynağın adını yaz.");
        if (!total) return setError(`Toplam ${unit} sayısını yaz.`);
        if ((done ?? 0) > total) return setError("Biten, toplamdan fazla olamaz.");
        update((data) => putItem(data, "books", {
          id: initial?.id ?? newId(), name: name.trim(), subjectId: subjectId || null, unit, total, done: done ?? 0,
          last: initial && (done ?? 0) > initial.done ? today : initial?.last ?? null, createdAt: initial?.createdAt ?? Date.now(),
        }));
        toast(initial ? "Kaynak güncellendi" : "Kaynak eklendi");
        onClose();
      }}
    >
      <Field label="Kaynak adı">{(props) => <Input {...props} className="bg-card" maxLength={120} placeholder="Örn. TYT Matematik soru bankası" value={name} onChange={(event) => setName(event.target.value)} />}</Field>
      <Field label="Ders">{(props) => <SubjectSelect {...props} className="bg-card" track={profile.track} empty="Genel" value={subjectId} onChange={setSubjectId} />}</Field>
      <Segmented<BookUnit> label="Neyle sayılıyor?" value={unit} onChange={setUnit} options={UNITS} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Toplam ${unit}`}>{(props) => <NumberInput {...props} className="bg-card" max={5000} placeholder="Örn. 120" value={total} onChange={setTotal} />}</Field>
        <Field label="Biten">{(props) => <NumberInput {...props} className="bg-card" max={5000} placeholder="0" value={done} onChange={setDone} />}</Field>
      </div>
      {error && <p role="alert" className="t-sub text-bad">{error}</p>}
      <div className="flex gap-2.5">
        {initial && <Button variant="danger" onClick={() => { toast("Kaynak silindi", removeWithUndo("books", initial.id)); onClose(); }}><Trash2 className="size-4" aria-hidden />Sil</Button>}
        <Button type="submit" className="flex-1">Kaydet</Button>
      </div>
    </form>
  );
}
