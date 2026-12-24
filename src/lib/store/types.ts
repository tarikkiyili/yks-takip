import type { DayKey } from "@/lib/dates";
import type { ExamType, Track } from "@/lib/yks/curriculum";
import type { RoutineKey, ScheduleStrategy, SubjectMode } from "@/lib/schedule";

export type ThemeMode = "system" | "light" | "dark";
export type TextSize = "small" | "normal" | "large";

export interface Review {
  /** Tamamlanan tekrar basamağı; REVIEW_STEPS dizisinde sıradaki aralık. */
  stage: number;
  /** null: tekrar dizisi bitti. */
  next: DayKey | null;
  last: DayKey | null;
}

export interface TopicState {
  done: boolean;
  doneAt: DayKey | null;
  /** Kendine verdiği hâkimiyet puanı, 1-5 */
  mastery: number | null;
  review: Review | null;
}

export interface PlanItem {
  id: string;
  /** routine: her gün yinelenen paragraf ve problem çalışması veya bitmiş bir konunun tekrarı */
  kind: "topic" | "exam" | "routine";
  topicId: string | null;
  title: string;
  day: DayKey;
  minutes: number;
  /** Uzun konular birden çok oturuma bölünür. */
  part: number;
  parts: number;
  done: boolean;
  doneAt: DayKey | null;
}

export interface Plan {
  id: string;
  name: string;
  strategy: ScheduleStrategy;
  dailyMinutes: number;
  weekendMinutes: number;
  restDays: number[];
  days: number;
  start: DayKey;
  active: boolean;
  createdAt: number;
  items: PlanItem[];
}

export interface PlanPreference {
  strategy: ScheduleStrategy;
  /** 0: sınava kadar */
  days: number;
  /** null: hafta içiyle aynı */
  weekendMinutes: number | null;
  routines: RoutineKey[];
  pace: number;
  withExams: boolean;
  restDays: number[];
  modes: Record<string, SubjectMode>;
}

export interface CalendarEntry {
  id: string;
  scope: "DAY" | "WEEK" | "MONTH";
  /** DAY: o gün, WEEK: haftanın pazartesisi, MONTH: ayın ilk günü */
  day: DayKey;
  topicId: string | null;
  title: string;
  done: boolean;
}

export interface SectionScore {
  key: string;
  correct: number;
  wrong: number;
  parts?: Record<string, { correct: number; wrong: number }>;
}

export type Difficulty = "EASY" | "MEDIUM" | "HARD";

export interface PracticeExam {
  id: string;
  name: string;
  exam: ExamType;
  day: DayKey;
  difficulty: Difficulty;
  minutes: number | null;
  notes: string;
  sections: SectionScore[];
  /** Yanlış veya boş bırakılan konular */
  weakTopics: string[];
  createdAt: number;
}

export interface StudySession {
  id: string;
  day: DayKey;
  minutes: number;
  subjectId: string | null;
  notes: string;
  createdAt: number;
}

export interface QuestionLog {
  id: string;
  day: DayKey;
  subjectId: string;
  topicId: string | null;
  correct: number;
  wrong: number;
  blank: number;
  createdAt: number;
}

export type MistakeReason = "bilgi" | "dikkat" | "islem" | "yorum" | "sure";

export interface Mistake {
  id: string;
  subjectId: string;
  topicId: string | null;
  source: string;
  note: string;
  answer: string;
  reason: MistakeReason;
  hasImage: boolean;
  solved: boolean;
  /** Yeniden çözmek için uygun olduğu gün */
  next: DayKey;
  tries: number;
  day: DayKey;
  createdAt: number;
}

export type BookUnit = "test" | "sayfa" | "deneme" | "video";

/** Soru bankası, konu kitabı, deneme seti veya video dizisi. */
export interface Book {
  id: string;
  subjectId: string | null;
  name: string;
  unit: BookUnit;
  total: number;
  done: number;
  last: DayKey | null;
  createdAt: number;
}

export interface Todo {
  id: string;
  text: string;
  done: boolean;
}

export interface Goals {
  university: string;
  department: string;
  rank: number | null;
  /** Bölüm anahtarı -> hedef net */
  nets: Record<string, number>;
  dailyMinutes: number;
  dailyQuestions: number;
}

export interface Profile {
  name: string;
  track: Track;
  diploma: number | null;
  placedLastYear: boolean;
  examDay: DayKey;
  onboarded: boolean;
}

export interface Settings {
  accent: string;
  mode: ThemeMode;
  textSize: TextSize;
  sound: boolean;
  autoReview: boolean;
  focus: number;
  shortBreak: number;
  longBreak: number;
  rounds: number;
}

export interface AppData {
  version: 1;
  profile: Profile;
  settings: Settings;
  goals: Goals;
  topics: Record<string, TopicState>;
  plans: Plan[];
  planPreference: PlanPreference;
  calendar: CalendarEntry[];
  exams: PracticeExam[];
  sessions: StudySession[];
  questions: QuestionLog[];
  mistakes: Mistake[];
  books: Book[];
  todos: Todo[];
  notes: string;
  lastBackup: DayKey | null;
}

/** AppData içindeki, kimlikli kayıt tutan listeler. */
export type ListKey =
  | "plans" | "calendar" | "exams" | "sessions" | "questions" | "mistakes" | "books" | "todos";
