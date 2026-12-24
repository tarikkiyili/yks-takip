// @vitest-environment node
import { generateKeyPairSync, sign } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LIMITS } from "@/lib/server/api";
import { userOf } from "@/lib/server/auth";
import { emptyData } from "@/lib/store/defaults";
import type { AppData } from "@/lib/store/types";
import { dataWith, tytExam } from "../factory";
import { LEGACY, makeServer } from "./account-kit";

type Server = Awaited<ReturnType<typeof makeServer>>;
let server: Server;
beforeAll(async () => { server = await makeServer(); });
beforeEach(async () => {
  await server.clear();
  await server.db.exec(`drop table if exists "User","Subject","Topic","UserTopicProgress","StudyLog","CalendarEntry","PracticeExam","ExamSectionResult","StudyPlan","StudyPlanItem" cascade; drop type if exists "ExamType","StudyPlanStatus"`);
  server.now = new Date("2026-12-23T09:00:00Z"); // çarşamba
  server.closeUser = async () => {};
});

const TOPIC = "tyt-matematik--rasyonel-sayilar";
const session = (id: string, day: string, minutes = 30) => ({ id, day, minutes, subjectId: null, notes: "gizli not", createdAt: 1 });
const mistake = (id: string) => ({
  id, subjectId: "tyt-matematik", topicId: null, source: "gizli kaynak", note: "gizli not", answer: "", reason: "bilgi" as const,
  hasImage: true, solved: false, next: "2026-12-24", tries: 0, day: "2026-12-23", createdAt: 1,
});
const put = (user: string, data: unknown, version = 0) => server.send(user, "PUT", "veri/", { data, version });
const photo = (user: string, id: string, bytes: Uint8Array = new Uint8Array([1, 2, 3]), type = "image/webp") =>
  server.send(user, "PUT", `foto/${id}/`, bytes, { "content-type": type });
const count = async (table: string) => Number((await server.query(`select count(*)::int as n from ${table}`))[0].n);

describe("oturum ve yalıtım", () => {
  it("oturumsuz her adres 401 döner, yalnızca özet açıktır", async () => {
    for (const [method, path] of [
      ["GET", "veri/"], ["PUT", "veri/"], ["DELETE", "veri/"], ["GET", "gecmis/"], ["GET", "gecmis/2026-12-23/"], ["GET", "foto/"], ["GET", "foto/a/"], ["PUT", "foto/a/"],
      ["GET", "paylas/"], ["POST", "paylas/"], ["DELETE", "paylas/"], ["GET", "grup/"], ["POST", "grup/"], ["DELETE", "grup/x/"], ["GET", "silindi/?kim=a"], ["GET", "yok/"], ["POST", "ozet/"],
    ]) expect((await server.send(null, method, path, method === "PUT" || method === "POST" ? "{}" : undefined)).status, `${method} ${path}`).toBe(401);
    expect((await server.send(null, "GET", "ozet/?k=yok")).status).toBe(404);
  });

  it("biri ötekinin verisine, geçmişine, fotoğrafına ve grubuna erişemez", async () => {
    await put("a", dataWith({ notes: "a'nın", mistakes: [mistake("m1")] }));
    await photo("a", "m1");
    const { id } = await server.json("a", "POST", "grup/", { name: "Sınıf", member: "Ali" });
    expect(await server.json("b", "GET", "veri/")).toEqual({ data: null, version: 0 });
    expect((await put("b", dataWith({ notes: "b'nin" }), 1)).status).toBe(409);
    expect((await server.send("b", "GET", "gecmis/2026-12-23/")).status).toBe(404);
    expect((await server.send("b", "GET", "foto/m1/")).status).toBe(404);
    expect(await server.json("b", "GET", "foto/")).toEqual({ ids: [] });
    expect(await server.json("b", "GET", "grup/")).toEqual({ groups: [] });
    await server.send("b", "DELETE", `grup/${id}/`);
    await server.send("b", "DELETE", "veri/");
    expect((await server.json("a", "GET", "veri/")).data.notes).toBe("a'nın");
    expect((await server.json("a", "GET", "grup/")).groups).toHaveLength(1);
    // Aynı kimlikli fotoğraf ötekininkinin üstüne yazmaz.
    await put("b", dataWith(), 1);
    expect((await photo("b", "m1", new Uint8Array([9]))).status).toBe(200);
    expect([...new Uint8Array(await (await server.send("a", "GET", "foto/m1/")).arrayBuffer())]).toEqual([1, 2, 3]);
  });

  it("sorgu metnine sızılamaz", async () => {
    await put("a", emptyData());
    const evil = `x'; drop table yks_state; --`;
    await server.send(evil, "GET", "veri/");
    await server.send("a", "GET", `ozet/?k=${encodeURIComponent(evil)}`);
    await server.send("a", "GET", `gecmis/${encodeURIComponent(evil)}/`);
    await server.send("a", "POST", "grup/", { member: evil, name: evil });
    expect(await count("yks_state")).toBe(1);
    expect((await server.json("a", "GET", "grup/")).groups[0].name).toBe(evil);
  });
});

