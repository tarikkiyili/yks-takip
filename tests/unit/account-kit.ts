import { PGlite } from "@electric-sql/pglite";
import { handle } from "@/lib/server/api";
import type { Query } from "@/lib/server/db";
import { SCHEMA } from "@/lib/server/schema";

/** Bellek içi Postgres; `now` ile sunucunun saati ayarlanır. */
export async function makeServer() {
  const db = new PGlite();
  for (const statement of SCHEMA) await db.exec(statement);
  const query: Query = async (sql, args = []) => (await db.query<Record<string, unknown>>(sql, args)).rows;
  const server = {
    db, query, now: new Date("2026-12-23T09:00:00Z"),
    closeUser: async (_userId: string) => {}, // eslint-disable-line @typescript-eslint/no-unused-vars
    send: (userId: string | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Response> => {
      const raw = body === undefined || typeof body === "string" || body instanceof Uint8Array ? body : JSON.stringify(body);
      const request = new Request(`http://yerel/api/${path}`, { method, body: raw as BodyInit, headers });
      return server.handle(request, userId);
    },
    handle: (request: Request, userId: string | null): Promise<Response> => {
      const path = new URL(request.url).pathname.split("/").filter(Boolean).slice(1).map(decodeURIComponent);
      return handle(request, path, { query, userId, now: server.now, closeUser: (id) => server.closeUser(id) });
    },
    json: async (userId: string | null, method: string, path: string, body?: unknown): Promise<any> => (await server.send(userId, method, path, body)).json(), // eslint-disable-line @typescript-eslint/no-explicit-any
    clear: () => db.exec("truncate yks_state, yks_history, yks_image, yks_share, yks_group, yks_member"),
  };
  return server;
}

/** Eski sürümün tabloları (git: 2dcb362, prisma/schema.prisma). */
export const LEGACY = `
  create type "ExamType" as enum ('TYT','AYT');
  create type "StudyPlanStatus" as enum ('ACTIVE','ARCHIVED');
  create table "User" (id text primary key, "clerkId" text unique, email text, name text, "dailyStudyMinutes" int, "examTrack" text default 'SAYISAL',
    "themeColorHex" text default '#7c3aed', "themeMode" text default 'LIGHT', "onboardingCompleted" boolean default false);
  create table "Subject" (id text primary key, name text, "examType" "ExamType");
  create table "Topic" (id text primary key, name text, "subjectId" text references "Subject"(id) on delete cascade);
  create table "UserTopicProgress" (id text primary key, "userId" text references "User"(id) on delete cascade, "topicId" text, completed boolean, mastery int, "completedAt" timestamp(3));
  create table "StudyLog" (id text primary key, "userId" text references "User"(id) on delete cascade, "studyDate" timestamp(3), "durationMinutes" int, notes text, "createdAt" timestamp(3) default now());
  create table "CalendarEntry" (id text primary key, "userId" text references "User"(id) on delete cascade, "topicId" text, "topicName" text, date timestamp(3), granularity text, "weekOfMonth" int, completed boolean default false, "createdAt" timestamp(3) default now());
  create table "PracticeExam" (id text primary key, "userId" text references "User"(id) on delete cascade, name text, "examType" "ExamType", "examDate" timestamp(3), "durationMinutes" int, difficulty text default 'MEDIUM', notes text, "createdAt" timestamp(3) default now());
  create table "ExamSectionResult" (id text primary key, "examId" text references "PracticeExam"(id) on delete cascade, "sectionKey" text, correct int, wrong int, "order" int default 0);
  create table "StudyPlan" (id text primary key, "userId" text references "User"(id) on delete cascade, name text, strategy text default 'balanced', "dailyMinutes" int, "dayCount" int, "startDate" timestamp(3), status "StudyPlanStatus" default 'ACTIVE', "createdAt" timestamp(3) default now(), "updatedAt" timestamp(3) default now());
  create table "StudyPlanItem" (id text primary key, "planId" text references "StudyPlan"(id) on delete cascade, "topicId" text, "topicName" text, "scheduledDate" timestamp(3), "estimatedMinutes" int, "order" int default 0, completed boolean default false, "completedAt" timestamp(3));
  insert into "Subject" values ('s1','Matematik','TYT');
  insert into "Topic" values ('t1','Rasyonel Sayılar','s1'), ('t2','Artık olmayan konu','s1');
`;
