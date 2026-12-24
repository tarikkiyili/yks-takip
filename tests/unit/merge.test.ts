import { describe, expect, it } from "vitest";
import { emptyData } from "@/lib/store/defaults";
import { normalize } from "@/lib/store/normalize";
import type { AppData } from "@/lib/store/types";
import { isBlank, mergeData, same } from "@/lib/sync/merge";
import { SUBJECTS } from "@/lib/yks/curriculum";
import { dataWith, plan, planItem } from "../factory";

/** Yinelenebilir rastgelelik: başarısız örnek aynı tohumla yeniden kurulur. */
function random(seed: number) {
  let state = seed * 7919 + 1;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return ((state ^ (state >>> 15)) >>> 0) / 4294967296;
  };
  return { next, int: (max: number) => Math.floor(next() * max), pick: <T,>(list: T[]) => list[Math.floor(next() * list.length)] };
}
type Random = ReturnType<typeof random>;
const TOPICS = SUBJECTS.flatMap((subject) => subject.topics.map((topic) => topic.id)).slice(0, 12);

/** Bir cihazda yapılabilecek rastgele işler. */
function edit(data: AppData, r: Random, who: string, steps: number): AppData {
  let next = data;
  for (let step = 0; step < steps; step += 1) {
    const id = `${who}${step}`;
    const some = <T extends { id: string }>(list: T[]) => (list.length ? r.pick(list) : undefined);
    const session = some(next.sessions);
    const book = some(next.books);
    const current = some(next.plans);
    switch (r.int(10)) {
      case 0: case 1:
        next = { ...next, sessions: [...next.sessions, { id, day: "2026-12-23", minutes: 1 + r.int(90), subjectId: null, notes: "", createdAt: r.int(1e6) }] };
        break;
      case 2: if (session) next = { ...next, sessions: next.sessions.filter((item) => item !== session) }; break;
      case 3: if (session) next = { ...next, sessions: next.sessions.map((item) => (item === session ? { ...item, minutes: 1 + r.int(90) } : item)) }; break;
      case 4: next = { ...next, topics: { ...next.topics, [r.pick(TOPICS)]: { done: r.next() > 0.4, doneAt: "2026-12-20", mastery: 1 + r.int(5), review: null } } }; break;
      case 5: next = { ...next, books: [...next.books, { id, name: id, unit: "test", subjectId: null, total: 50, done: r.int(50), last: null, createdAt: 1 }] }; break;
      case 6: if (book) next = { ...next, books: next.books.map((item) => (item === book ? { ...item, done: r.int(item.total) } : item)) }; break;
      case 7: next = { ...next, plans: [...next.plans.map((item) => ({ ...item, active: false })), plan([planItem({ id: `${id}i` })], { id, createdAt: r.int(1e6) })] }; break;
      case 8: if (current) next = { ...next, plans: next.plans.map((item) => (item === current ? { ...item, items: item.items.map((row) => ({ ...row, done: !row.done })) } : item)) }; break;
      default: next = { ...next, notes: `${next.notes}\n${id} satırı`, settings: { ...next.settings, focus: 5 + r.int(60) } };
    }
  }
  return normalize(next);
}

const ids = (list: Array<{ id: string }>) => list.map((item) => item.id);