describe("kimlik", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = (claims: object, key = privateKey) => {
    const now = Math.floor(Date.now() / 1000);
    const text = `${part({ alg: "RS256", typ: "JWT", kid: "ins_1", cat: "cl_B7d4PD111AAA" })}.${part({ iss: "https://x.clerk.accounts.dev", sub: "user_1", sid: "s", iat: now - 5, nbf: now - 5, exp: now + 60, ...claims })}`;
    return `${text}.${sign("RSA-SHA256", Buffer.from(text), key).toString("base64url")}`;
  };
  const ask = (headers: Record<string, string>) => userOf(new Request("http://yerel/api/veri/", { headers }));
  beforeAll(() => { process.env.CLERK_JWT_KEY = publicKey.export({ type: "spki", format: "pem" }).toString(); });

  it("geçerli anahtar kullanıcıyı verir; çerez, sahte, eski ve yarım oturum vermez", async () => {
    expect(await ask({ authorization: `Bearer ${token({})}` })).toBe("user_1");
    expect(await ask({})).toBeNull();
    expect(await ask({ cookie: `__session=${token({})}` })).toBeNull();
    expect(await ask({ authorization: "Bearer bozuk" })).toBeNull();
    expect(await ask({ authorization: `Bearer ${token({ exp: 1000 })}` })).toBeNull();
    expect(await ask({ authorization: `Bearer ${token({ v: 2, sts: "pending" })}` })).toBeNull();
    expect(await ask({ authorization: `Bearer ${token({}, generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey)}` })).toBeNull();
  });
});

describe("veri", () => {
  it("sürüm uyuşmazsa 409 ile günceli döner, uyuşursa ilerler", async () => {
    expect(await (await put("a", dataWith({ notes: "1" }))).json()).toEqual({ version: 1 });
    expect(await (await put("a", dataWith({ notes: "2" }), 1)).json()).toEqual({ version: 2 });
    const late = await put("a", dataWith({ notes: "3" }), 1);
    expect(late.status).toBe(409);
    expect(await late.json()).toMatchObject({ version: 2, data: { notes: "2" } });
    expect(await server.json("a", "GET", "veri/?surum=2")).toEqual({ version: 2 });
    expect((await server.json("a", "GET", "veri/?surum=1")).data.notes).toBe("2");
    // Geçmişe reddedilen yazma girmez.
    expect((await server.json("a", "GET", "gecmis/2026-12-23/")).data.notes).toBe("2");
  });

  it("aynı anda iki ilk yazmadan yalnızca biri geçer", async () => {
    const replies = await Promise.all(["x", "y", "z"].map((notes) => put("a", dataWith({ notes }))));
    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409, 409]);
    const same = await Promise.all(["x", "y"].map((notes) => put("a", dataWith({ notes }), 1)));
    expect(same.map((reply) => reply.status).sort()).toEqual([200, 409]);
  });

  it("bozuk ve büyük gövdeyi reddeder", async () => {
    for (const body of ["", "{", "null", "[]", `{"version":0}`, JSON.stringify({ data: "x", version: 0 }), JSON.stringify({ data: emptyData() }),
      JSON.stringify({ data: emptyData(), version: -1 }), JSON.stringify({ data: emptyData(), version: "1" }), JSON.stringify({ data: { ...emptyData(), version: 9 }, version: 0 })]) {
      expect((await server.send("a", "PUT", "veri/", body)).status, body.slice(0, 40)).toBe(400);
    }
    // Sınır harf değil bayt sayar.
    expect((await server.send("a", "PUT", "veri/", "ş".repeat(LIMITS.data / 2 + 1))).status).toBe(413);
    expect(await count("yks_state")).toBe(0);
  });

  it("veritabanının kabul etmediği karakterler kaydı durdurmaz", async () => {
    const notes = `a\0b${"😀".slice(0, 1)}c😀 \\u0000`;
    expect((await put("a", dataWith({ notes }))).status).toBe(200);
    expect((await server.json("a", "GET", "veri/")).data.notes).toBe("abc😀 \\u0000");
  });

  it("14 günlük geçmiş tutar ve eski günü verir", async () => {
    for (let day = 1; day <= 20; day += 1) {
      server.now = new Date(Date.UTC(2026, 11, day, 9));
      await put("a", dataWith({ notes: `gün ${day}` }), day - 1);
    }
    const { days } = await server.json("a", "GET", "gecmis/");
    expect(days).toHaveLength(14);
    expect([days[0], days.at(-1)]).toEqual(["2026-12-20", "2026-12-07"]);
    expect((await server.json("a", "GET", "gecmis/2026-12-10/")).data.notes).toBe("gün 10");
    expect((await server.send("a", "GET", "gecmis/2026-12-01/")).status).toBe(404);
    expect((await server.send("a", "GET", "gecmis/dun/")).status).toBe(400);
  });

  it("geçmişin günü İstanbul'a göredir", async () => {
    server.now = new Date("2026-12-23T21:30:00Z");
    await put("a", emptyData());
    expect(await server.json("a", "GET", "gecmis/")).toEqual({ days: ["2026-12-24"] });
  });
});

