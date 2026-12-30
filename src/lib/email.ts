import { and, desc, eq, inArray, lt } from "drizzle-orm";
import { db, consentRecords, emailEvents } from "@/db";
import type { Locale } from "@/content/types";
import { emailConfig, SITE_URL } from "./env";
import { hmac, safeEqual } from "./crypto";
import { log, raiseException, resolveException } from "./ops";
import { toPublic } from "./routes";

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function hasMarketingConsent(email: string) {
  const [row] = await db.select().from(consentRecords)
    .where(and(eq(consentRecords.email, email.toLowerCase()), eq(consentRecords.purpose, "marketing")))
    .orderBy(desc(consentRecords.createdAt)).limit(1);
  return row?.granted ?? false;
}
export const recordConsent = (email: string, granted: boolean, source: string) =>
  db.insert(consentRecords).values({ email: email.toLowerCase(), purpose: "marketing", granted, source });

export const unsubscribeToken = (email: string) => hmac("unsubscribe", email.toLowerCase());
export const unsubscribeValid = (email: string, token: string) => safeEqual(unsubscribeToken(email), token);
const unsubscribeUrl = (locale: Locale, email: string) =>
  SITE_URL() + toPublic(locale, `/unsubscribe?e=${encodeURIComponent(email)}&t=${unsubscribeToken(email)}`);

type Mail = {
  /** Same key = same message: repeated events never send twice. */
  key: string; to: string; template: string; locale: Locale; subject: string;
  title: string; paragraphs: string[]; button?: { label: string; url: string }; note?: string;
  category?: "transactional" | "marketing"; attachments?: { filename: string; content: string }[];
};

function render(m: Mail) {
  const unsub = m.category === "marketing"
    ? `<p style="margin:16px 0 0"><a style="color:#526777" href="${esc(unsubscribeUrl(m.locale, m.to))}">${m.locale === "pt" ? "Cancelar comunicações promocionais" : "Unsubscribe from promotional e-mails"}</a></p>` : "";
  return `<!doctype html><html lang="${m.locale === "pt" ? "pt-BR" : "en"}"><body style="margin:0;background:#FBF7F2;font-family:Lato,Arial,sans-serif;color:#23292C">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<img src="${SITE_URL()}/brand/logo-horizontal.png" width="220" alt="Cavalcanti Consulting" style="display:block;margin-bottom:28px">
<div style="background:#fff;border:1px solid #DCD4CB;border-top:3px solid #A21019;padding:28px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;color:#02294F">${esc(m.title)}</h1>
${m.paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;white-space:pre-line">${esc(p)}</p>`).join("")}
${m.button ? `<p style="margin:24px 0 8px"><a href="${esc(m.button.url)}" style="display:inline-block;background:#02294F;color:#fff;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:8px">${esc(m.button.label)}</a></p>` : ""}
${m.note ? `<p style="margin:18px 0 0;font-size:13px;line-height:1.5;color:#526777">${esc(m.note)}</p>` : ""}
</div><div style="font-size:12px;line-height:1.6;color:#526777;padding-top:20px">Cavalcanti Consulting. ${m.locale === "pt" ? "Transformação. Inteligência. Valor." : "Transformation. Intelligence. Value."}<br>contato@cavalcanticonsulting.com${unsub}</div></div></body></html>`;
}

/** Writes to the outbox first and then tries to deliver, so a provider failure never loses a message. */
export async function sendMail(m: Mail) {
  const category = m.category ?? "transactional";
  const to = m.to.toLowerCase();
  const suppressed = category === "marketing" && !(await hasMarketingConsent(to));
  const [row] = await db.insert(emailEvents).values({
    idempotencyKey: m.key, to, template: m.template, category, subject: m.subject,
    html: suppressed ? null : render(m), attachments: m.attachments,
    status: suppressed ? "suppressed" : emailConfig() ? "queued" : "disabled",
  }).onConflictDoNothing().returning();
  if (!row || row.status !== "queued") {
    if (row?.status === "disabled") {
      log("warn", "email_disabled", { template: m.template });
      if (process.env.NODE_ENV !== "production" && m.button) console.info(`[dev e-mail] ${m.subject}\n  ${m.button.url}`);
    }
    return row?.status ?? "duplicate";
  }
  return deliver(row);
}

/** A second try one second later covers short provider failures. The scheduled routine covers the long ones. */
async function callProvider(init: RequestInit) {
  const call = () => fetch("https://api.resend.com/emails", { ...init, signal: AbortSignal.timeout(10_000) });
  const first = await call().catch(() => null);
  if (first && first.status !== 429 && first.status < 500) return first;
  await new Promise((r) => setTimeout(r, 1_000));
  return call();
}

async function deliver(row: typeof emailEvents.$inferSelect) {
  const cfg = emailConfig();
  if (!cfg) return row.status;
  const attempts = row.attempts + 1;
  try {
    if (row.category === "marketing" && !(await hasMarketingConsent(row.to))) {
      await db.update(emailEvents).set({ status: "suppressed" }).where(eq(emailEvents.id, row.id));
      return "suppressed";
    }
    const res = await callProvider({
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": row.id },
      body: JSON.stringify({ from: cfg.from, to: [row.to], subject: row.subject, html: row.html, reply_to: "contato@cavalcanticonsulting.com", attachments: row.attachments ?? undefined }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const { id } = (await res.json()) as { id?: string };
    // The body can hold sign-in links: it is erased once delivered.
    await db.update(emailEvents).set({ status: "sent", attempts, providerId: id, sentAt: new Date(), html: null, attachments: null, lastError: null }).where(eq(emailEvents.id, row.id));
    await resolveException(`email:${row.id}`, "E-mail entregue ao provedor.");
    return "sent";
  } catch (err) {
    const lastError = String(err).slice(0, 500);
    await db.update(emailEvents).set({ status: "failed", attempts, lastError }).where(eq(emailEvents.id, row.id));
    log("error", "email_failed", { template: row.template, attempts, lastError });
    if (attempts >= 3) await raiseException("email", `email:${row.id}`, `Falha ao enviar "${row.template}" para ${row.to}: ${lastError}`, row.id, true);
    return "failed";
  }
}

export async function retryEmails() {
  const rows = await db.select().from(emailEvents)
    .where(and(inArray(emailEvents.status, ["queued", "failed"]), lt(emailEvents.attempts, 3), lt(emailEvents.createdAt, new Date(Date.now() - 60_000)))).limit(20);
  for (const r of rows) await deliver(r);
  return rows.length;
}
export async function retryEmail(id: string) {
  const [row] = await db.select().from(emailEvents).where(eq(emailEvents.id, id));
  return row && row.html ? deliver(row) : "missing";
}
