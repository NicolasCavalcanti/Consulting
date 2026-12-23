import { desc, eq } from "drizzle-orm";
import { contacts, db, opportunities, orders, organizations } from "@/db";
import { getAdmin } from "@/lib/auth";
import { audit, channelOf } from "@/lib/ops";

/** Values that a spreadsheet would run as a formula are neutralised. */
const cell = (v: unknown) => { let s = v instanceof Date ? v.toISOString() : String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
const SETS: Record<string, () => Promise<Record<string, unknown>[]>> = {
  contacts: async () => (await db.select({ c: contacts, org: organizations.name }).from(contacts).leftJoin(organizations, eq(organizations.id, contacts.organizationId)).orderBy(desc(contacts.createdAt))).map(({ c, org }) => ({ nome: c.name, email: c.email, cargo: c.jobTitle, empresa: org, idioma: c.locale, origem: c.source, canal: channelOf(c.attribution), criado_em: c.createdAt })),
  opportunities: async () => (await db.select({ o: opportunities, email: contacts.email, org: organizations.name }).from(opportunities).innerJoin(contacts, eq(contacts.id, opportunities.contactId)).leftJoin(organizations, eq(organizations.id, opportunities.organizationId)).orderBy(desc(opportunities.createdAt))).map(({ o, email, org }) => ({ empresa: org, email, etapa: o.stage, prioridade: o.priority, score: o.score, valor: o.valueCents === null ? "" : o.valueCents / 100, moeda: o.currency, probabilidade: o.probability, servico: o.requestedServiceKey ?? o.recommendedServiceKey, proxima_acao: o.nextAction, data_proxima_acao: o.nextActionAt, motivo_perda: o.lostReason, canal: channelOf(o.attribution), criado_em: o.createdAt, fechado_em: o.closedAt })),
  orders: async () => (await db.select().from(orders).orderBy(desc(orders.createdAt))).map((o) => ({ pedido: o.number, nome: o.name, email: o.email, empresa: o.company, moeda: o.currency, total: o.totalCents / 100, devolvido: o.refundedCents / 100, situacao: o.status, canal: channelOf(o.attribution), criado_em: o.createdAt, pago_em: o.paidAt, entregue_em: o.deliveredAt })),
};
export async function GET(req: Request) {
  const me = await getAdmin();
  if (!me) return new Response("Not found", { status: 404 });
  const t = new URL(req.url).searchParams.get("t") ?? "";
  if (!Object.hasOwn(SETS, t)) return new Response("Not found", { status: 404 });
  const rows = await SETS[t]();
  await audit(me.id, "export", t, undefined, { rows: rows.length });
  const head = Object.keys(rows[0] ?? {});
  const csv = "\uFEFF" + [head.map(cell).join(";"), ...rows.map((r) => head.map((h) => cell(r[h])).join(";"))].join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${t}.csv"`, "Cache-Control": "no-store" } });
}