describe("eski sürümden aktarma", () => {
  const seed = async () => {
    await server.db.exec(LEGACY);
    await server.db.exec(`
      insert into "User" (id, "clerkId", email, name, "dailyStudyMinutes", "examTrack", "themeMode", "onboardingCompleted") values ('u1','a','a@x','Ayşe',150,'ESIT_AGIRLIK','DARK',true), ('u2','b','b@x','Boş',null,'SAYISAL','LIGHT',false);
      insert into "UserTopicProgress" values ('p1','u1','t1',true,4,'2026-10-05 22:30:00');
      insert into "StudyLog" (id,"userId","studyDate","durationMinutes",notes) values ('l1','u1','2026-10-05 12:00:00',45,'not'), ('l2','u1','2026-10-05 21:00:00',15,null);
      insert into "CalendarEntry" (id,"userId","topicId","topicName",date,granularity,"weekOfMonth") values
        ('c1','u1','t1','Rasyonel Sayılar','2026-10-05 00:00:00','DAY',null), ('c2','u1','t1','Rasyonel Sayılar','2026-10-01 00:00:00','WEEK',1),
        ('c3','u1','t2','Artık olmayan konu','2026-10-01 00:00:00','WEEK',3), ('c4','u1','t1','Rasyonel Sayılar','2026-10-01 00:00:00','MONTH',null);
      insert into "PracticeExam" (id,"userId",name,"examType","examDate","durationMinutes",notes) values ('e1','u1','Özdebir','TYT','2026-10-05 12:00:00',165,'iyi');
      insert into "ExamSectionResult" values ('r1','e1','turkce',30,5,0), ('r2','e1','fen',10,2,1);
      insert into "StudyPlan" (id,"userId",name,"dailyMinutes","dayCount","startDate",status,"updatedAt") values ('pl0','u1','Arşiv',90,7,'2026-09-01 12:00:00','ARCHIVED','2026-12-01'), ('pl1','u1','Şimdiki',120,7,'2026-10-05 12:00:00','ACTIVE','2026-10-05');
      insert into "StudyPlanItem" (id,"planId","topicId","topicName","scheduledDate","estimatedMinutes",completed,"completedAt") values ('i1','pl1','t1','Rasyonel Sayılar','2026-10-06 12:00:00',60,true,'2026-10-06 21:10:00');
    `);
  };
  const dump = () => server.query(`select (select jsonb_agg(to_jsonb(u)) from "User" u) u, (select jsonb_agg(to_jsonb(u)) from "CalendarEntry" u) c, (select jsonb_agg(to_jsonb(u)) from "StudyPlanItem" u) i, (select jsonb_agg(to_jsonb(u)) from "StudyLog" u) l`);

  it("her kaydı doğru güne ve konuya taşır, eski tabloları değiştirmez", async () => {
    await seed();
    const before = await dump();
    const reply = await server.json("a", "GET", "veri/");
    const data = reply.data as AppData;
    expect(reply).toMatchObject({ version: 1, imported: true });
    expect(data.profile).toMatchObject({ name: "Ayşe", track: "ESIT_AGIRLIK", onboarded: true });
    expect([data.settings.mode, data.goals.dailyMinutes]).toEqual(["dark", 150]);
    expect(data.topics[TOPIC]).toMatchObject({ done: true, mastery: 4, doneAt: "2026-10-06" });
    expect(data.topics[TOPIC].review?.next).toBeTruthy();
    expect(data.sessions.map(({ day, minutes }) => [day, minutes])).toEqual([["2026-10-05", 45], ["2026-10-06", 15]]);
    // 1 Ekim 2026 perşembe: ızgaranın ilk satırı 28 Eylül'de başlar.
    expect(Object.fromEntries(data.calendar.map((item) => [item.id, [item.scope, item.day, item.topicId]]))).toEqual({
      c1: ["DAY", "2026-10-05", TOPIC], c2: ["WEEK", "2026-09-28", TOPIC], c3: ["WEEK", "2026-10-12", null], c4: ["MONTH", "2026-10-01", TOPIC],
    });
    expect(data.exams[0]).toMatchObject({ name: "Özdebir", day: "2026-10-05", minutes: 165, notes: "iyi", sections: [{ key: "turkce", correct: 30, wrong: 5 }, { key: "fen", correct: 10, wrong: 2 }] });
    expect(data.plans.map((plan) => [plan.name, plan.active])).toEqual([["Şimdiki", true], ["Arşiv", false]]);
    expect(data.plans[0].items[0]).toMatchObject({ topicId: TOPIC, day: "2026-10-06", minutes: 60, done: true, doneAt: "2026-10-07" });
    expect(await dump()).toEqual(before);
  });

  it("bir kez yapılır; aynı anda açılan iki cihaz aynı veriyi alır", async () => {
    await seed();
    const [one, two] = await Promise.all([server.json("a", "GET", "veri/"), server.json("a", "GET", "veri/")]);
    expect(two.data.sessions).toEqual(one.data.sessions);
    expect([one.imported, two.imported].filter(Boolean)).toHaveLength(1);
    await put("a", dataWith({ notes: "yeni" }), 1);
    const later = await server.json("a", "GET", "veri/");
    expect([later.imported, later.data.notes, later.data.sessions]).toEqual([undefined, "yeni", []]);
  });

  it("kullanılmamış eski hesap karşılama adımını görür", async () => {
    await seed();
    expect((await server.json("b", "GET", "veri/")).data.profile.onboarded).toBe(false);
  });

  it("silince eski hesap da silinir, yeniden girişte geri gelmez", async () => {
    await seed();
    await server.send("a", "GET", "veri/");
    await server.send("a", "DELETE", "veri/");
    expect(await server.json("a", "GET", "veri/")).toEqual({ data: null, version: 2 });
    expect((await server.query(`select "clerkId" from "User"`)).map((row) => row.clerkId)).toEqual(["b"]);
    expect(await count(`"StudyLog"`)).toBe(0);
    // Aktarılmadan silen için de aynısı geçerlidir.
    await server.send("b", "DELETE", "veri/");
    expect((await server.json("b", "GET", "veri/")).data).toBeNull();
  });
});

