import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

/** Migrations need a direct connection. On Neon, the direct host is the pooled one without "-pooler". */
const directUrl = (url?: string) => url?.replace(/-pooler(?=\.[^/@]+\.neon\.tech)/, "");

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED || directUrl(process.env.DATABASE_URL);
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
  const client = new Client({ connectionString: url });
  await client.connect();
  await client.query("select pg_advisory_lock(727274)"); // two deploys never migrate at once
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  await client.end();
  console.log("Migrations applied.");
}
main().catch((e) => { console.error(e); process.exit(1); });
