import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  assessmentSessions, assessmentVersions, assessments, closeDb, db, emailEvents, entitlements, exceptions, generatedDocuments, generationJobs, orderItems, orders, payments, productPrices, products,
} from "@/db";
import { projectHealthCheck } from "@/content/assessments";
import { scoreAssessment } from "@/lib/assessment/engine";
import { submitBriefing } from "@/lib/crm";
import { recordConsent, sendMail } from "@/lib/email";
import { createCheckout, enqueueReport, handleStripeEvent, purchasable, retryJob, runJobs } from "@/lib/orders";
import { library } from "@/lib/workspace";
import { intake } from "../fixtures";

vi.mock("react", async (o) => ({ ...(await o<typeof import("react")>()), cache: <T,>(f: T) => f }));
afterAll(closeDb);

let n = 0;
async function order(key = "project-intelligence-report", total = 69700) {
  n++;
  const [p] = await db.select().from(products).where(eq(products.key, key));
  const [o] = await db.insert(orders).values({ number: `T-${n}`, email: `buyer${n}@example.com`, name: "Buyer", locale: "pt", currency: "BRL", totalCents: total, provider: "stripe", providerSessionId: `cs_${n}`, termsVersion: "t", termsAcceptedAt: new Date() }).returning();
  await db.insert(orderItems).values({ orderId: o.id, productId: p.id, productVersion: p.version, name: key, unitCents: total });
  return o;
}
const paid = (o: { providerSessionId: string | null }, over: object = {}, id = `evt_${n}`) => ({ id, type: "checkout.session.completed", data: { object: { id: o.providerSessionId, payment_status: "paid", amount_total: 69700, currency: "brl", payment_intent: `pi_${o.providerSessionId}`, ...over } } }) as unknown as Stripe.Event;
const state = async (id: string) => ({ order: (await db.select().from(orders).where(eq(orders.id, id)))[0], pays: await db.select().from(payments).where(eq(payments.orderId, id)), ents: await db.select({ e: entitlements }).from(entitlements).innerJoin(orderItems, eq(orderItems.id, entitlements.orderItemId)).where(eq(orderItems.orderId, id)) });

