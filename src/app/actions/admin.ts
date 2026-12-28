"use server";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  db, articles, auditLogs, bookings, contacts, exceptions, files, interactions, ledgerEntries, opportunities, productAssets, productPrices, products, professionalInquiries, PUBLISH_STATUS, redirects, services, sessions, STAGES, tickets, timeEntries, users,
} from "@/db";
import { getSession, requireAdmin } from "@/lib/auth";
import { cancelBooking } from "@/lib/booking";
import { decrypt, sha256, verifyTotp } from "@/lib/crypto";
import { retryEmail } from "@/lib/email";
import { audit, track } from "@/lib/ops";
import { deliverableAssets, retryJob } from "@/lib/orders";
import { allow } from "@/lib/ratelimit";
import { toPublic } from "@/lib/routes";
import { fromFields } from "@/lib/json-form";
import { DEFAULT_SETTINGS, getSetting, saveSetting, type SettingsShape } from "@/lib/settings";
import type { Localized, ProductContent, ServiceContent } from "@/content/types";

export type AdminState = { ok?: string; error?: string };
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const cents = (v: string) => { const n = Number(v.replace(/\./g, "").replace(",", ".")); return v && Number.isFinite(n) && n >= 0 && n < 20_000_000 ? Math.round(n * 100) : null; };
/** Public pages are cached; any catalogue or content change refreshes them. */
const refresh = () => revalidatePath("/", "layout");
const slugOk = (v: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) && v.length <= 90;
/** Keeps old addresses working, without chains or loops. */
async function moved(from: string, to: string) {
  if (from === to) return;
  await db.delete(redirects).where(eq(redirects.fromPath, to));
  await db.update(redirects).set({ toPath: to }).where(eq(redirects.toPath, from));
  await db.insert(redirects).values({ fromPath: from, toPath: to }).onConflictDoUpdate({ target: redirects.fromPath, set: { toPath: to } });
}

export async function confirmMfa(_: AdminState, f: FormData): Promise<AdminState> {
  const cur = await getSession();
  if (!cur || cur.user.role !== "admin" || !cur.user.totpSecret) return { error: "Acesso negado." };
  if (!(await allow("mfa", 6, 900, cur.user.id))) return { error: "Muitas tentativas. Aguarde 15 minutos." };
  const step = verifyTotp(decrypt(cur.user.totpSecret), s(f, "code"), cur.user.totpLastStep);
  if (step === null) return { error: "Código inválido. Aguarde o próximo e tente de novo." };
  await db.update(users).set({ totpLastStep: step, totpEnabledAt: cur.user.totpEnabledAt ?? new Date() }).where(eq(users.id, cur.user.id));
  await db.update(sessions).set({ mfaVerifiedAt: new Date() }).where(eq(sessions.id, cur.session.id));
  await audit(cur.user.id, cur.user.totpEnabledAt ? "admin_login" : "mfa_enabled", "session", cur.session.id);
  redirect("/admin");
}

