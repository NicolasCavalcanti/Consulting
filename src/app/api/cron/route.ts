import { and, eq, isNull, lt } from "drizzle-orm";
import { db, analyticsEvents, assessmentSessions } from "@/db";
import { purgeAuth } from "@/lib/auth";
import { sendReminders } from "@/lib/booking";
import { safeEqual } from "@/lib/crypto";
import { retryEmails } from "@/lib/email";
import { cronSecret } from "@/lib/env";
import { log, raiseException } from "@/lib/ops";
import { flagPendingInputs, runJobs } from "@/lib/orders";
import { purgeRateLimits } from "@/lib/ratelimit";

export const maxDuration = 120;
const MONTHS_24 = 730 * 86_400_000;

/** Retries, reminders and retention. Every step is idempotent, and one failure never stops the others. */
export async function GET(req: Request) {
  const secret = cronSecret();
  if (!secret || !safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return new Response("Unauthorized", { status: 401 });
  const old = new Date(Date.now() - MONTHS_24);
  const steps: Record<string, () => Promise<unknown>> = {
    jobs: () => runJobs(10), emails: retryEmails, reminders: sendReminders, pendingInputs: flagPendingInputs, auth: purgeAuth, rateLimits: purgeRateLimits,
    oldAssessments: () => db.delete(assessmentSessions).where(and(isNull(assessmentSessions.userId), isNull(assessmentSessions.contactId), lt(assessmentSessions.createdAt, old))),
    oldEvents: () => db.delete(analyticsEvents).where(and(eq(analyticsEvents.name, "page_view"), lt(analyticsEvents.createdAt, old))),
  };
  const out: Record<string, string> = {};
  for (const [k, fn] of Object.entries(steps)) {
    try { const r = await fn(); out[k] = typeof r === "number" ? String(r) : "ok"; } catch (err) {
      out[k] = "error"; log("error", "cron_failed", { step: k, err: String(err) });
      await raiseException("integration", `cron:${k}`, `Rotina automática "${k}" falhou: ${String(err).slice(0, 300)}`).catch(() => {});
    }
  }
  return Response.json(out);
}
