/**
 * Hesap özelliklerinin tablolarını kurar. Yinelemek güvenlidir, var olan
 * hiçbir tabloyu değiştirmez.
 *
 *   npm run db:kur
 */
import { Client } from "pg";
import { SCHEMA } from "../src/lib/server/schema";

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await client.connect();
  try {
    for (const statement of SCHEMA) await client.query(statement);
    console.log("Tablolar hazır.");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
