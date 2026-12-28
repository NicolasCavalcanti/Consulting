import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { __pool?: Pool };

function pool() {
  if (!globalForDb.__pool) {
    // Neon's address says "require". The driver already treats it as "verify-full" and logs a warning on every start.
    const connectionString = process.env.DATABASE_URL?.replace(/\bsslmode=require\b/, "sslmode=verify-full");
    if (!connectionString) throw new Error("DATABASE_URL is not set. See .env.example.");
    globalForDb.__pool = new Pool({ connectionString, max: 5, idleTimeoutMillis: 10_000 });
  }
  return globalForDb.__pool;
}

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
let instance: Db | undefined;

/** Lazy, so importing a module never requires a database. */
export const db: Db = new Proxy({} as Db, {
  get(_t, prop) {
    instance ??= drizzle(pool(), { schema });
    const value = instance[prop as keyof Db];
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(instance) : value;
  },
});

export const closeDb = async () => {
  await globalForDb.__pool?.end();
  globalForDb.__pool = undefined;
  instance = undefined;
};
export * from "./schema";