/* ---------- CRM ---------- */
export async function saveOpportunity(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const p = z.object({ id: z.uuid(), stage: z.enum(STAGES), probability: z.coerce.number().int().min(0).max(100), nextAction: z.string().max(300), nextActionAt: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/), lostReason: z.string().max(300), note: z.string().max(3000) }).safeParse(Object.fromEntries(f));
  if (!p.success) return { error: "Confira os campos." };
  const v = p.data;
  if (v.stage === "lost" && !v.lostReason) return { error: "Informe o motivo da perda." };
  const value = s(f, "value") ? cents(s(f, "value")) : null;
  if (s(f, "value") && value === null) return { error: "Valor inválido." };
  const [before] = await db.select().from(opportunities).where(eq(opportunities.id, v.id));
  if (!before) return { error: "Oportunidade não encontrada." };
  const closed = v.stage === "won" || v.stage === "lost";
  await db.update(opportunities).set({ stage: v.stage, probability: v.stage === "won" ? 100 : v.stage === "lost" ? 0 : v.probability, valueCents: value, nextAction: v.nextAction || null, nextActionAt: v.nextActionAt || null, lostReason: v.stage === "lost" ? v.lostReason : null, closedAt: closed ? (before.closedAt ?? new Date()) : null }).where(eq(opportunities.id, v.id));
  if (v.note) await db.insert(interactions).values({ contactId: before.contactId, opportunityId: v.id, kind: "note", data: { text: v.note } });
  if (before.stage !== v.stage) {
    await db.insert(interactions).values({ contactId: before.contactId, opportunityId: v.id, kind: "stage_changed", data: { from: before.stage, to: v.stage } });
    if (v.stage === "won") await track("opportunity_won", { attribution: before.attribution, props: { value: value ?? 0 } });
    if (v.stage === "proposal") await track("proposal_created", { attribution: before.attribution });
  }
  await audit(me.id, "update", "opportunity", v.id, { from: before.stage, to: v.stage, value });
  revalidatePath("/admin", "layout");
  return { ok: "Salvo." };
}
export async function saveInquiry(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const p = z.object({ id: z.uuid(), status: z.enum(professionalInquiries.status.enumValues), notes: z.string().max(3000) }).safeParse(Object.fromEntries(f));
  if (!p.success) return { error: "Confira os campos." };
  await db.update(professionalInquiries).set({ status: p.data.status, notes: p.data.notes || null }).where(eq(professionalInquiries.id, p.data.id));
  await audit(me.id, "update", "professional_inquiry", p.data.id, { status: p.data.status });
  revalidatePath("/admin/inquiries");
  return { ok: "Salvo." };
}

/* ---------- catalogue ---------- */
export async function saveCatalogItem(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const kind = s(f, "kind") === "product" ? "product" : "service";
  const id = s(f, "id");
  if (!z.uuid().safeParse(id).success) return { error: "Item inválido." };
  const status = z.enum(PUBLISH_STATUS).safeParse(s(f, "status"));
  const slugPt = s(f, "slugPt"), slugEn = s(f, "slugEn");
  if (!status.success || !slugOk(slugPt) || !slugOk(slugEn)) return { error: "Use apenas letras minúsculas sem acento, números e hífens no endereço." };
  const table = kind === "product" ? products : services;
  const [cur] = await db.select().from(table).where(eq(table.id, id));
  if (!cur) return { error: "Item não encontrado." };
  const content: Record<string, unknown> = {};
  for (const l of ["pt", "en"] as const) {
    const r = fromFields(cur.content[l], (k) => s(f, `${l}.${k}`));
    if ("error" in r) return { error: `${l === "pt" ? "Português" : "Inglês"}: ${r.error}` };
    content[l] = r.content;
  }
  try {
    if (kind === "service") {
      const price = s(f, "price") ? cents(s(f, "price")) : null;
      if (s(f, "price") && price === null) return { error: "Preço inválido." };
      await db.update(services).set({ status: status.data, slugPt, slugEn, priceCents: price, showPrice: f.get("showPrice") === "on", featured: f.get("featured") === "on", content: content as Localized<ServiceContent> }).where(eq(services.id, id));
    } else {
      const version = s(f, "version");
      if (!/^\d+(\.\d+){1,2}$/.test(version)) return { error: "Versão inválida. Exemplo: 1.0" };
      const prices: { currency: string; amountCents: number }[] = [];
      for (const currency of ["BRL", "USD", "EUR"]) {
        const raw = s(f, `price.${currency}`);
        if (!raw) continue;
        const c = cents(raw);
        if (!c) return { error: `Preço em ${currency} inválido.` };
        prices.push({ currency, amountCents: c });
      }
      const cp = cur as typeof products.$inferSelect;
      if (status.data === "published") {
        if (!prices.length) return { error: "Informe ao menos um preço antes de publicar." };
        if (cp.deliveryType === "static_download" && !(await deliverableAssets(id, version)).length) return { error: `Envie ao menos um arquivo da versão ${version} antes de publicar.` };
      }
      await db.transaction(async (tx) => {
        await tx.update(products).set({ status: status.data, slugPt, slugEn, version, content: content as Localized<ProductContent> }).where(eq(products.id, id));
        await tx.update(productPrices).set({ active: false }).where(eq(productPrices.productId, id));
        for (const x of prices) await tx.insert(productPrices).values({ ...x, productId: id }).onConflictDoUpdate({ target: [productPrices.productId, productPrices.currency], set: { amountCents: x.amountCents, active: true } });
      });
    }
  } catch { return { error: "Não foi possível salvar. Verifique se o endereço já está em uso." }; }
  const base = kind === "product" ? "/store" : "/solutions";
  await moved(toPublic("pt", `${base}/${cur.slugPt}`), toPublic("pt", `${base}/${slugPt}`));
  await moved(toPublic("en", `${base}/${cur.slugEn}`), toPublic("en", `${base}/${slugEn}`));
  await audit(me.id, "update", kind, id, { key: cur.key, status: [cur.status, status.data], price: s(f, "price") || s(f, "price.BRL") });
  refresh();
  return { ok: "Salvo." };
}

