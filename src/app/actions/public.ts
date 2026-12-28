"use server";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, professionalInquiries, tickets } from "@/db";
import type { Locale } from "@/content/types";
import { endSession, getSession, sendLoginLink } from "@/lib/auth";
import { submitBriefing } from "@/lib/crm";
import { recordConsent, sendMail, unsubscribeValid } from "@/lib/email";
import { adminEmail, emailReady, SITE_URL } from "@/lib/env";
import { LEAD_OPTIONS } from "@/lib/leads";
import { parseAttribution, raiseException, track } from "@/lib/ops";
import { createCheckout } from "@/lib/orders";
import { book, cancelBooking, reschedule } from "@/lib/booking";
import { allow } from "@/lib/ratelimit";
import { safeRedirect, toPublic } from "@/lib/routes";
import { getServices } from "@/lib/catalog";

export type FormState = { ok?: boolean; error?: string; fields?: Record<string, string>; values?: Record<string, string>; data?: Record<string, string | null> };

const text = (max: number, min = 1) => z.string().trim().min(min, min > 1 ? "too_short" : "required").max(max, "generic");
const opt = (max: number) => z.string().trim().max(max, "generic").transform((v) => v || undefined).optional();
const email = z.string().trim().min(1, "required").pipe(z.email("email_invalid").max(200));
const oneOf = (f: keyof typeof LEAD_OPTIONS) => z.enum(LEAD_OPTIONS[f].map((o) => o.value) as [string, ...string[]], { error: "required" });
const optOf = (f: keyof typeof LEAD_OPTIONS) => z.preprocess((v) => v || undefined, oneOf(f).optional());
const locale = z.enum(["pt", "en"]);

function parse<T extends z.ZodType>(schema: T, form: FormData): { data: z.infer<T> } | { state: FormState } {
  const raw = Object.fromEntries([...form].filter(([k, v]) => typeof v === "string" && !k.startsWith("$"))) as Record<string, string>;
  const r = schema.safeParse(raw);
  if (r.success) return { data: r.data };
  const fields: Record<string, string> = {};
  for (const i of r.error.issues) fields[String(i.path[0])] ??= i.message;
  return { state: { error: "errorTitle", fields, values: raw } };
}
/** Hidden field that people never see. Bots get a success message and nothing is stored. */
const isBot = (form: FormData) => Boolean(form.get("website"));

export async function sendBriefing(_: FormState, form: FormData): Promise<FormState> {
  if (isBot(form)) return { ok: true };
  if (!emailReady()) return { error: "generic" };
  const p = parse(z.object({
    locale, name: text(120), company: text(160), email, role: oneOf("role"), segment: optOf("segment"), size: optOf("size"), problem: oneOf("problem"),
    description: text(3000, 20), goal: text(1000, 5), urgency: oneOf("urgency"), investment: optOf("investment"), service: opt(60), assessment: z.uuid().optional().catch(undefined), marketing: opt(5), attribution: opt(3000),
  }), form);
  if ("state" in p) return p.state;
  if (!(await allow("briefing", 5, 3600))) return { error: "too_many", values: Object.fromEntries(form) as Record<string, string> };
  const { locale: loc, marketing, attribution, assessment, service, ...input } = p.data;
  const services = await getServices();
  const serviceKey = services.find((s) => s.key === service)?.key;
  const r = await submitBriefing({ ...input, serviceKey }, { locale: loc, attribution: parseAttribution(attribution), marketing: marketing === "on", assessmentSessionId: assessment });
  const rec = services.find((s) => s.key === r.recommended);
  return { ok: true, data: { booking: r.bookingToken ? toPublic(loc, `/booking?t=${r.bookingToken}`) : null, name: rec?.content[loc].name ?? null, summary: rec?.content[loc].headline ?? null, url: rec ? toPublic(loc, `/solutions/${loc === "pt" ? rec.slugPt : rec.slugEn}`) : null } };
}

export async function sendInquiry(_: FormState, form: FormData): Promise<FormState> {
  if (isBot(form)) return { ok: true };
  if (!emailReady()) return { error: "generic" };
  const url = z.string().trim().refine((v) => !v || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v), "url_invalid").transform((v) => v || undefined);
  const p = parse(z.object({ locale, name: text(120), company: text(160), email, roleTitle: text(160), description: text(4000, 20), workMode: z.enum(["remote", "hybrid", "onsite"], { error: "required" }), location: opt(160), timezone: opt(80), contractType: opt(40), compensation: opt(120), link: url }), form);
  if ("state" in p) return p.state;
  if (!(await allow("inquiry", 5, 3600))) return { error: "too_many" };
  const { locale: loc, ...v } = p.data;
  const [row] = await db.insert(professionalInquiries).values(v).returning();
  after(async () => {
    await sendMail({ key: `inquiry-admin:${row.id}`, to: adminEmail(), template: "inquiry_admin", locale: "pt", subject: `Oportunidade: ${v.roleTitle}, ${v.company}`, title: "Nova oportunidade profissional", paragraphs: [`${v.name}, ${v.company} (${v.email})`, `Cargo: ${v.roleTitle}\nModalidade: ${v.workMode}\nLocal: ${v.location ?? "não informado"}\nRemuneração: ${v.compensation ?? "não informada"}`, v.description], button: { label: "Abrir no painel", url: `${SITE_URL()}/admin/inquiries` } });
    await sendMail({ key: `inquiry:${row.id}`, to: v.email, template: "inquiry", locale: loc, subject: loc === "pt" ? "Recebemos a oportunidade" : "We received the opportunity", title: loc === "pt" ? "Oportunidade recebida" : "Opportunity received", paragraphs: [loc === "pt" ? `Olá, ${v.name}. Nicolas Cavalcanti recebeu os dados da posição de ${v.roleTitle} e responde diretamente a este e-mail quando houver interesse.` : `Hello, ${v.name}. Nicolas Cavalcanti received the details for the ${v.roleTitle} position and will reply to this address if interested.`] });
  });
  return { ok: true };
}

