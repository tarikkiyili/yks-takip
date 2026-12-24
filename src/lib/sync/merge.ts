import type { AppData, TopicState } from "@/lib/store/types";

type Value = unknown;
type Dict = Record<string, Value>;

const isDict = (value: Value): value is Dict => typeof value === "object" && value !== null && !Array.isArray(value);

/** Anahtar sırasına bakmayan eşitlik; veritabanı anahtarların sırasını korumaz. */
export function same(a: Value, b: Value): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => same(item, b[index]));
  if (!isDict(a) || !isDict(b)) return false;
  const keys = Object.keys(a).filter((key) => a[key] !== undefined);
  return keys.length === Object.keys(b).filter((key) => b[key] !== undefined).length && keys.every((key) => key in b && same(a[key], b[key]));
}

const hasIds = (value: Value): value is Array<{ id: string }> =>
  Array.isArray(value) && value.every((item) => isDict(item) && typeof item.id === "string");

/** İki tarafta ayrı ayrı değişen değeri, ortak son hâle bakarak birleştirir. */
function merge(base: Value, local: Value, remote: Value): Value {
  if (same(local, remote) || same(remote, base)) return local;
  if (same(local, base)) return remote;
  // Birinin sildiği, ötekinin değiştirdiği kayıt korunur.
  if (local === undefined) return remote;
  if (remote === undefined) return local;
  if (isDict(local) && isDict(remote)) {
    const from = isDict(base) ? base : {};
    const result: Dict = {};
    for (const key of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const value = merge(from[key], local[key], remote[key]);
      if (value !== undefined) result[key] = value;
    }
    return result;
  }
  if (hasIds(local) && hasIds(remote)) {
    const index = (list: Value) => new Map(hasIds(list) ? list.map((item) => [item.id, item]) : []);
    const [old, mine, theirs] = [index(base), index(local), index(remote)];
    return [...new Set([...mine.keys(), ...theirs.keys()])].flatMap((id) => {
      const value = merge(old.get(id), mine.get(id), theirs.get(id));
      return value === undefined ? [] : [value];
    });
  }
  return local;
}

function joinTopics(local: AppData["topics"], remote: AppData["topics"]) {
  const result = { ...remote };
  for (const [id, mine] of Object.entries(local)) {
    const theirs: TopicState | undefined = remote[id];
    result[id] = !theirs || (mine.done && !theirs.done) ? mine : theirs;
  }
  return result;
}

/** İki cihazda birden yazılmış notlar satır satır birleşir; ikisinin yazdığı da kalır. */
function mergeNotes(base: string, local: string, remote: string) {
  if (local === remote || remote === base) return local;
  if (local === base) return remote;
  const lines = (text: string) => (text ? text.split("\n") : []);
  const [old, mine, theirs] = [base, local, remote].map((text) => new Set(lines(text)));
  return [
    ...lines(remote).filter((line) => !line.trim() || mine.has(line) || !old.has(line)),
    ...lines(local).filter((line) => line.trim() && !old.has(line) && !theirs.has(line)),
  ].join("\n");
}

/** Ortak geçmiş yokken: kayıtlar toplanır, ayarlarda kullanılmış hesap geçerli olur. */
function join(local: AppData, remote: AppData): AppData {
  const [first, second] = remote.profile.onboarded ? [remote, local] : [local, remote];
  return { ...(merge({}, first, second) as AppData), topics: joinTopics(local.topics, remote.topics) };
}

/** Üç yönlü birleştirme. `base`, iki tarafın son eşitlendiği veridir; ilk girişte yoktur. */
export function mergeData(base: AppData | null, local: AppData, remote: AppData): AppData {
  const merged = base ? (merge(base, local, remote) as AppData) : join(local, remote);
  // İki cihazda ayrı program kurulduysa en yenisi etkin kalır.
  const active = merged.plans.filter((plan) => plan.active).sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id))[0];
  const notes = mergeNotes(base?.notes ?? "", local.notes, remote.notes);
  return { ...merged, notes, plans: merged.plans.map((plan) => (plan.active && plan !== active ? { ...plan, active: false } : plan)) };
}

/** Kullanıcının henüz hiçbir şey yazmadığı veri. */
export const isBlank = (data: AppData) =>
  !Object.keys(data.topics).length && !data.notes &&
  (["plans", "calendar", "exams", "sessions", "questions", "mistakes", "books", "todos"] as const).every((key) => !data[key].length);