const MIME: Record<string, string> = { pdf: "application/pdf", zip: "application/zip", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation" };
async function storeUpload(file: FormDataEntryValue | null, allowed: string[]) {
  if (!(file instanceof File) || !file.size) return { error: "Escolha um arquivo." };
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!allowed.includes(ext)) return { error: `Formatos aceitos: ${allowed.join(", ")}.` };
  if (file.size > 4_000_000) return { error: "O limite é de 4 MB por arquivo." }; // the host refuses uploads above about 4.5 MB
  const data = Buffer.from(await file.arrayBuffer());
  const magic = data.subarray(0, 4).toString("latin1");
  if (ext === "pdf" ? magic !== "%PDF" : magic !== "PK\u0003\u0004") return { error: "O conteúdo não corresponde ao formato do arquivo." };
  const [row] = await db.insert(files).values({ name: file.name.slice(0, 160), mime: MIME[ext], size: data.length, sha256: sha256(data), data }).returning({ id: files.id });
  return { id: row.id };
}
export async function uploadAsset(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const productId = s(f, "productId"), label = s(f, "label");
  if (!z.uuid().safeParse(productId).success || !label) return { error: "Informe o nome do entregável." };
  const [p] = await db.select().from(products).where(eq(products.id, productId));
  if (!p) return { error: "Produto não encontrado." };
  const r = await storeUpload(f.get("file"), Object.keys(MIME));
  if ("error" in r) return { error: r.error };
  await db.insert(productAssets).values({ productId, version: p.version, locale: s(f, "locale") === "en" ? "en" : "pt", label: label.slice(0, 160), fileId: r.id! });
  await audit(me.id, "upload", "product_asset", productId, { label, version: p.version });
  refresh();
  return { ok: "Arquivo enviado." };
}
export async function removeAsset(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const id = s(f, "id");
  const [a] = await db.select({ a: productAssets, p: products }).from(productAssets).innerJoin(products, eq(products.id, productAssets.productId)).where(eq(productAssets.id, id));
  if (!a) return { error: "Arquivo não encontrado." };
  if (a.p.status === "published" && (await deliverableAssets(a.p.id, a.p.version)).filter((x) => x.id !== id).length === 0) return { error: "Este é o último arquivo de um produto publicado. Envie o substituto antes." };
  await db.update(productAssets).set({ active: false }).where(eq(productAssets.id, id));
  await audit(me.id, "deactivate", "product_asset", id);
  refresh();
  return { ok: "Retirado." };
}

