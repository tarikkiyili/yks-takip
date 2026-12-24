import type { AppData } from "./types";

/** 2027-YKS: TYT 19 Haziran, AYT ve YDT 20 Haziran. */
export const DEFAULT_EXAM_DAY = "2027-06-19";
export const DEFAULT_ACCENT = "#0b63d8";

export function emptyData(): AppData {
  return {
    version: 1,
    profile: {
      name: "",
      track: "SAYISAL",
      diploma: null,
      placedLastYear: false,
      examDay: DEFAULT_EXAM_DAY,
      onboarded: false,
    },
    settings: {
      accent: DEFAULT_ACCENT,
      mode: "system",
      textSize: "normal",
      sound: true,
      autoReview: true,
      focus: 25,
      shortBreak: 5,
      longBreak: 15,
      rounds: 4,
    },
    goals: {
      university: "",
      department: "",
      rank: null,
      nets: {},
      dailyMinutes: 180,
      dailyQuestions: 100,
    },
    topics: {},
    plans: [],
    planPreference: {
      strategy: "balanced",
      days: 7,
      weekendMinutes: null,
      routines: ["paragraf", "problem"],
      pace: 2,
      withExams: true,
      restDays: [],
      modes: {},
    },
    calendar: [],
    exams: [],
    sessions: [],
    questions: [],
    mistakes: [],
    books: [],
    todos: [],
    notes: "",
    lastBackup: null,
  };
}
