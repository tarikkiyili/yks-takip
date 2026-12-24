import { randomBytes, randomInt } from "node:crypto";
import { addDays, weekStart } from "@/lib/dates";
import { byNewest, totalNet } from "@/lib/exams";
import { activeDays, allProgress, dayStats, streakOf, sumProgress } from "@/lib/stats";
import { InvalidDataError, normalize } from "@/lib/store/normalize";
import type { AppData } from "@/lib/store/types";
import type { Query } from "./db";
import { istanbulDay, readLegacy } from "./legacy";

export const LIMITS = {
  data: 3_500_000, image: 1_500_000, imageTotal: 10_000_000, history: 14, groups: 5, members: 40,
};
const IMAGE_TYPES = ["image/webp", "image/png", "image/jpeg"];
const ID = /^[\w-]{1,64}$/;
const CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (status: number, error: string) => json({ error }, status);
const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";

/** Gövdeyi sınırı aşar aşmaz bırakır; büyük istek belleği doldurmaz. Aşarsa null. */
async function readBody(request: Request, max: number): Promise<Buffer | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  for (let part = await reader?.read(); part && !part.done; part = await reader?.read()) {
    size += part.value.length;
    if (size > max) {
      await reader?.cancel().catch(() => {});
      return null;
    }
    chunks.push(part.value);
  }
  return Buffer.concat(chunks);
}

function parse(bytes: Buffer): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(bytes.toString("utf8"));
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Postgres'in jsonb'de kabul etmediği boş karakteri ve yarım kalmış emojiyi ayıklar. */
const toJson = (value: unknown) =>
  JSON.stringify(value, (_, item: unknown) => (typeof item === "string" ? item.replace(/\0|\p{Surrogate}/gu, "") : item));

/** Grup sıralaması için son iki haftanın özeti; tüm veriyi okumadan karşılaştırılır. */
const recentOf = (data: AppData, today: string) =>
  dayStats(data, addDays(today, -13), today).map(({ day, minutes, questions }) => ({ day, minutes, questions }));

/** Paylaşım bağlantısını açanın göreceği, not ve fotoğraf içermeyen özet. */
export function summaryOf(data: AppData, today: string) {
  const days = dayStats(data, addDays(today, -13), today);
  return {
    name: data.profile.name, track: data.profile.track, examDay: data.profile.examDay, today,
    progress: sumProgress(allProgress(data)),
    subjects: allProgress(data).map((row) => ({ id: row.subject.id, done: row.done, total: row.total, percent: row.percent })),
    streak: streakOf(activeDays(data), today).current,
    goals: { minutes: data.goals.dailyMinutes, questions: data.goals.dailyQuestions },
    days: days.map(({ day, minutes, questions, correct }) => ({ day, minutes, questions, correct })),
    exams: [...data.exams].sort(byNewest).slice(0, 8)
      .map((exam) => ({ id: exam.id, name: exam.name, exam: exam.exam, day: exam.day, net: totalNet(exam) })),
  };
}
export type Summary = ReturnType<typeof summaryOf>;

interface Context {
  query: Query;
  userId: string | null;
  now?: Date;
  /** Giriş hizmetindeki kullanıcıyı siler */
  closeUser?: (userId: string) => Promise<void>;
}