describe("silme", () => {
  it("hesaba ait hiçbir satır bırakmaz ve yolda kalan yazmayı kabul etmez", async () => {
    await put("a", dataWith({ mistakes: [mistake("m1")] }));
    await photo("a", "m1");
    await server.send("a", "POST", "paylas/");
    await server.send("a", "POST", "grup/", { name: "G", member: "A" });
    await server.send("a", "DELETE", "veri/");
    for (const table of ["yks_history", "yks_image", "yks_share", "yks_group", "yks_member"]) expect(await count(table), table).toBe(0);
    expect((await put("a", dataWith({ notes: "eski" }), 1)).status).toBe(409);
    expect((await photo("a", "m1")).status).toBe(409);
    expect(await count("yks_history") + await count("yks_image")).toBe(0);
    expect((await put("a", dataWith({ notes: "yeni" }), 2)).status).toBe(200);
  });

  it("kullanıcı en son silinir; silinemezse söylenir ve yinelenebilir", async () => {
    await put("a", emptyData());
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const states: unknown[] = [];
    server.closeUser = async (id) => {
      states.push([id, (await server.query(`select data from yks_state where user_id = $1`, [id]))[0].data]);
      if (states.length === 1) throw new Error("ulaşılamadı");
    };
    expect(await server.json("a", "DELETE", "veri/")).toEqual({ closed: false });
    expect(await server.json("a", "DELETE", "veri/")).toEqual({ closed: true });
    expect(states).toEqual([["a", null], ["a", null]]);
    expect(await server.json("b", "GET", "silindi/?kim=a")).toEqual({ gone: true });
    expect(await server.json("b", "GET", "silindi/?kim=yok")).toEqual({ gone: false });
    log.mockRestore();
  });
});

