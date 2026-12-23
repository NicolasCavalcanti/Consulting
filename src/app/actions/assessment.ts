"use server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { db, assessmentSessions, assessmentVersions, assessments, entitlements, interactions, products } from "@/db";
import type { Locale } from "@/content/types";
import { CLASS_LABEL } from "@/content/ui";
import { getSession } from "@/lib/auth";
import { scoreAssessment, validateAnswers } from "@/lib/assessment/engine";
import { upsertContact } from "@/lib/crm";
import { sendMail, recordConsent } from "@/lib/email";
import { SITE_URL } from "@/lib/env";
import { parseAttribution, track } from "@/lib/ops";
import { enqueueReport, runJobs } from "@/lib/orders";
import { findDraft } from "@/lib/workspace";
import { allow } from "@/lib/ratelimit";
import { toPublic } from "@/lib/routes";

const Locales = z.enum(["pt", "en"]);
const Raw = z.record(z.string().max(60), z.union([z.string().max(500), z.number(), z.boolean()]));

async function ownEntitlement(userId: string, id: string) {
  const [row] = await db.select({ ent: entitlements, product: products }).from(entitlements).innerJoin(products, eq(products.id, entitlements.productId))
    .where(and(eq(entitlements.id, id), eq(entitlements.userId, userId), eq(entitlements.status, "active")));
  return row?.product.deliveryType === "personalized_report" ? row.ent : null;
}

export async function submitAssessment(input: unknown): Promise<{ id: string; redirect?: string } | { error: string }> {
  const p = z.object({ key: z.string().max(60), version: z.string().max(20), locale: Locales, answers: Raw, attribution: z.unknown(), entitlementId: z.uuid().optional().catch(undefined) }).safeParse(input);
  if (!p.success) return { error: "invalid" };
  if (!(await allow("assessment", 20, 3600))) return { error: "rate" };
  const [row] = await db.select({ v: assessmentVersions }).from(assessmentVersions).innerJoin(assessments, eq(assessments.id, assessmentVersions.assessmentId))
    .where(and(eq(assessments.key, p.data.key), eq(assessments.kind, "public"), eq(assessments.status, "published"), eq(assessmentVersions.version, p.data.version)));
  if (!row) return { error: "not_found" };
  const { answers, errors } = validateAnswers(row.v.definition, p.data.answers);
  if (errors.length) return { error: "invalid" };
  const session = await getSession();
  const attribution = parseAttribution(p.data.attribution);
  const result = scoreAssessment(row.v.definition, answers);
  const [s] = await db.insert(assessmentSessions).values({ versionId: row.v.id, userId: session?.user.id, locale: p.data.locale, status: "completed", answers, result, attribution, completedAt: new Date() }).returning({ id: assessmentSessions.id });
  after(() => track("assessment_completed", { locale: p.data.locale, attribution, props: { assessment: p.data.key, score: result.score } }));
  // Bought the report before taking the assessment: link it and move on to the report details.
  if (p.data.entitlementId && session) {
    const ent = await ownEntitlement(session.user.id, p.data.entitlementId);
    if (ent && !ent.intakeSessionId) {
      await db.update(entitlements).set({ assessmentSessionId: s.id }).where(eq(entitlements.id, ent.id));
      return { id: s.id, redirect: toPublic(p.data.locale, `/workspace/report?id=${ent.id}`) };
    }
  }
  return { id: s.id };
}

async function intakeVersion() {
  const [r] = await db.select({ v: assessmentVersions }).from(assessmentVersions).innerJoin(assessments, eq(assessments.id, assessmentVersions.assessmentId))
    .where(eq(assessments.key, "project-intelligence-intake")).orderBy(desc(assessmentVersions.publishedAt)).limit(1);
  return r.v;
}
export async function saveProgress(input: unknown): Promise<{ ok: true } | { error: string }> {
  const p = z.object({ entitlementId: z.uuid(), answers: Raw }).safeParse(input);
  const session = await getSession();
  if (!p.success || !session) return { error: "forbidden" };
  const ent = await ownEntitlement(session.user.id, p.data.entitlementId);
  if (!ent || ent.intakeSessionId) return { error: "forbidden" };
  const v = await intakeVersion();
  const { answers } = validateAnswers(v.definition, p.data.answers);
  const draft = await findDraft(session.user.id, ent.id);
  if (draft) await db.update(assessmentSessions).set({ answers }).where(eq(assessmentSessions.id, draft.id));
  else await db.insert(assessmentSessions).values({ versionId: v.id, userId: session.user.id, locale: session.user.locale, status: "in_progress", answers, draftForEntitlement: ent.id });
  return { ok: true };
}

