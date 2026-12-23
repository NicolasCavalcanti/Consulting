import { execSync } from "node:child_process";
import { Client } from "pg";

/** Recreates only the schema of the dedicated test database. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://app:app@localhost:5432/cavalcanti_test";
  if (!/test/.test(new URL(url).pathname)) throw new Error("TEST_DATABASE_URL must point to a database with 'test' in its name.");
  const c = new Client(url);
  await c.connect();
  await c.query("drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public");
  await c.end();
  const env = { ...process.env, DATABASE_URL: url };
  execSync("npx tsx scripts/migrate.ts && npx tsx scripts/seed.ts", { env, stdio: "inherit" });
}