describe("fotoğraf", () => {
  beforeEach(async () => { await put("a", dataWith({ mistakes: [mistake("m1")] })); });

  it("türü, boyutu ve kimliği denetler", async () => {
    expect((await photo("a", "m1")).status).toBe(200);
    const saved = await server.send("a", "GET", "foto/m1/");
    expect([saved.headers.get("content-type"), saved.headers.get("x-content-type-options")]).toEqual(["image/webp", "nosniff"]);
    expect((await photo("a", "m1", new Uint8Array([1]), "text/html")).status).toBe(415);
    expect((await photo("a", "m1", new Uint8Array([1]), "image/svg+xml")).status).toBe(415);
    expect((await photo("a", "m1", new Uint8Array(LIMITS.image + 1))).status).toBe(413);
    expect((await photo("a", "m1", new Uint8Array())).status).toBe(400);
    expect((await photo("a", "a.b")).status).toBe(400);
  });

  it("alan dolunca reddeder, var olanı değiştirmeye izin verir", async () => {
    const { imageTotal } = LIMITS;
    LIMITS.imageTotal = 10;
    try {
      expect((await photo("a", "m1", new Uint8Array(8))).status).toBe(200);
      expect((await photo("a", "m2", new Uint8Array(3))).status).toBe(413);
      expect((await photo("a", "m1", new Uint8Array(10))).status).toBe(200);
      expect((await photo("b", "m2", new Uint8Array(3))).status).toBe(409); // kaydı olmayan hesap
    } finally {
      LIMITS.imageTotal = imageTotal;
    }
  });

  it("sorusu silinen fotoğraf, geçmişte geçtiği sürece durur", async () => {
    await photo("a", "m1");
    await photo("a", "kayitsiz");
    await server.query(`update yks_image set created_at = now() - interval '3 days'`);
    server.now = new Date("2026-12-24T09:00:00Z");
    await put("a", emptyData(), 1);
    expect(await server.json("a", "GET", "foto/")).toEqual({ ids: ["m1"] });
    server.now = new Date("2027-01-07T09:00:00Z");
    await put("a", emptyData(), 2);
    expect(await server.json("a", "GET", "foto/")).toEqual({ ids: [] });
  });
});

describe("paylaşım", () => {
  it("bağlantı açılır, yenilenir ve kapanır", async () => {
    await put("a", emptyData());
    const { token } = await server.json("a", "POST", "paylas/");
    expect(token).toMatch(/^[\w-]{32}$/);
    expect(await server.json("a", "GET", "paylas/")).toEqual({ token });
    expect((await server.send(null, "GET", `ozet/?k=${token}`)).status).toBe(200);
    const fresh = await server.json("a", "POST", "paylas/");
    expect((await server.send(null, "GET", `ozet/?k=${token}`)).status).toBe(404);
    expect((await server.send(null, "GET", `ozet/?k=${fresh.token}`)).status).toBe(200);
    await server.send("a", "DELETE", "paylas/");
    expect((await server.send(null, "GET", `ozet/?k=${fresh.token}`)).status).toBe(404);
  });

  it("not, kaynak, fotoğraf ve kimlik sızdırmaz", async () => {
    await put("user_gizli", dataWith({
      profile: { ...emptyData().profile, name: "Ayşe" }, notes: "gizli not", mistakes: [mistake("gizli-foto")], sessions: [session("s", "2026-12-23")],
      exams: [{ ...tytExam("1", "2026-12-20", [30, 10, 20, 10]), notes: "gizli not" }], todos: [{ id: "t", text: "gizli iş", done: false }],
    }));
    const { token } = await server.json("user_gizli", "POST", "paylas/");
    const text = await (await server.send(null, "GET", `ozet/?k=${token}`)).text();
    expect(text).not.toContain("gizli");
    expect(JSON.parse(text)).toMatchObject({ name: "Ayşe", today: "2026-12-23", exams: [{ name: "Deneme 1", net: 70 }] });
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(["days", "exams", "examDay", "goals", "name", "progress", "streak", "subjects", "today", "track"].sort());
  });
});

