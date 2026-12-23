import { sql } from "drizzle-orm";
import { db, auditLogs, exceptions, analyticsEvents, type Attribution } from "@/db";
import type { Tx } from "@/db";

type ExceptionKind = (typeof exceptions.$inferInsert)["kind"];

/** Opens an operational exception, or reopens it if the same problem comes back (RF-044). */
export async function raiseException(kind: ExceptionKind, dedupeKey: string, message: string, refId?: string, retryable = false, tx: Tx | typeof db = db) {
  const msg = message.slice(0, 2000);
  await tx.insert(exceptions).values({ kind, dedupeKey, message: msg, refId, retryable })
    .onConflictDoUpdate({
      target: exceptions.dedupeKey,
      set: { message: msg, status: "open", updatedAt: new Date(), history: sql`${exceptions.history} || ${JSON.stringify([{ at: new Date().toISOString(), by: "system", note: msg.slice(0, 300) }])}::jsonb` },
    });
}
export async function resolveException(dedupeKey: string, note: string) {
  await db.update(exceptions).set({
    status: "resolved", updatedAt: new Date(),
    history: sql`${exceptions.history} || ${JSON.stringify([{ at: new Date().toISOString(), by: "system", note }])}::jsonb`,
  }).where(sql`${exceptions.dedupeKey} = ${dedupeKey} and ${exceptions.status} <> 'resolved'`);
}

export async function audit(actorId: string | null, action: string, entity: string, entityId?: string, data: Record<string, unknown> = {}) {
  await db.insert(auditLogs).values({ actorId, action, entity, entityId, data });
}

export const EVENTS = [
  "page_view", "solution_viewed", "product_viewed", "assessment_started", "assessment_completed", "assessment_result_viewed",
  "lead_created", "lead_qualified", "checkout_started", "payment_confirmed", "product_generation_started", "product_delivered",
  "product_downloaded", "booking_created", "proposal_created", "opportunity_won", "refund_completed", "support_requested", "automation_failed",
] as const;
export type EventName = (typeof EVENTS)[number];
/** Only these may be reported by a browser; every other event is recorded by the server when it really happens. */
export const CLIENT_EVENTS: EventName[] = ["page_view", "solution_viewed", "product_viewed", "assessment_started", "assessment_result_viewed"];

export async function track(name: EventName, e: { props?: Record<string, string | number>; attribution?: Attribution; locale?: string; path?: string; sessionId?: string } = {}) {
  try {
    await db.insert(analyticsEvents).values({ name, ...e });
  } catch (err) {
    log("error", "analytics_failed", { name, err: String(err) }); // never breaks a business flow
  }
}

export function log(level: "info" | "warn" | "error", event: string, data: Record<string, unknown> = {}) {
  console[level](JSON.stringify({ level, event, at: new Date().toISOString(), ...data }));
}

const ATTR_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "referrer", "landing"] as const;
export function parseAttribution(raw: unknown): Attribution {
  let o = raw;
  if (typeof raw === "string") { try { o = JSON.parse(raw); } catch { return {}; } }
  if (!o || typeof o !== "object") return {};
  const out: Attribution = {};
  for (const k of ATTR_KEYS) {
    const v = (o as Record<string, unknown>)[k];
    if (typeof v === "string" && v) out[k] = v.slice(0, 200);
  }
  return out;
}
export const channelOf = (a: Attribution): string => {
  if (a.gclid || /cpc|ppc|paid/i.test(a.utm_medium ?? "")) return `pago: ${a.utm_source ?? "google"}`;
  if (a.utm_source) return a.utm_source;
  if (!a.referrer) return "direto";
  if (/google|bing|duckduckgo|yahoo|ecosia/i.test(a.referrer)) return "busca orgânica";
  if (/chatgpt|openai|perplexity|claude|gemini|copilot/i.test(a.referrer)) return "assistentes de IA";
  if (/linkedin|lnkd/i.test(a.referrer)) return "linkedin";
  return a.referrer;
};
