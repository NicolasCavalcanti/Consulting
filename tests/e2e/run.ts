import { execSync, spawnSync } from "node:child_process";
import { Client } from "pg";
import { env } from "../../playwright.config";

/** Prepares a clean test database, builds the site for the test address and runs the browser tests. */
async function main() {
  const url = new URL(env.DATABASE_URL);
  const name = url.pathname.slice(1);
  if (!/test/.test(name)) throw new Error("E2E_DATABASE_URL must point to a database with 'test' in its name.");
  const root = new Client({ connectionString: Object.assign(new URL(url), { pathname: "/postgres" }).toString() });
  await root.connect();
  await root.query(`drop database if exists "${name}" with (force)`);
  await root.query(`create database "${name}"`);
  await root.end();
  const opts = { stdio: "inherit" as const, env: { ...process.env, ...env } };
  execSync("npx tsx scripts/migrate.ts && npx tsx scripts/seed.ts --publish-articles && npx next build", opts);
  process.exit(spawnSync("npx", ["playwright", "test", ...process.argv.slice(2)], opts).status ?? 1);
}
main();
