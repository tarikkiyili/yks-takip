import type { Page } from "@playwright/test";
import { setTopicDone } from "../../src/lib/actions";
import { addDays, toDay } from "../../src/lib/dates";
import { buildSchedule } from "../../src/lib/schedule";
import { emptyData } from "../../src/lib/store/defaults";
import type { AppData } from "../../src/lib/store/types";
import { examsForTrack, subjectsForTrack } from "../../src/lib/yks/curriculum";

export const today = toDay(new Date());

/** Uygulamayı dolu gösteren, kişisel olmayan örnek veri. */
export function sampleData(): AppData {
  let data = emptyData();
  data.profile = { ...data.profile, name: "Deniz", onboarded: true, diploma: 88 };
  data.goals = {
    university: "Hacettepe Üniversitesi", department: "Bilgisayar mühendisliği", rank: 25_000, dailyMinutes: 240, dailyQuestions: 120,
    nets: { turkce: 34, sosyal: 14, tyt_matematik: 34, fen: 16, ayt_matematik: 32, fizik: 11, kimya: 10, biyoloji: 10 },
  };
  data.lastBackup = addDays(today, -3);
  const subjects = subjectsForTrack("SAYISAL");
  subjects.forEach((subject, order) => {
    subject.topics.slice(0, Math.round(subject.topics.length * (0.75 - (order % 5) * 0.13))).forEach((topic, index) => {
      const day = addDays(today, -1 - ((index * 5 + order * 3) % 62));
      data = setTopicDone(data, topic.id, true, day);
      data.topics[topic.id] = { ...data.topics[topic.id], mastery: 3 + (index % 3), review: { stage: 1 + (index % 4), next: addDays(today, (index * 3 + order) % 16), last: day } };
    });
  });
  const pending = subjects.flatMap((subject) => subject.topics).filter((topic) => !data.topics[topic.id]?.done);
  const start = addDays(today, -2);
  const items = buildSchedule({ topics: pending, strategy: "balanced", dailyMinutes: 240, weekendMinutes: 300, routines: ["paragraf", "problem"], days: 14, start, pace: 2, exams: examsForTrack("SAYISAL") })
    .map((item, index) => (item.day < today || (item.day === today && index % 2 === 0) ? { ...item, done: true, doneAt: item.day } : item));
  data.plans = [{ id: "plan", name: "Aralık programı", strategy: "balanced", dailyMinutes: 240, weekendMinutes: 300, restDays: [], days: 14, start, active: true, createdAt: 1, items }];
  const ids = subjects.map((subject) => subject.id);
  for (let back = 0; back < 60; back += 1) {
    if (back % 13 === 9) continue;
    const day = addDays(today, -back);
    data.sessions.push({ id: `s${back}a`, day, minutes: 75 + ((back * 37) % 90), subjectId: ids[back % ids.length], notes: back === 0 ? "Problemlerde süreyi iyi kullandım." : "", createdAt: back + 100 });
    data.sessions.push({ id: `s${back}b`, day, minutes: 40 + ((back * 23) % 70), subjectId: ids[(back + 3) % ids.length], notes: "", createdAt: back });
    const total = 70 + ((back * 29) % 80);
    const correct = Math.round(total * (0.62 + ((back * 7) % 30) / 100));
    const wrong = Math.round((total - correct) * 0.7);
    data.questions.push({ id: `q${back}`, day, subjectId: ids[(back * 2) % ids.length], topicId: null, correct, wrong, blank: total - correct - wrong, createdAt: back });
  }
  const weak = ["tyt-matematik", "ayt-fizik", "ayt-matematik"].map((id) => subjects.find((subject) => subject.id === id)!.topics[4].id);
  for (let index = 0; index < 7; index += 1) {
    const day = addDays(today, -7 * (7 - index) + 4);
    data.exams.push({
      id: `tyt${index}`, name: `Türkiye geneli ${index + 1}`, exam: "TYT", day, difficulty: index % 3 === 1 ? "HARD" : "MEDIUM", minutes: 160, notes: "", createdAt: index, weakTopics: weak.slice(0, 1 + (index % 2)),
      sections: [
        { key: "turkce", correct: 26 + index, wrong: 6 - (index % 4) }, { key: "sosyal", correct: 11 + (index % 4), wrong: 4 },
        { key: "tyt_matematik", correct: 21 + index + (index % 2), wrong: 5 }, { key: "fen", correct: 10 + (index % 5), wrong: 3 },
      ],
    });
    if (index > 2) data.exams.push({
      id: `ayt${index}`, name: `AYT provası ${index - 2}`, exam: "AYT", day: addDays(day, 1), difficulty: "HARD", minutes: 175, notes: "", createdAt: index, weakTopics: weak.slice(1),
      sections: [
        { key: "ayt_matematik", correct: 18 + index, wrong: 4 }, { key: "fizik", correct: 5 + (index % 4), wrong: 2 },
        { key: "kimya", correct: 6 + (index % 3), wrong: 3 }, { key: "biyoloji", correct: 6 + (index % 4), wrong: 2 },
      ],
    });
  }
  const mistake = (id: string, subjectId: string, note: string, reason: "bilgi" | "dikkat" | "islem", next: string, solved = false) => ({
    id, subjectId, topicId: subjects.find((subject) => subject.id === subjectId)!.topics[3].id, source: "Türkiye geneli 7, 24. soru", note, answer: "Önce birim çevir, sonra oranla.",
    reason, hasImage: false, solved, next, tries: solved ? 2 : 0, day: addDays(today, -4), createdAt: 1,
  });
  data.mistakes = [
    mistake("m1", "tyt-matematik", "Hız probleminde saati dakikaya çevirmeyi unuttum.", "dikkat", today),
    mistake("m2", "ayt-fizik", "Tork işaretini ters aldım.", "bilgi", today),
    mistake("m3", "ayt-kimya", "Mol hesabında virgül hatası.", "islem", addDays(today, 2)),
    mistake("m4", "tyt-turkce", "Paragrafta asıl düşünceyi yardımcı düşünceyle karıştırdım.", "bilgi", today, true),
  ];
  data.books = [
    { id: "b1", subjectId: "tyt-matematik", name: "TYT Matematik soru bankası", unit: "test", total: 180, done: 112, last: today, createdAt: 1 },
    { id: "b2", subjectId: "tyt-turkce", name: "Paragraf soru bankası", unit: "sayfa", total: 320, done: 248, last: addDays(today, -1), createdAt: 2 },
    { id: "b3", subjectId: "ayt-fizik", name: "AYT Fizik video dersleri", unit: "video", total: 64, done: 21, last: addDays(today, -4), createdAt: 3 },
    { id: "b4", subjectId: null, name: "TYT deneme seti", unit: "deneme", total: 10, done: 10, last: addDays(today, -6), createdAt: 4 },
  ];
  data.calendar = [
    { id: "c1", scope: "DAY", day: today, topicId: null, title: "Fizik etüdü, 17.30", done: false },
    { id: "c2", scope: "MONTH", day: `${today.slice(0, 7)}-01`, topicId: null, title: "Paragraf soru bankasını bitir", done: false },
  ];
  data.todos = [{ id: "t1", text: "Kütüphanede yer ayır", done: true }, { id: "t2", text: "Deneme kulübüne yazıl", done: false }];
  data.notes = "Bu hafta: her gün 20 paragraf, akşam 30 dakika tekrar.";
  return data;
}

export async function seed(page: Page, data: AppData = sampleData()) {
  await page.addInitScript((value) => {
    if (!localStorage.getItem("yks-takip:veri")) localStorage.setItem("yks-takip:veri", value);
  }, JSON.stringify(data));
}

export const stored = (page: Page): Promise<AppData> =>
  page.evaluate(() => JSON.parse(localStorage.getItem("yks-takip:veri") ?? "null"));

export const PAGES = ["", "program/", "takvim/", "hedefler/", "dersler/", "dersler/ayt-matematik/", "tekrar/", "calisma-gunlugu/", "sorular/", "yanlislar/", "kaynaklar/", "denemeler/", "siralama/", "analiz/", "ayarlar/"];