describe("grup", () => {
  const make = async (user = "a") => {
    await server.send(user, "POST", "grup/", { name: "Sınıf", member: user });
    return (await server.json(user, "GET", "grup/")).groups.at(-1) as { id: string; code: string };
  };
  const join = (user: string, code: string, member = user) => server.send(user, "POST", "grup/", { code, member });

  it("kodla katılınır, ayrılınır; kuran kapatınca herkesten kalkar", async () => {
    const { id, code } = await make();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect((await join("b", `${code.slice(0, 4).toLowerCase()}-${code.slice(4)} `)).status).toBe(200);
    expect((await join("c", code)).status).toBe(200);
    expect((await join("d", "YANLIS22")).status).toBe(404);
    const [group] = (await server.json("b", "GET", "grup/")).groups;
    expect(group.owner).toBe(false);
    expect(group.members.map((member: { name: string; me: boolean }) => [member.name, member.me])).toEqual([["a", false], ["b", true], ["c", false]]);
    // Üyelerin kimliği dışarı verilmez.
    expect(Object.keys(group.members[0]).sort()).toEqual(["me", "minutes", "name", "questions", "today"]);
    await server.send("b", "DELETE", `grup/${id}/`);
    expect((await server.json("a", "GET", "grup/")).groups[0].members).toHaveLength(2);
    await server.send("a", "DELETE", `grup/${id}/`);
    expect((await server.json("c", "GET", "grup/")).groups).toEqual([]);
  });

  it("sınırları uygular, üye adını değiştirebilir", async () => {
    const { code } = await make();
    for (const input of [{}, { member: "  " }, { member: "x" }, { member: "x", name: "\n" }]) expect((await server.send("b", "POST", "grup/", input)).status).toBe(400);
    expect((await server.send("b", "POST", "grup/", { member: "x", name: "y".repeat(20_000) })).status).toBe(413);
    for (let index = 1; index < LIMITS.groups; index += 1) await make();
    expect((await server.send("a", "POST", "grup/", { name: "Fazla", member: "a" })).status).toBe(400);
    expect((await join("a", code, "Yeni ad")).status).toBe(200);
    const { members } = LIMITS;
    LIMITS.members = 2;
    try {
      expect((await join("b", code)).status).toBe(200);
      expect((await join("c", code)).status).toBe(400);
      expect((await join("b", code, "B2")).status).toBe(200);
    } finally {
      LIMITS.members = members;
    }
    expect((await server.json("b", "GET", "grup/")).groups[0].members.map((row: { name: string }) => row.name)).toEqual(["Yeni ad", "B2"]);
  });

  it("hafta pazartesi 00.00'da, İstanbul saatiyle başlar", async () => {
    await put("a", dataWith({ sessions: [session("1", "2026-12-20", 100), session("2", "2026-12-21", 10), session("3", "2026-12-23", 5)] }));
    await make();
    const me = async () => (await server.json("a", "GET", "grup/")).groups[0].members[0];
    expect(await me()).toMatchObject({ minutes: 15, today: 5 });
    server.now = new Date("2026-12-23T21:00:00Z");
    expect(await me()).toMatchObject({ minutes: 15, today: 0 });
    server.now = new Date("2026-12-27T20:59:59Z");
    expect(await me()).toMatchObject({ minutes: 15 });
    server.now = new Date("2026-12-27T21:00:00Z");
    expect(await me()).toMatchObject({ minutes: 0 });
  });
});