describe("payments", () => {
  it("processes a duplicated webhook once, even in parallel (CA-006)", async () => {
    const o = await order();
    const r = await Promise.all([1, 2, 3, 4].map(() => handleStripeEvent(paid(o))));
    expect(r.filter((x) => x === "processed")).toHaveLength(1);
    const s = await state(o.id);
    expect([s.order.status, s.pays.length, s.ents.length]).toEqual(["processing", 1, 1]);
    expect(await db.select().from(emailEvents).where(eq(emailEvents.idempotencyKey, `paid:${o.id}`))).toHaveLength(1);
  });
  it("does not deliver twice when a different event repeats the payment", async () => {
    const o = await order();
    await handleStripeEvent(paid(o));
    await handleStripeEvent({ ...paid(o, {}, "evt_other"), type: "checkout.session.async_payment_succeeded" } as Stripe.Event);
    expect((await state(o.id)).pays).toHaveLength(1);
  });
  it("blocks delivery when the amount or currency differs", async () => {
    const o = await order();
    await handleStripeEvent(paid(o, { amount_total: 100 }));
    const s = await state(o.id);
    expect([s.order.status, s.ents.length]).toEqual(["pending_payment", 0]);
    expect(await db.select().from(exceptions).where(eq(exceptions.dedupeKey, `amount:${o.id}`))).toHaveLength(1);
  });
  it("waits for Pix: a completed but unpaid session delivers nothing", async () => {
    const o = await order();
    await handleStripeEvent(paid(o, { payment_status: "unpaid" }));
    expect((await state(o.id)).ents).toHaveLength(0);
  });
  it("rolls back an unknown session so Stripe can retry", async () => {
    await expect(handleStripeEvent(paid({ providerSessionId: "cs_unknown" }, {}, "evt_unknown"))).rejects.toThrow();
    await expect(handleStripeEvent(paid({ providerSessionId: "cs_unknown" }, {}, "evt_unknown"))).rejects.toThrow();
  });
  it("revokes on full refund and keeps access on a partial one", async () => {
    const o = await order();
    await handleStripeEvent(paid(o));
    const refund = (amount: number, id: string) => ({ id, type: "charge.refunded", data: { object: { id: `ch_${o.id}`, payment_intent: `pi_${o.providerSessionId}`, amount_refunded: amount } } }) as unknown as Stripe.Event;
    await handleStripeEvent(refund(10000, "r1"));
    expect((await state(o.id)).ents[0].e.status).toBe("active");
    await handleStripeEvent(refund(69700, "r2"));
    const s = await state(o.id);
    expect([s.order.status, s.ents[0].e.status, s.pays.reduce((a, p) => a + p.amountCents, 0)]).toEqual(["refunded", "revoked", 0]);
  });
  it("keeps a bought product in the library after it leaves the catalog (CA-012)", async () => {
    const o = await order();
    await handleStripeEvent(paid(o));
    const { userId } = (await state(o.id)).ents[0].e;
    await db.update(products).set({ status: "unpublished" }).where(eq(products.key, "project-intelligence-report"));
    try {
      expect(await purchasable("project-intelligence-report", "BRL")).toBeFalsy();
      expect(await library(userId)).toHaveLength(1);
    } finally { await db.update(products).set({ status: "published" }).where(eq(products.key, "project-intelligence-report")); }
  });
  it("suspends during a dispute and restores when it is won", async () => {
    const o = await order();
    await handleStripeEvent(paid(o));
    const d = (status: string, id: string) => ({ id, type: "charge.dispute.closed", data: { object: { id: "dp", payment_intent: `pi_${o.providerSessionId}`, status, amount: 69700, reason: "x" } } }) as unknown as Stripe.Event;
    await handleStripeEvent(d("needs_response", "d1"));
    expect((await state(o.id)).ents[0].e.status).toBe("suspended");
    await handleStripeEvent(d("won", "d2"));
    expect((await state(o.id)).ents[0].e.status).toBe("active");
  });
});

describe("catalogue rules", () => {
  it("never sells a draft, an unpriced currency or a download without files (RN-007)", async () => {
    expect(await purchasable("value-governance-kit", "BRL")).toBeNull();
    await db.update(products).set({ status: "published" }).where(eq(products.key, "value-governance-kit"));
    expect(await purchasable("value-governance-kit", "BRL")).toBeNull();
    expect(await purchasable("project-intelligence-report", "EUR")).toBeNull();
    expect(await purchasable("project-intelligence-report", "BRL")).not.toBeNull();
    await db.update(products).set({ status: "draft" }).where(eq(products.key, "value-governance-kit"));
  });
  it("takes the price from the database and records provider failures", async () => {
    const r = await createCheckout({ productKey: "project-intelligence-report", currency: "BRL", email: "x@example.com", name: "X", locale: "pt", attribution: {} });
    expect(r).toEqual({ error: "provider" }); // nothing listens on the mock port here
    const [price] = await db.select().from(productPrices);
    const [o] = await db.select().from(orders).where(eq(orders.email, "x@example.com"));
    expect([o.status, o.totalCents]).toEqual(["failed", price.amountCents]);
  }, 20_000);
});

