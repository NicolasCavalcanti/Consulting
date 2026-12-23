import { eq } from "drizzle-orm";
import { db, bookings, consentRecords, contacts, interactions, opportunities, tickets } from "@/db";
import { getSession } from "@/lib/auth";
import { assessmentsOf, library, ordersOf } from "@/lib/workspace";

export async function GET() {
  const s = await getSession();
  if (!s) return new Response("Unauthorized", { status: 401 });
  const { user } = s;
  const [contact] = await db.select().from(contacts).where(eq(contacts.email, user.email));
  const data = {
    exportedAt: new Date(), account: { email: user.email, name: user.name, locale: user.locale, createdAt: user.createdAt },
    contact: contact ?? null,
    requests: contact ? (await db.select().from(opportunities).where(eq(opportunities.contactId, contact.id))).map((o) => ({ createdAt: o.createdAt, intake: o.intake })) : [],
    interactions: contact ? await db.select({ kind: interactions.kind, data: interactions.data, createdAt: interactions.createdAt }).from(interactions).where(eq(interactions.contactId, contact.id)) : [],
    bookings: contact ? (await db.select().from(bookings).where(eq(bookings.contactId, contact.id))).map((b) => ({ startsAt: b.startsAt, status: b.status })) : [],
    orders: (await ordersOf(user.id)).map(({ order: o, item }) => ({ number: o.number, product: item.name, totalCents: o.totalCents, currency: o.currency, status: o.status, createdAt: o.createdAt })),
    products: (await library(user.id)).map((l) => ({ product: l.product.key, version: l.ent.productVersion, status: l.ent.status })),
    assessments: (await assessmentsOf(user.id)).map((a) => ({ assessment: a.def.key, version: a.version, answers: a.s.answers, result: a.s.result, createdAt: a.s.createdAt })),
    consents: await db.select().from(consentRecords).where(eq(consentRecords.email, user.email)),
    tickets: await db.select({ kind: tickets.kind, message: tickets.message, status: tickets.status, createdAt: tickets.createdAt }).from(tickets).where(eq(tickets.userId, user.id)),
  };
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="meus-dados.json"' } });
}