/* ---------- articles ---------- */
export async function saveArticle(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const p = z.object({
    id: z.union([z.uuid(), z.literal("new")]), locale: z.enum(["pt", "en"]), slug: z.string().trim(), translationKey: z.string().trim().regex(/^[a-z0-9-]{3,90}$/), title: z.string().trim().min(5).max(160), metaTitle: z.string().trim().max(70), description: z.string().trim().min(50).max(170),
    body: z.string().trim().min(200).max(60_000), author: z.string().trim().min(2).max(100), tags: z.string().max(200), imageUrl: z.string().trim().regex(/^(\/[\w./-]+)?$/), serviceKey: z.string().max(60), productKey: z.string().max(60), assessmentKey: z.string().max(60), status: z.enum(PUBLISH_STATUS),
  }).safeParse(Object.fromEntries(f));
  if (!p.success) return { error: `Confira: ${[...new Set(p.error.issues.map((i) => String(i.path[0])))].join(", ")}. A descrição precisa de 50 a 170 caracteres e o texto, de pelo menos 200.` };
  const v = p.data;
  if (!slugOk(v.slug)) return { error: "Use apenas letras minúsculas sem acento, números e hífens no endereço." };
  if (v.status === "published" && f.get("reviewed") !== "on") return { error: "Confirme a revisão editorial antes de publicar." };
  const [cur] = v.id === "new" ? [] : await db.select().from(articles).where(eq(articles.id, v.id));
  const { id, ...rest } = v;
  const values = { ...rest, metaTitle: v.metaTitle || null, imageUrl: v.imageUrl || null, serviceKey: v.serviceKey || null, productKey: v.productKey || null, assessmentKey: v.assessmentKey || null, tags: v.tags.split(",").map((t) => t.trim()).filter(Boolean), publishedAt: v.status === "published" ? (cur?.publishedAt ?? new Date()) : (cur?.publishedAt ?? null) };
  let newId = id;
  try {
    if (cur) await db.update(articles).set(values).where(eq(articles.id, cur.id));
    else newId = (await db.insert(articles).values(values).returning({ id: articles.id }))[0].id;
  } catch { return { error: "Não foi possível salvar. Já existe um artigo com este endereço ou chave de tradução neste idioma." }; }
  if (cur?.publishedAt) await moved(toPublic(cur.locale, `/insights/${cur.slug}`), toPublic(v.locale, `/insights/${v.slug}`));
  await audit(me.id, cur ? "update" : "create", "article", newId, { slug: v.slug, status: v.status });
  refresh();
  if (!cur) redirect(`/admin/articles/${newId}`);
  return { ok: v.status === "published" ? "Publicado." : "Salvo." };
}

/* ---------- operations ---------- */
export async function updateException(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const id = s(f, "id"), note = s(f, "note").slice(0, 1000);
  const status = z.enum(exceptions.status.enumValues).safeParse(s(f, "status"));
  if (!z.uuid().safeParse(id).success || !status.success) return { error: "Confira os campos." };
  const [e] = await db.update(exceptions).set({ status: status.data, updatedAt: new Date(), history: sql`${exceptions.history} || ${JSON.stringify([{ at: new Date().toISOString(), by: me.email, note: note || `Status: ${status.data}` }])}::jsonb` }).where(eq(exceptions.id, id)).returning();
  if (e?.dedupeKey.startsWith("ticket:") && e.refId) await db.update(tickets).set({ status: status.data, resolvedAt: status.data === "resolved" ? new Date() : null, notes: note || undefined }).where(eq(tickets.id, e.refId));
  await audit(me.id, "update", "exception", id, { status: status.data });
  revalidatePath("/admin", "layout");
  return { ok: "Salvo." };
}
export async function retryException(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const [e] = await db.select().from(exceptions).where(eq(exceptions.id, s(f, "id")));
  if (!e?.retryable || !e.refId) return { error: "Esta exceção não permite reprocessamento." };
  const r = e.kind === "generation" ? await retryJob(e.refId) : e.kind === "email" ? await retryEmail(e.refId) : "unsupported";
  await audit(me.id, "retry", "exception", e.id, { result: r });
  revalidatePath("/admin", "layout");
  return r === "succeeded" || r === "sent" ? { ok: "Reprocessado com sucesso." } : { error: `Ainda falhou (${r}). Veja os detalhes.` };
}
export async function adminCancelBooking(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const id = s(f, "id");
  if (!(await cancelBooking({ id }))) return { error: "A reunião já não está ativa." };
  await audit(me.id, "cancel", "booking", id);
  revalidatePath("/admin/bookings");
  return { ok: "Cancelada. O convidado foi avisado." };
}
export async function closeBooking(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const status = s(f, "status") === "no_show" ? "no_show" : "completed";
  await db.update(bookings).set({ status }).where(and(eq(bookings.id, s(f, "id")), eq(bookings.status, "confirmed")));
  await audit(me.id, status, "booking", s(f, "id"));
  revalidatePath("/admin/bookings");
  return { ok: "Salvo." };
}
export async function addTime(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const p = z.object({ day: z.iso.date(), hours: z.string(), activity: z.enum(timeEntries.activity.enumValues), note: z.string().max(300) }).safeParse(Object.fromEntries(f));
  const h = p.success ? Number(p.data.hours.replace(",", ".")) : NaN;
  if (!p.success || !(h > 0 && h <= 24)) return { error: "Informe a data e de 0 a 24 horas." };
  await db.insert(timeEntries).values({ day: p.data.day, minutes: Math.round(h * 60), activity: p.data.activity, note: p.data.note || null });
  await audit(me.id, "create", "time_entry");
  revalidatePath("/admin/ledger");
  return { ok: "Registrado." };
}
export async function addLedger(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const p = z.object({ day: z.iso.date(), kind: z.enum(ledgerEntries.kind.enumValues), description: z.string().trim().min(3).max(200) }).safeParse(Object.fromEntries(f));
  const amount = cents(s(f, "amount"));
  if (!p.success || !amount) return { error: "Informe data, descrição e valor." };
  await db.insert(ledgerEntries).values({ ...p.data, amountCents: amount, recurring: f.get("recurring") === "on" });
  await audit(me.id, "create", "ledger_entry", undefined, { ...p.data, amount });
  revalidatePath("/admin/ledger");
  return { ok: "Registrado." };
}

