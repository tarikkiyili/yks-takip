import { describe, expect, it } from "vitest";
import { examsForTrack, getSubject, getTopic, SUBJECTS, subjectsForTrack, TRACKS } from "@/lib/yks/curriculum";
import { SECTIONS, sectionsFor } from "@/lib/yks/sections";

describe("müfredat", () => {
  it("ders ve konu kimlikleri benzersizdir", () => {
    const subjects = SUBJECTS.map((subject) => subject.id);
    const topics = SUBJECTS.flatMap((subject) => subject.topics.map((topic) => topic.id));
    expect(new Set(subjects).size).toBe(subjects.length);
    expect(new Set(topics).size).toBe(topics.length);
  });
  it("her konu kendi dersine bağlıdır ve geçerli ölçülere sahiptir", () => {
    for (const subject of SUBJECTS) {
      expect(subject.topics.length, subject.id).toBeGreaterThan(0);
      for (const topic of subject.topics) {
        expect(getTopic(topic.id)?.subjectId).toBe(subject.id);
        expect(topic.name.trim()).toBe(topic.name);
        expect(topic.length).toBeGreaterThan(0);
        expect(topic.level).toBeGreaterThan(0);
      }
    }
  });
  it("test bölümleri var olan derslere bağlıdır; alt dersler toplam soru sayısını verir", () => {
    for (const section of SECTIONS) {
      for (const id of section.subjectIds) expect(getSubject(id), id).toBeDefined();
      if (section.parts) expect(section.parts.reduce((sum, part) => sum + part.max, 0)).toBe(section.max);
    }
  });
  it("sınavların soru sayısı doğrudur", () => {
    const total = (exam: "TYT" | "AYT" | "YDT", track: (typeof TRACKS)[number]["value"]) =>
      sectionsFor(exam, track).reduce((sum, section) => sum + section.max, 0);
    expect(total("TYT", "SAYISAL")).toBe(120);
    for (const track of ["SAYISAL", "ESIT_AGIRLIK", "SOZEL"] as const) expect(total("AYT", track)).toBe(80);
    expect(total("YDT", "DIL")).toBe(80);
  });
  it.each(TRACKS.map((track) => track.value))("%s: dersler, alanın sınavlarını kapsar", (track) => {
    const exams = new Set(subjectsForTrack(track).map((subject) => subject.exam));
    expect([...exams].sort()).toEqual([...examsForTrack(track)].sort());
    const ids = new Set(subjectsForTrack(track).map((subject) => subject.id));
    for (const exam of examsForTrack(track)) {
      for (const section of sectionsFor(exam, track)) for (const id of section.subjectIds) expect(ids.has(id), id).toBe(true);
    }
  });
});
