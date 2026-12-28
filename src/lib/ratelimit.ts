import { and, lt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db, rateLimits } from "@/db";
import { hmac } from "./crypto";

/** Fixed window in Postgres: works across serverless instances with no extra provider. IPs are stored only as HMACs. */
export async function hit(key: string, limit: number, windowSec: number) {
  const windowStart = new Date(Math.floor(Date.now() / (windowSec * 1000)) * windowSec * 1000);
  const [row] = await db.insert(rateLimits).values({ key, windowStart })
    .onConflictDoUpdate({ target: [rateLimits.key, rateLimits.windowStart], set: { count: sql`${rateLimits.count} + 1` } })
    .returning({ count: rateLimits.count });
  return row.count <= limit;
}

export async function clientKey() {
  const h = await headers();
  // Netlify sets its own header and the visitor cannot forge it. Behind another proxy, x-real-ip must be set by it.
  const ip = (process.env.ON_NETLIFY ? h.get("x-nf-client-connection-ip") : null) ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return hmac("ip", ip).slice(0, 22);
}
export const allow = async (scope: string, limit: number, windowSec: number, extra = "") =>
  hit(`${scope}:${extra || (await clientKey())}`, limit, windowSec);

export const purgeRateLimits = () => db.delete(rateLimits).where(and(lt(rateLimits.windowStart, new Date(Date.now() - 86_400_000))));
