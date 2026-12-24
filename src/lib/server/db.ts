import { Pool } from "pg";

export type Row = Record<string, unknown>;
/** Tek ihtiyaç duyulan veritabanı işi; testlerde bellek içi Postgres takılır. */
export type Query = (sql: string, args?: unknown[]) => Promise<Row[]>;

const shared = globalThis as unknown as { yksPool?: Pool };

function connect() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 });
  // Boştaki bağlantı koparsa havuz yenisini açar; dinlenmeyen hata sunucuyu durdururdu.
  pool.on("error", (error) => console.error("db", error.message));
  return pool;
}

export const query: Query = async (sql, args = []) => (await (shared.yksPool ??= connect()).query(sql, args)).rows as Row[];