export async function submitIntake(input: unknown): Promise<{ id: string; redirect: string } | { error: string }> {
  const p = z.object({ entitlementId: z.uuid(), answers: Raw }).safeParse(input);
  const session = await getSession();
  if (!p.success || !session) return { error: "forbidden" };
  const ent = await ownEntitlement(session.user.id, p.data.entitlementId);
  const redirect = toPublic(session.user.locale as Locale, "/workspace/products");
  if (!ent || !ent.assessmentSessionId) return { error: "forbidden" };
  if (ent.intakeSessionId) return { id: ent.intakeSessionId, redirect };
  const v = await intakeVersion();
  const { answers, errors } = validateAnswers(v.definition, p.data.answers);
  if (errors.length) return { error: "invalid" };
  const draft = await findDraft(session.user.id, ent.id);
  const linked = await db.transaction(async (tx) => {
    const [s] = draft
      ? await tx.update(assessmentSessions).set({ answers, status: "completed", completedAt: new Date(), draftForEntitlement: null }).where(eq(assessmentSessions.id, draft.id)).returning()
      : await tx.insert(assessmentSessions).values({ versionId: v.id, userId: session.user.id, locale: session.user.locale, status: "completed", answers, completedAt: new Date() }).returning();
    const [e] = await tx.update(entitlements).set({ intakeSessionId: s.id }).where(and(eq(entitlements.id, ent.id), isNull(entitlements.intakeSessionId))).returning();
    return e ? s : null;
  });
  if (linked) {
    const job = await enqueueReport(ent.id);
    // Runs right after the response; the scheduled job retries if this instance dies.
    if (job) after(() => runJobs(1, job.id));
  }
  return { id: linked?.id ?? ent.id, redirect };
}

export type EmailState = { ok?: boolean; error?: "invalid" | "rate" | "generic" };
export async function emailResult(_: EmailState, form: FormData): Promise<EmailState> {
  const p = z.object({ id: z.uuid(), email: z.email().max(200), locale: Locales }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "invalid" };
  if (!(await allow("email-result", 5, 3600))) return { error: "rate" };
  const [s] = await db.select().from(assessmentSessions).where(and(eq(assessmentSessions.id, p.data.id), eq(assessmentSessions.status, "completed")));
  if (!s?.result) return { error: "generic" };
  const { email, locale } = p.data;
  const pt = locale === "pt";
  const { contact, isNew } = await upsertContact(db, { email, locale, source: "assessment", attribution: s.attribution });
  if (!s.contactId) await db.update(assessmentSessions).set({ contactId: contact.id }).where(eq(assessmentSessions.id, s.id));
  await db.insert(interactions).values({ contactId: contact.id, kind: "assessment_result_sent", data: { score: s.result.score } });
  if (form.get("marketing") === "on") await recordConsent(email, true, "assessment_result");
  if (isNew) await track("lead_created", { locale, attribution: s.attribution, props: { source: "assessment" } });
  const label = CLASS_LABEL[locale][s.result.classification];
  const status = await sendMail({
    key: `result:${s.id}:${email.toLowerCase()}`, to: email, template: "assessment_result", locale,
    subject: pt ? `Resultado do diagnóstico: ${s.result.score} de 100` : `Assessment result: ${s.result.score} out of 100`, title: pt ? "Resultado do seu diagnóstico" : "Your assessment result",
    paragraphs: [pt ? `Seu projeto obteve ${s.result.score} de 100 pontos, na faixa "${label.toLowerCase()}".` : `Your project scored ${s.result.score} out of 100, in the "${label.toLowerCase()}" band.`, pt ? "No link abaixo estão a pontuação por dimensão, as recomendações e a metodologia." : "The link below has the score by dimension, the recommendations and the methodology."],
    button: { label: pt ? "Ver resultado completo" : "See the full result", url: SITE_URL() + toPublic(locale, `/lab/result?id=${s.id}`) },
    note: pt ? "Você recebeu esta mensagem porque pediu uma cópia. Ela não inscreve você em nenhuma lista." : "You received this message because you asked for a copy. It does not subscribe you to any list.",
  });
  return status === "disabled" && process.env.NODE_ENV === "production" && process.env.APP_ENV !== "test" ? { error: "generic" } : { ok: true };
}