describe("rastgele değişiklikler", () => {
  const cases = Array.from({ length: 300 }, (_, seed) => {
    const r = random(seed);
    const base = edit(emptyData(), r, "o", r.int(14));
    return { seed, base, a: edit(base, r, "a", r.int(12)), b: edit(base, r, "b", r.int(12)) };
  });

  it("tek taraf değiştiyse o taraf aynen geçerlidir, yineleme bir şey değiştirmez", () => {
    for (const { seed, base, a, b } of cases) {
      expect(same(mergeData(base, a, base), a), `${seed}`).toBe(true);
      expect(same(mergeData(base, base, b), b), `${seed}`).toBe(true);
      const merged = mergeData(base, a, b);
      expect(same(mergeData(b, merged, b), merged), `${seed}`).toBe(true);
      expect(same(mergeData(merged, merged, merged), merged), `${seed}`).toBe(true);
    }
  });

  it("eklenen kaybolmaz, silinip değiştirilmeyen geri gelmez, değiştirilen silinmez", () => {
    let conflicts = 0;
    for (const { seed, base, a, b } of cases) {
      const merged = normalize(mergeData(base, a, b));
      for (const key of ["sessions", "books", "plans"] as const) {
        const [old, mine, theirs, all] = [base, a, b, merged].map((data) => new Map((data[key] as Array<{ id: string }>).map((item) => [item.id, item])));
        for (const id of new Set([...old.keys(), ...mine.keys(), ...theirs.keys()])) {
          const [o, x, y] = [old.get(id), mine.get(id), theirs.get(id)];
          const expected = !o || (x && y) || (x && !same(x, o)) || (y && !same(y, o));
          if (o && !x !== !y && expected) conflicts += 1;
          expect(all.has(id), `${seed} ${key} ${id}`).toBe(!!expected);
        }
      }
      for (const side of [a, b]) for (const line of side.notes.split("\n")) if (!base.notes.includes(line)) expect(merged.notes, `${seed}`).toContain(line);
      expect(merged.plans.filter((item) => item.active).length, `${seed}`).toBeLessThanOrEqual(1);
    }
    expect(conflicts).toBeGreaterThan(10);
  });

  it("aynı yer iki yerde değişmedikçe sıra fark etmez", () => {
    for (const { seed, base, a, b } of cases) {
      const [ab, ba] = [mergeData(base, a, b), mergeData(base, b, a)];
      expect(ids(ab.sessions).sort(), `${seed}`).toEqual(ids(ba.sessions).sort());
      expect(ab.notes.split("\n").sort(), `${seed}`).toEqual(ba.notes.split("\n").sort());
      expect(ab.plans.find((item) => item.active)?.id, `${seed}`).toBe(ba.plans.find((item) => item.active)?.id);
      expect(Object.keys(ab.topics).sort()).toEqual(Object.keys(ba.topics).sort());
      for (const id of Object.keys(ab.topics)) {
        if ([a, b].filter((side) => !same(side.topics[id], base.topics[id])).length < 2) expect(ab.topics[id], `${seed}`).toEqual(ba.topics[id]);
      }
    }
  });

  it("ortak geçmiş yokken iki tarafın bütün kayıtları toplanır", () => {
    for (const { seed, a, b } of cases) {
      const merged = mergeData(null, a, b);
      for (const key of ["sessions", "books", "plans"] as const) expect(new Set(ids(merged[key])), `${seed}`).toEqual(new Set([...ids(a[key]), ...ids(b[key])]));
      expect(Object.keys(merged.topics).sort()).toEqual([...new Set([...Object.keys(a.topics), ...Object.keys(b.topics)])].sort());
    }
  });
});

describe("ilk giriş", () => {
  const used = (change: Partial<AppData>) => dataWith({ profile: { ...emptyData().profile, onboarded: true }, ...change });

  it("boş cihaz hesaptakini aynen alır", () => {
    const remote = used({ notes: "a\n\nb\n\nc", settings: { ...emptyData().settings, focus: 50 }, sessions: [{ id: "1", day: "2026-12-23", minutes: 5, subjectId: null, notes: "", createdAt: 1 }] });
    expect(mergeData(null, emptyData(), remote)).toEqual(remote);
    expect(isBlank(emptyData())).toBe(true);
    expect(isBlank(remote)).toBe(false);
  });

  it("ayarlarda hesap geçerlidir; hesap hiç kullanılmamışsa cihaz geçerlidir", () => {
    const local = used({ profile: { ...emptyData().profile, onboarded: true, track: "SOZEL", name: "Cihaz" } });
    const remote = used({ profile: { ...emptyData().profile, onboarded: true, track: "DIL", name: "Hesap" } });
    expect(mergeData(null, local, remote).profile).toMatchObject({ track: "DIL", name: "Hesap" });
    expect(mergeData(null, local, emptyData()).profile).toMatchObject({ track: "SOZEL", name: "Cihaz", onboarded: true });
  });

  it("bir tarafta biten konu bitmiş kalır", () => {
    const [id] = TOPICS;
    const state = (done: boolean) => ({ [id]: { done, doneAt: done ? "2026-12-01" : null, mastery: 2, review: null } });
    expect(mergeData(null, used({ topics: state(true) }), used({ topics: state(false) })).topics[id].done).toBe(true);
    expect(mergeData(null, used({ topics: state(false) }), used({ topics: state(true) })).topics[id].done).toBe(true);
  });
});

it("iki cihazda yazılan not satırlarının ikisi de kalır, silinen satır gider", () => {
  const merge = (base: string, local: string, remote: string) => mergeData(dataWith({ notes: base }), dataWith({ notes: local }), dataWith({ notes: remote })).notes;
  expect(merge("bir\niki", "bir\niki\nüç", "sıfır\nbir\niki")).toBe("sıfır\nbir\niki\nüç");
  expect(merge("bir\niki", "bir", "bir\niki\nüç")).toBe("bir\nüç");
  expect(merge("bir", "", "bir")).toBe("");
});

it("eşitlik anahtar sırasına ve tanımsız alana bakmaz", () => {
  expect(same({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1, d: undefined })).toBe(true);
  expect(same({ a: undefined, b: 1 }, { b: 1, c: 1 })).toBe(false);
  expect(same([1, 2], [2, 1])).toBe(false);
  expect(same(null, {})).toBe(false);
});