/** Bütün /api adresleri. Oturum route dosyasında okunur, buraya yalnızca kimlik gelir. */
export async function handle(request: Request, path: string[], { query, userId, now = new Date(), closeUser }: Context): Promise<Response> {
  const [resource, id] = path;
  const { method } = request;
  const url = new URL(request.url);
  const today = istanbulDay(now);

  // Oturumsuz açılabilen tek adres: tahmin edilemeyen paylaşım bağlantısı.
  if (resource === "ozet" && method === "GET") {
    const token = url.searchParams.get("k") ?? "";
    const [row] = /^[\w-]{20,64}$/.test(token)
      ? await query(`select s.data from yks_share k join yks_state s on s.user_id = k.user_id where k.token = $1`, [token])
      : [];
    return row?.data ? json(summaryOf(normalize(row.data), today)) : fail(404, "Bu bağlantı kapatılmış veya hiç olmamış.");
  }
  if (!userId) return fail(401, "Önce giriş yap.");

  if (resource === "veri") {
    if (method === "GET") {
      const [row] = await query(`select data, version from yks_state where user_id = $1`, [userId]);
      if (row) {
        if (Number(url.searchParams.get("surum")) === row.version) return json({ version: row.version });
        return json({ data: row.data, version: row.version });
      }
      const old = await readLegacy(query, userId, today);
      if (!old) return json({ data: null, version: 0 });
      const [added] = await query(
        `insert into yks_state (user_id, data, recent) values ($1, $2, $3) on conflict do nothing returning version`,
        [userId, toJson(old), toJson(recentOf(old, today))],
      );
      if (added) return json({ data: old, version: added.version, imported: true });
      // Aynı anda açılan öteki cihaz aktarmış; onun yazdığı geçerlidir.
      const [first] = await query(`select data, version from yks_state where user_id = $1`, [userId]);
      return json({ data: first.data, version: first.version });
    }
    if (method === "PUT") {
      const bytes = await readBody(request, LIMITS.data);
      if (!bytes) return fail(413, "Kayıtların hesaba sığmayacak kadar büyük.");
      const input = parse(bytes);
      const version = input.version;
      if (!Number.isInteger(version) || (version as number) < 0) return fail(400, "Veri okunamadı.");
      let data: AppData;
      try {
        data = normalize(input.data);
      } catch (error) {
        if (error instanceof InvalidDataError) return fail(400, "Veri okunamadı.");
        throw error;
      }
      // Tek sorgu: aynı anda yazan iki cihazdan yalnızca biri geçer, geçmiş de onunla birlikte yazılır.
      const [row] = await query(
        `with saved as (${version
          ? `update yks_state set data = $2, recent = $3, version = version + 1, updated_at = now()
             where user_id = $1 and version = $5 returning version`
          : `insert into yks_state (user_id, data, recent) select $1, $2, $3 where $5 = 0
             on conflict do nothing returning version`}),
         kept as (insert into yks_history (user_id, day, data) select $1, $4::date, $2 from saved
           on conflict (user_id, day) do update set data = excluded.data)
         select version from saved`,
        [userId, toJson(data), toJson(recentOf(data, today)), today, version],
      );
      if (!row) {
        const [current] = await query(`select data, version from yks_state where user_id = $1`, [userId]);
        return json(current ? { data: current.data, version: current.version } : { data: null, version: 0 }, 409);
      }
      await query(`delete from yks_history where user_id = $1 and day <= $2`, [userId, addDays(today, -LIMITS.history)]);
      // Sorusu silinen fotoğraf, dönülebilecek bir günde geçtiği sürece kalır.
      await query(
        `delete from yks_image i where user_id = $1 and created_at < now() - interval '1 day' and not (id = any($2::text[]))
         and not exists (select 1 from yks_history h where h.user_id = i.user_id
           and h.data @> jsonb_build_object('mistakes', jsonb_build_array(jsonb_build_object('id', i.id, 'hasImage', true))))`,
        [userId, data.mistakes.filter((item) => item.hasImage).map((item) => item.id)],
      );
      return json({ version: row.version });
    }
    if (method === "DELETE") {
      // Önce durum boşaltılır: süren bir yazma eski sürümle kalır ve silinenleri geri getiremez.
      await query(
        `insert into yks_state (user_id, data) values ($1, null)
         on conflict (user_id) do update set data = null, recent = '[]', version = yks_state.version + 1, updated_at = now()`, [userId],
      );
      await query(`delete from yks_group where owner = $1`, [userId]);
      for (const table of ["yks_history", "yks_image", "yks_share", "yks_member"]) await query(`delete from ${table} where user_id = $1`, [userId]);
      const [old] = await query(`select to_regclass('public."User"')::text as name`);
      if (old?.name) await query(`delete from "User" where "clerkId" = $1`, [userId]);
      // Kullanıcı en son silinir: önce silinseydi, yarıda kalan işte verilere kimse ulaşamazdı.
      const closed = await Promise.resolve(closeUser?.(userId)).then(() => true, (error: Error) => {
        console.error("hesap kapatma", error.name, error.message);
        return false;
      });
      return json({ closed });
    }
  }

  // Cihazdaki kayıtların eski sahibi hesabını sildi mi? Sildiyse kayıtlar sahipsizdir.
  if (resource === "silindi" && method === "GET") {
    const [row] = await query(`select data is null as gone from yks_state where user_id = $1`, [url.searchParams.get("kim") ?? ""]);
    return json({ gone: !!row?.gone });
  }

  if (resource === "gecmis" && method === "GET") {
    if (!id) {
      const rows = await query(`select to_char(day, 'YYYY-MM-DD') as day from yks_history where user_id = $1 order by day desc`, [userId]);
      return json({ days: rows.map((row) => row.day) });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(id)) return fail(400, "Geçersiz gün.");
    const [row] = await query(`select data from yks_history where user_id = $1 and to_char(day, 'YYYY-MM-DD') = $2`, [userId, id]);
    return row ? json({ data: row.data }) : fail(404, "O günün kaydı yok.");
  }

  if (resource === "foto") {
    if (!id && method === "GET") {
      return json({ ids: (await query(`select id from yks_image where user_id = $1`, [userId])).map((row) => row.id) });
    }
    if (!id || !ID.test(id)) return fail(400, "Geçersiz fotoğraf.");
    if (method === "GET") {
      const [row] = await query(`select type, body from yks_image where user_id = $1 and id = $2`, [userId, id]);
      if (!row) return fail(404, "Fotoğraf bulunamadı.");
      return new Response(new Uint8Array(row.body as Uint8Array), {
        headers: { "Content-Type": String(row.type), "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
      });
    }
    if (method === "PUT") {
      const type = request.headers.get("content-type") ?? "";
      if (!IMAGE_TYPES.includes(type)) return fail(415, "Bu dosya türü desteklenmiyor.");
      const bytes = await readBody(request, LIMITS.image);
      if (!bytes) return fail(413, "Fotoğraf çok büyük.");
      if (!bytes.length) return fail(400, "Fotoğraf boş.");
      const [used] = await query(`select coalesce(sum(length(body)), 0)::int as total from yks_image where user_id = $1 and id <> $2`, [userId, id]);
      if (Number(used.total) + bytes.length > LIMITS.imageTotal) return fail(413, "Hesabındaki fotoğraf alanı doldu. Çözdüğün soruları silince yer açılır.");
      // Verileri silinmiş hesaba, yolda kalan bir fotoğraf yazılmaz.
      const [saved] = await query(
        `insert into yks_image (user_id, id, type, body) select $1, $2, $3, $4 from yks_state where user_id = $1 and data is not null
         on conflict (user_id, id) do update set type = excluded.type, body = excluded.body, created_at = now() returning id`, [userId, id, type, bytes],
      );
      return saved ? json({ ok: true }) : fail(409, "Önce kayıtların hesabına eklenmeli.");
    }
  }

  if (resource === "paylas") {
    if (method === "POST") {
      // Yeniden oluşturmak eski bağlantıyı geçersiz kılar.
      const token = randomBytes(24).toString("base64url");
      await query(
        `insert into yks_share (token, user_id) values ($1, $2)
         on conflict (user_id) do update set token = excluded.token, created_at = now()`, [token, userId],
      );
      return json({ token });
    }
    if (method === "DELETE") {
      await query(`delete from yks_share where user_id = $1`, [userId]);
      return json({ token: null });
    }
    if (method === "GET") {
      const [row] = await query(`select token from yks_share where user_id = $1`, [userId]);
      return json({ token: row?.token ?? null });
    }
  }

  if (resource === "grup") {
    if (method === "GET") {
      const rows = await query(
        `select g.id, g.name, g.code, g.owner, m.user_id, m.name as member, s.recent
         from yks_member me join yks_group g on g.id = me.group_id
         join yks_member m on m.group_id = g.id left join yks_state s on s.user_id = m.user_id
         where me.user_id = $1 order by g.created_at, m.joined_at`, [userId],
      );
      const monday = weekStart(today);
      const groups = new Map<string, { id: string; name: string; code: string; owner: boolean; members: Array<{ name: string; me: boolean; minutes: number; questions: number; today: number }> }>();
      for (const row of rows) {
        const key = String(row.id);
        if (!groups.has(key)) groups.set(key, { id: key, name: String(row.name), code: String(row.code), owner: row.owner === userId, members: [] });
        const week = (Array.isArray(row.recent) ? (row.recent as Array<{ day: string; minutes: number; questions: number }>) : []).filter((item) => item.day >= monday && item.day <= today);
        groups.get(key)!.members.push({
          name: String(row.member), me: row.user_id === userId,
          minutes: week.reduce((sum, item) => sum + item.minutes, 0), questions: week.reduce((sum, item) => sum + item.questions, 0),
          today: week.find((item) => item.day === today)?.minutes ?? 0,
        });
      }
      return json({ groups: [...groups.values()] });
    }
    if (method === "POST") {
      const bytes = await readBody(request, 10_000);
      if (!bytes) return fail(413, "İstek çok büyük.");
      const input = parse(bytes);
      const member = clean(input.member, 30);
      if (!member) return fail(400, "Grupta görünecek adını yaz.");
      const mine = (await query(`select group_id from yks_member where user_id = $1`, [userId])).map((row) => row.group_id);
      const full = fail(400, `En çok ${LIMITS.groups} grupta olabilirsin.`);
      let groupId: string;
      if (input.code) {
        const code = clean(input.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, "");
        const [group] = await query(`select id, (select count(*)::int from yks_member where group_id = g.id) as size from yks_group g where code = $1`, [code]);
        if (!group) return fail(404, "Bu kodla bir grup yok. Kodu kontrol et.");
        groupId = String(group.id);
        // Zaten üyeyse yalnızca adı değişir.
        if (!mine.includes(groupId)) {
          if (mine.length >= LIMITS.groups) return full;
          if (Number(group.size) >= LIMITS.members) return fail(400, "Bu grup dolu.");
        }
        await query(
          `insert into yks_member (group_id, user_id, name) values ($1, $2, $3)
           on conflict (group_id, user_id) do update set name = excluded.name`, [groupId, userId, member],
        );
      } else {
        const name = clean(input.name, 40);
        if (!name) return fail(400, "Gruba bir ad ver.");
        if (mine.length >= LIMITS.groups) return full;
        groupId = randomBytes(9).toString("base64url");
        const code = Array.from({ length: 8 }, () => CODE[randomInt(CODE.length)]).join("");
        await query(
          `with made as (insert into yks_group (id, name, code, owner) values ($1, $2, $3, $4) returning id)
           insert into yks_member (group_id, user_id, name) select id, $4, $5 from made`, [groupId, name, code, userId, member],
        );
      }
      return json({ id: groupId });
    }
    if (method === "DELETE" && id) {
      // Kuran kişi silerse grup kapanır, başkası için yalnızca üyelik biter.
      await query(`delete from yks_group where id = $1 and owner = $2`, [id, userId]);
      await query(`delete from yks_member where group_id = $1 and user_id = $2`, [id, userId]);
      return json({ ok: true });
    }
  }
  return fail(404, "Böyle bir adres yok.");
}
