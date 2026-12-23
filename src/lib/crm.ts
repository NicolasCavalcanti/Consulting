import { and, desc, eq, getTableColumns, notInArray, sql } from "drizzle-orm";
import { db, assessmentSessions, contacts, interactions, opportunities, organizations, services, type Attribution, type Tx } from "@/db";
import type { Locale } from "@/content/types";
import { adminEmail, SITE_URL } from "./env";
import { randomToken, sha256 } from "./crypto";
import { sendMail, recordConsent } from "./email";
import { buildBriefing, recommendService, scoreLead, type LeadInput } from "./leads";
import { raiseException, track } from "./ops";
import { getSetting } from "./settings";
import { toPublic } from "./routes";

const nameKey = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(ltda|s\/?a|inc|llc|ltd|me|eireli)\b\.?/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** E-mail is the identity of a contact. Known data is never overwritten with blanks; first-touch attribution is kept. */
export async function upsertContact(tx: Tx | typeof db, c: { email: string; name?: string; jobTitle?: string; company?: string; segment?: string; size?: string; locale: Locale; source: string; attribution: Attribution }) {
  let organizationId: string | undefined;
  const key = c.company ? nameKey(c.company) : "";
  if (key) {
    const [org] = await tx.insert(organizations).values({ name: c.company!, nameKey: key, segment: c.segment, size: c.size })
      .onConflictDoUpdate({ target: organizations.nameKey, set: { segment: sql`coalesce(excluded.segment, ${organizations.segment})`, size: sql`coalesce(excluded.size, ${organizations.size})` } }).returning();
    organizationId = org.id;
  }
  const [row] = await tx.insert(contacts).values({ email: c.email.toLowerCase(), name: c.name, jobTitle: c.jobTitle, organizationId, locale: c.locale, source: c.source, attribution: c.attribution })
    .onConflictDoUpdate({
      target: contacts.email,
      set: {
        name: sql`coalesce(excluded.name, ${contacts.name})`, jobTitle: sql`coalesce(excluded.job_title, ${contacts.jobTitle})`,
        organizationId: sql`coalesce(excluded.organization_id, ${contacts.organizationId})`, locale: c.locale, updatedAt: new Date(),
        attribution: sql`case when ${contacts.attribution} = '{}'::jsonb then excluded.attribution else ${contacts.attribution} end`,
      },
    }).returning({ ...getTableColumns(contacts), isNew: sql<boolean>`(xmax = 0)` });
  const { isNew, ...contact } = row;
  return { contact, isNew };
}

export async function submitBriefing(input: LeadInput, ctx: { locale: Locale; attribution: Attribution; marketing: boolean; assessmentSessionId?: string }) {
  const scoring = await getSetting("scoring");
  const score = scoreLead(input, scoring);
  const recommended = recommendService(input);
  const all = await db.select().from(services);
  const byKey = (k?: string) => all.find((s) => s.key === k);
  const target = byKey(input.serviceKey) ?? byKey(recommended);
  const recommendedName = byKey(recommended)?.content.pt.name ?? recommended;
  const [assessment] = ctx.assessmentSessionId ? await db.select().from(assessmentSessions).where(eq(assessmentSessions.id, ctx.assessmentSessionId)) : [];
  const briefing = buildBriefing(input, score, recommendedName, assessment?.result?.score);
  const bookingToken = randomToken();

  const { opp, isNew } = await db.transaction(async (tx) => {
    const { contact, isNew } = await upsertContact(tx, { ...input, jobTitle: input.role, source: "briefing", locale: ctx.locale, attribution: ctx.attribution });
    // One open opportunity per contact: a second request enriches it instead of duplicating the pipeline.
    const [open] = await tx.select().from(opportunities)
      .where(and(eq(opportunities.contactId, contact.id), notInArray(opportunities.stage, ["won", "lost"]))).orderBy(desc(opportunities.createdAt)).limit(1).for("update");
    const values = {
      organizationId: contact.organizationId, requestedServiceKey: input.serviceKey, recommendedServiceKey: recommended,
      ...score, valueCents: target?.priceCents ?? null, currency: target?.currency ?? "BRL", briefing,
      intake: Object.fromEntries(Object.entries(input).filter(([, v]) => v)) as Record<string, string>, bookingTokenHash: sha256(bookingToken),
    };
    const [opp] = open
      ? await tx.update(opportunities).set({ ...values, updatedAt: new Date() }).where(eq(opportunities.id, open.id)).returning()
      : await tx.insert(opportunities).values({
          ...values, contactId: contact.id, source: ctx.assessmentSessionId ? "assessment" : "website", attribution: ctx.attribution,
          stage: score.priority === "high" ? "qualified" : "new", probability: score.priority === "high" ? 25 : 10, nextAction: "Responder ao briefing",
        }).returning();
    await tx.insert(interactions).values({ contactId: contact.id, opportunityId: opp.id, kind: open ? "briefing_updated" : "briefing_received", data: { ...values.intake, score: score.score } });
    if (assessment && !assessment.contactId) await tx.update(assessmentSessions).set({ contactId: contact.id }).where(eq(assessmentSessions.id, assessment.id));
    return { opp, isNew };
  });

  if (ctx.marketing) await recordConsent(input.email, true, "briefing");
  if (isNew) await track("lead_created", { attribution: ctx.attribution, locale: ctx.locale, props: { source: "briefing" } });
  if (score.priority === "high") {
    await track("lead_qualified", { attribution: ctx.attribution, locale: ctx.locale });
    await raiseException("lead", `lead:${opp.id}`, `Lead prioritário: ${input.name}, ${input.company} (score ${score.score}).`, opp.id);
  }
  const booking = await getSetting("booking");
  const canBook = booking.enabled && (!booking.qualifiedOnly || score.priority === "high");
  const pt = ctx.locale === "pt";
  const stamp = opp.updatedAt.getTime();
  await sendMail({
    key: `briefing-admin:${opp.id}:${stamp}`, to: adminEmail(), template: "briefing_admin", locale: "pt",
    subject: `${score.priority === "high" ? "Prioridade alta: " : ""}briefing de ${input.name}, ${input.company}`, title: "Novo briefing recebido",
    paragraphs: [briefing], button: { label: "Abrir oportunidade", url: `${SITE_URL()}/admin/opportunities/${opp.id}` },
  });
  await sendMail({
    key: `briefing-lead:${opp.id}:${stamp}`, to: input.email, template: "briefing_lead", locale: ctx.locale,
    subject: pt ? "Recebemos o seu briefing" : "We received your briefing", title: pt ? "Seu briefing chegou" : "Your briefing has arrived",
    paragraphs: pt
      ? [`Olá, ${input.name}. Nicolas Cavalcanti vai ler suas informações e responder por este e-mail em até dois dias úteis.`, "Se quiser acrescentar algo, basta responder a esta mensagem."]
      : [`Hello, ${input.name}. Nicolas Cavalcanti will read your information and reply to this address within two business days.`, "To add anything, just reply to this message."],
    button: canBook ? { label: pt ? "Escolher um horário" : "Choose a time", url: SITE_URL() + toPublic(ctx.locale, `/booking?t=${bookingToken}`) } : undefined,
  });
  return { opportunityId: opp.id, bookingToken: canBook ? bookingToken : null, recommended };
}