/* ---------- settings ---------- */
export async function saveSettings(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const key = z.enum(["company", "scoring", "booking", "founder", "upsell"]).safeParse(s(f, "key"));
  if (!key.success) return { error: "Configuração inválida." };
  const n = (k: string, min: number, max: number) => { const v = Number(s(f, k)); if (!Number.isInteger(v) || v < min || v > max) throw new Error(`${k}: use um número entre ${min} e ${max}.`); return v; };
  const list = (k: string) => s(f, k).split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  try {
    if (key.data === "company") {
      const linkedin = s(f, "linkedin");
      if (linkedin && !/^https:\/\/([\w-]+\.)?linkedin\.com\//.test(linkedin)) throw new Error("O endereço do LinkedIn deve começar com https://www.linkedin.com/.");
      if (!z.email().safeParse(s(f, "email")).success) throw new Error("E-mail inválido.");
      await saveSetting("company", { legalName: s(f, "legalName"), taxId: s(f, "taxId"), address: s(f, "address"), linkedin, email: s(f, "email") });
    } else if (key.data === "scoring") {
      const v = { investment: n("investment", 0, 100), urgency: n("urgency", 0, 100), authority: n("authority", 0, 100), intent: n("intent", 0, 100), high: n("high", 1, 100), qualifying: n("qualifying", 0, 99) };
      if (v.investment + v.urgency + v.authority + v.intent !== 100) throw new Error("A soma dos pesos precisa ser 100.");
      if (v.qualifying >= v.high) throw new Error("O corte de alta prioridade deve ser maior que o de qualificação.");
      await saveSetting("scoring", v);
    } else if (key.data === "booking") {
      const weekly: SettingsShape["booking"]["weekly"] = {};
      for (let d = 0; d < 7; d++) {
        weekly[d] = s(f, `day${d}`).split(",").map((x) => x.trim()).filter(Boolean).map((r) => {
          const m = r.match(/^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/);
          if (!m || r.slice(0, 5) >= r.slice(6)) throw new Error("Horários no formato 09:00-12:00, separados por vírgula.");
          return [r.slice(0, 5), r.slice(6)] as [string, string];
        });
      }
      const blockedDates = list("blockedDates");
      if (blockedDates.some((d) => !z.iso.date().safeParse(d).success)) throw new Error("Datas bloqueadas no formato 2027-01-31, uma por linha.");
      const timezone = s(f, "timezone");
      try { new Intl.DateTimeFormat("en", { timeZone: timezone }); } catch { throw new Error("Fuso horário inválido. Exemplo: America/Sao_Paulo."); }
      const meetingUrl = s(f, "meetingUrl");
      if (meetingUrl && !/^https:\/\/\S+$/.test(meetingUrl)) throw new Error("O link da reunião deve começar com https://.");
      await saveSetting("booking", { enabled: f.get("enabled") === "on", qualifiedOnly: f.get("qualifiedOnly") === "on", timezone, weekly, blockedDates, meetingUrl, durationMin: n("durationMin", 15, 180), bufferMin: n("bufferMin", 0, 120), maxPerDay: n("maxPerDay", 1, 12), minNoticeHours: n("minNoticeHours", 1, 240), horizonDays: n("horizonDays", 1, 90) });
    } else if (key.data === "founder") {
      // One entry per line: period | title PT | title EN | organisation | text PT | text EN
      const entries = (k: string) => list(k).map((l) => { const p = l.split("|").map((x) => x.trim()); if (p.length < 4 || p.slice(0, 4).some((x) => !x)) throw new Error("Use: período | cargo em português | cargo em inglês | empresa | texto em português | texto em inglês."); return { period: p[0], title: { pt: p[1], en: p[2] }, org: p[3], text: { pt: p[4] ?? "", en: p[5] ?? "" } }; });
      const prev = await getSetting("founder");
      const cv = async (k: string, old: string) => { const file = f.get(k); if (!(file instanceof File) || !file.size) return f.get(`${k}.remove`) === "on" ? "" : old; const r = await storeUpload(file, ["pdf"]); if ("error" in r) throw new Error(r.error); return r.id!; };
      const photoUrl = s(f, "photoUrl");
      if (photoUrl && !/^\/[\w./-]+$/.test(photoUrl)) throw new Error("A foto deve ser um arquivo do próprio site, como /brand/nicolas.jpg.");
      if (!s(f, "bioPt") || !s(f, "bioEn")) throw new Error("A biografia é obrigatória nos dois idiomas.");
      await saveSetting("founder", {
        openToWork: f.get("openToWork") === "on", bio: { pt: s(f, "bioPt"), en: s(f, "bioEn") }, experience: entries("experience"), education: entries("education"), certifications: list("certifications"), technologies: list("technologies"),
        languages: list("languages").map((l) => { const [pt, en] = l.split("|").map((x) => x.trim()); return { pt, en: en || pt }; }), photoUrl, cvPtFileId: await cv("cvPt", prev.cvPtFileId), cvEnFileId: await cv("cvEn", prev.cvEnFileId),
      });
    } else {
      const v: Record<string, string> = {};
      for (const k of Object.keys(DEFAULT_SETTINGS.upsell)) if (s(f, k)) v[k] = s(f, k);
      await saveSetting("upsell", v);
    }
  } catch (e) { return { error: e instanceof Error ? e.message : "Não foi possível salvar." }; }
  await audit(me.id, "update", "settings", key.data);
  refresh();
  return { ok: "Salvo." };
}

/** Removes personal data and keeps fiscal and statistical records (LGPD art. 16, I). */
export async function anonymizeContact(_: AdminState, f: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const id = s(f, "id");
  const [c] = await db.select().from(contacts).where(eq(contacts.id, id));
  if (!c) return { error: "Contato não encontrado." };
  const alias = `removido-${id.slice(0, 8)}@anonimo.invalid`;
  await db.transaction(async (tx) => {
    await tx.update(contacts).set({ email: alias, name: null, jobTitle: null, attribution: {} }).where(eq(contacts.id, id));
    await tx.update(opportunities).set({ intake: {}, briefing: null, bookingTokenHash: null }).where(eq(opportunities.contactId, id));
    await tx.delete(interactions).where(eq(interactions.contactId, id));
    await tx.update(tickets).set({ email: alias, message: "Conteúdo removido." }).where(eq(tickets.email, c.email));
    await tx.execute(sql`delete from email_events where to_email = ${c.email}`);
    await tx.execute(sql`delete from login_tokens where email = ${c.email}`);
    await tx.execute(sql`delete from consent_records where email = ${c.email}`);
    await tx.execute(sql`update exceptions set message = 'Conteúdo removido.', history = '[]' where message like ${`%${c.email.replace(/[%_\\]/g, "\\$&")}%`}`);
  });
  await db.insert(auditLogs).values({ actorId: me.id, action: "anonymize", entity: "contact", entityId: id });
  revalidatePath("/admin", "layout");
  return { ok: "Dados pessoais removidos. Pedidos pagos foram mantidos por obrigação fiscal." };
}