export async function sendTicket(_: FormState, form: FormData): Promise<FormState> {
  if (isBot(form)) return { ok: true };
  if (!emailReady()) return { error: "generic" };
  const p = parse(z.object({ locale, kind: z.enum(tickets.kind.enumValues, { error: "required" }), email, orderNumber: opt(40), message: text(3000, 10) }), form);
  if ("state" in p) return p.state;
  if (!(await allow("ticket", 6, 3600))) return { error: "too_many" };
  const session = await getSession();
  const { locale: loc, ...v } = p.data;
  const [row] = await db.insert(tickets).values({ ...v, userId: session && session.user.email === v.email.toLowerCase() ? session.user.id : null }).returning();
  const kind = v.kind.startsWith("privacy") ? "privacy" : v.kind === "refund" ? "refund" : "support";
  await raiseException(kind, `ticket:${row.id}`, `${{ privacy: "Solicitação de privacidade", refund: "Pedido de reembolso", support: "Pedido de suporte" }[kind]} de ${v.email}${v.orderNumber ? `, pedido ${v.orderNumber}` : ""}: ${v.message.slice(0, 400)}`, row.id);
  after(async () => {
    await track("support_requested", { locale: loc, props: { kind: v.kind } });
    await sendMail({ key: `ticket-admin:${row.id}`, to: adminEmail(), template: "ticket_admin", locale: "pt", subject: `Suporte (${v.kind}): ${v.email}`, title: "Novo pedido de suporte", paragraphs: [v.message], button: { label: "Abrir central de exceções", url: `${SITE_URL()}/admin/exceptions` } });
  });
  return { ok: true };
}

export async function requestLogin(_: FormState, form: FormData): Promise<FormState> {
  if (isBot(form)) return { ok: true };
  const p = parse(z.object({ locale, email, next: opt(300) }), form);
  if ("state" in p) return p.state;
  if (!emailReady()) return { error: "disabled" };
  const byIp = await allow("login", 10, 900);
  const byMail = await allow("login-mail", 5, 900, p.data.email.toLowerCase());
  if (!byIp || !byMail) return { error: "too_many" };
  // Same answer whether or not the address has an account.
  await sendLoginLink(p.data.email, p.data.locale, safeRedirect(p.data.next, "") || undefined);
  return { ok: true };
}
export async function logout() {
  const s = await getSession();
  await endSession();
  redirect(toPublic((s?.user.locale as Locale) ?? "pt", "/login"));
}

export async function startCheckout(_: FormState, form: FormData): Promise<FormState> {
  const p = parse(z.object({ locale, product: text(60), currency: text(3), name: text(120, 2), email, company: opt(160), terms: z.literal("on", { error: "required" }), assessment: z.uuid().optional().catch(undefined), attribution: opt(3000) }), form);
  if ("state" in p) return p.state;
  if (!(await allow("checkout", 10, 3600))) return { error: "too_many" };
  const v = p.data;
  const r = await createCheckout({ productKey: v.product, currency: v.currency, email: v.email, name: v.name, company: v.company, locale: v.locale, attribution: parseAttribution(v.attribution), assessmentSessionId: v.assessment });
  if ("error" in r) return { error: r.error, values: Object.fromEntries(form) as Record<string, string> };
  redirect(r.url);
}

export async function bookSlot(_: FormState, form: FormData): Promise<FormState> {
  const p = z.object({ locale, token: z.string().max(100), mode: z.enum(["new", "move"]), slot: z.iso.datetime(), timezone: z.string().max(60) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "required" };
  if (!(await allow("booking", 10, 3600))) return { error: "too_many" };
  let tz = p.data.timezone;
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { tz = "America/Sao_Paulo"; }
  const at = new Date(p.data.slot);
  const r = p.data.mode === "new" ? await book(p.data.token, at, tz, p.data.locale) : await reschedule(p.data.token, at, tz);
  if ("error" in r) return { error: r.error };
  return { ok: true, data: { manage: toPublic(p.data.locale, `/booking?b=${r.manage}`), at: at.toISOString() } };
}
export async function cancelSlot(_: FormState, form: FormData): Promise<FormState> {
  const token = String(form.get("token") ?? "");
  return (await cancelBooking({ token })) ? { ok: true } : { error: "forbidden" };
}

export async function unsubscribe(_: FormState, form: FormData): Promise<FormState> {
  const e = String(form.get("e") ?? ""), tk = String(form.get("t") ?? "");
  if (!e || !unsubscribeValid(e, tk)) return { error: "bad" };
  await recordConsent(e, false, "unsubscribe_link");
  return { ok: true };
}
export async function setMarketing(form: FormData) {
  const s = await getSession();
  if (!s) return;
  await recordConsent(s.user.email, form.get("granted") === "1", "account_settings");
  redirect(toPublic(s.user.locale as Locale, "/workspace/settings"));
}
