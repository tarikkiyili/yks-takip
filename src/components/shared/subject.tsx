import { Select } from "@/components/ui/fields";
import { getSubject, subjectsForTrack, type Subject, type Track } from "@/lib/yks/curriculum";
import { cn } from "@/lib/utils";

/** Derslerin sayfalar arasında değişmeyen kimliği: kısaltma ve renk. */
const LOOK: Record<string, [short: string, color: string]> = {
  "Türkçe": ["Tü", "#d9443f"], "Matematik": ["Ma", "#2563d9"], "Geometri": ["Ge", "#0e8c9c"],
  "Tarih": ["Ta", "#a8671d"], "Coğrafya": ["Co", "#4f8a1f"], "Felsefe": ["Fe", "#7d4fc4"],
  "Din Kültürü": ["Di", "#6b7280"], "Fizik": ["Fi", "#5553d1"], "Kimya": ["Ki", "#c5307e"],
  "Biyoloji": ["Bi", "#1f9254"], "Türk Dili ve Edebiyatı": ["Ed", "#d9443f"],
  "Tarih-1": ["T1", "#a8671d"], "Tarih-2": ["T2", "#8f5414"], "Coğrafya-1": ["C1", "#4f8a1f"],
  "Coğrafya-2": ["C2", "#3f7116"], "Felsefe Grubu": ["Fe", "#7d4fc4"], "Yabancı Dil": ["Di", "#0e8c9c"],
};

export function SubjectMark({ id, size = "md" }: { id: string | null | undefined; size?: "sm" | "md" }) {
  const [short, color] = LOOK[getSubject(id)?.name ?? ""] ?? ["•", "#6b7280"];
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center font-bold",
        size === "sm" ? "size-7 rounded-lg text-[0.6875rem]" : "size-9 rounded-[0.7rem] text-[0.8125rem]",
      )}
      style={{
        background: `color-mix(in srgb, ${color} 16%, var(--card))`,
        color: `color-mix(in srgb, ${color} 62%, var(--ink))`,
      }}
    >
      {short}
    </span>
  );
}

export function subjectName(id: string | null | undefined) {
  const subject = getSubject(id);
  return subject ? `${subject.exam} ${subject.name}` : "Genel";
}

/** Yeni kayıtta seçili gelecek ders: son kullanılan, alan dışında kaldıysa ilk ders. */
export function startSubject(track: Track, last: string | null | undefined) {
  const subjects = subjectsForTrack(track);
  return (subjects.find((subject) => subject.id === last) ?? subjects[0]).id;
}

function grouped(subjects: Subject[]) {
  return (["TYT", "AYT", "YDT"] as const)
    .map((exam) => ({ exam, items: subjects.filter((subject) => subject.exam === exam) }))
    .filter((group) => group.items.length);
}

export function SubjectSelect({
  track, value, onChange, empty, ...props
}: {
  track: Track;
  value: string;
  onChange: (id: string) => void;
  empty?: string;
  id?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const subjects = subjectsForTrack(track);
  const current = getSubject(value);
  const outside = current && !subjects.includes(current) ? current : null;
  return (
    <Select value={value} onChange={(event) => onChange(event.target.value)} {...props}>
      {empty !== undefined && <option value="">{empty}</option>}
      {outside && <option value={outside.id}>{subjectName(outside.id)}</option>}
      {grouped(subjects).map((group) => (
        <optgroup key={group.exam} label={group.exam}>
          {group.items.map((subject) => (
            <option key={subject.id} value={subject.id}>{group.exam} {subject.name}</option>
          ))}
        </optgroup>
      ))}
    </Select>
  );
}

export function TopicSelect({
  subjectId, value, onChange, empty = "Konu seçme", ...props
}: {
  subjectId: string;
  value: string;
  onChange: (id: string) => void;
  empty?: string;
  id?: string;
  className?: string;
}) {
  return (
    <Select value={value} disabled={!subjectId} onChange={(event) => onChange(event.target.value)} {...props}>
      <option value="">{empty}</option>
      {getSubject(subjectId)?.topics.map((topic) => (
        <option key={topic.id} value={topic.id}>{topic.name}</option>
      ))}
    </Select>
  );
}