describe("report jobs", () => {
  let entId = "";
  let mainId = "";
  beforeAll(async () => {
    const o = await order();
    await handleStripeEvent(paid(o));
    const ent = (await state(o.id)).ents[0].e;
    entId = ent.id;
    const version = async (key: string) => (await db.select({ id: assessmentVersions.id }).from(assessmentVersions).innerJoin(assessments, eq(assessments.id, assessmentVersions.assessmentId)).where(eq(assessments.key, key)))[0].id;
    const answers = Object.fromEntries(projectHealthCheck.questions.map((q) => [q.id, 3]));
    const [main] = await db.insert(assessmentSessions).values({ versionId: await version("project-health-check"), userId: ent.userId, locale: "pt", status: "completed", answers, result: null }).returning();
    const [extra] = await db.insert(assessmentSessions).values({ versionId: await version("project-intelligence-intake"), userId: ent.userId, locale: "pt", status: "completed", answers: intake }).returning();
    mainId = main.id;
    await db.update(entitlements).set({ assessmentSessionId: main.id, intakeSessionId: extra.id }).where(eq(entitlements.id, ent.id));
  });
  it("retries, raises an exception when exhausted and then reprocesses without a new charge", async () => {
    const job = (await enqueueReport(entId))!;
    expect(await enqueueReport(entId)).toBeUndefined();
    for (let i = 1; i <= 3; i++) {
      await runJobs(1, job.id);
      const [j] = await db.select().from(generationJobs).where(eq(generationJobs.id, job.id));
      expect([j.attempts, j.status]).toEqual([i, i < 3 ? "queued" : "failed"]);
      await db.update(generationJobs).set({ runAfter: new Date(0) }).where(eq(generationJobs.id, job.id));
    }
    expect(await db.select().from(exceptions).where(eq(exceptions.dedupeKey, `job:${job.id}`))).toMatchObject([{ status: "open", retryable: true }]);
    await db.update(assessmentSessions).set({ result: scoreAssessment(projectHealthCheck, Object.fromEntries(projectHealthCheck.questions.map((q) => [q.id, 3]))) }).where(eq(assessmentSessions.id, mainId));
    const before = (await db.select().from(payments)).length;
    expect(await retryJob(job.id)).toBe("succeeded");
    expect((await db.select().from(payments)).length).toBe(before);
    expect(await db.select().from(generatedDocuments).where(eq(generatedDocuments.jobId, job.id))).toHaveLength(1);
    expect(await db.select().from(exceptions).where(eq(exceptions.dedupeKey, `job:${job.id}`))).toMatchObject([{ status: "resolved" }]);
  }, 60_000);
  it("lets only one worker take a job", async () => {
    const [j] = await db.select().from(generationJobs).where(eq(generationJobs.entitlementId, entId));
    await db.delete(generatedDocuments).where(eq(generatedDocuments.jobId, j.id));
    await db.update(generationJobs).set({ status: "queued", attempts: 0, runAfter: new Date(0) }).where(eq(generationJobs.id, j.id));
    expect((await Promise.all([runJobs(1, j.id), runJobs(1, j.id), runJobs(1, j.id)])).sort()).toEqual([0, 0, 1]);
  }, 60_000);
});

describe("CRM and e-mail", () => {
  const lead = { name: "Ana", company: "Empresa Teste Ltda", email: "ana@empresa.example", problem: "roi", description: "Precisamos medir o retorno.", goal: "Provar valor", role: "c-level", urgency: "now", investment: "gt150k" };
  it("keeps one contact and one open opportunity per person", async () => {
    const a = await submitBriefing(lead, { locale: "pt", attribution: { utm_source: "linkedin" }, marketing: false });
    const b = await submitBriefing({ ...lead, email: "ANA@empresa.example", company: "Empresa Teste" }, { locale: "pt", attribution: {}, marketing: false });
    expect(b.opportunityId).toBe(a.opportunityId);
    expect(a.recommended).toBe("value-blueprint");
  });
  it("sends marketing only with consent, and respects withdrawal", async () => {
    const mail = (key: string) => sendMail({ key, to: "m@example.com", template: "x", locale: "pt", subject: "s", title: "t", paragraphs: ["p"], category: "marketing" });
    expect(await mail("m1")).toBe("suppressed");
    await recordConsent("m@example.com", true, "test");
    expect(await mail("m2")).toBe("disabled"); // allowed; the provider is off in tests
    await recordConsent("m@example.com", false, "test");
    expect(await mail("m3")).toBe("suppressed");
  });
});
