import { and, count, eq, gte, inArray, lt, notInArray, sql } from "drizzle-orm";
import {
  db, analyticsEvents, contacts, emailEvents, exceptions, generationJobs, ledgerEntries, opportunities, orderItems, orders, payments, tickets, timeEntries, type Attribution,
} from "@/db";
import { zonedToUtc } from "./booking";
import { channelOf } from "./ops";

const TZ = "America/Sao_Paulo";
export const monthOf = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit" }).format(d);
export const shiftMonth = (m: string, by: number) => { const [y, mo] = m.split("-").map(Number); return new Date(Date.UTC(y, mo - 1 + by, 15)).toISOString().slice(0, 7); };
const tally = <T>(rows: T[], key: (r: T) => string, val: (r: T) => number = () => 1) => {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + val(r));
  return [...m].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
};
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);

/** RF-043. Everything is computed from recorded facts; a metric without data is null, never an estimate. */
export async function cockpit(month: string) {
  const from = zonedToUtc(`${month}-01`, "00:00", TZ);
  const next = shiftMonth(month, 1);
  const to = zonedToUtc(`${next}-01`, "00:00", TZ);
  const inTime = (c: Parameters<typeof gte>[0]) => and(gte(c, from), lt(c, to));
  const inDay = (c: Parameters<typeof gte>[0]) => and(gte(c, `${month}-01`), lt(c, `${next}-01`));
  const [pay, ledger, time, newContacts, openOpps, closed, newOpps, sold, jobs, mails, exc, tick, events, visits, views, landings] = await Promise.all([
    db.select({ kind: payments.kind, cents: payments.amountCents, currency: payments.currency, attribution: orders.attribution, number: orders.id }).from(payments).innerJoin(orders, eq(orders.id, payments.orderId)).where(inTime(payments.createdAt)),
    db.select().from(ledgerEntries).where(inDay(ledgerEntries.day)),
    db.select().from(timeEntries).where(inDay(timeEntries.day)),
    db.select({ source: contacts.source, attribution: contacts.attribution }).from(contacts).where(inTime(contacts.createdAt)),
    db.select().from(opportunities).where(notInArray(opportunities.stage, ["won", "lost"])),
    db.select().from(opportunities).where(and(inArray(opportunities.stage, ["won", "lost"]), inTime(opportunities.closedAt))),
    db.select({ priority: opportunities.priority }).from(opportunities).where(inTime(opportunities.createdAt)),
    db.select({ name: orderItems.name, cents: orderItems.unitCents, currency: orders.currency }).from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).where(inTime(orders.paidAt)),
    db.select({ status: generationJobs.status, seconds: sql<number>`extract(epoch from ${generationJobs.finishedAt} - ${generationJobs.createdAt})::float` }).from(generationJobs).where(inTime(generationJobs.createdAt)),
    db.select({ status: emailEvents.status, n: count() }).from(emailEvents).where(inTime(emailEvents.createdAt)).groupBy(emailEvents.status),
    db.select({ kind: exceptions.kind, n: count() }).from(exceptions).where(sql`${exceptions.status} <> 'resolved'`).groupBy(exceptions.kind),
    db.select({ n: count() }).from(tickets).where(inTime(tickets.createdAt)),
    db.select({ name: analyticsEvents.name, n: count(), sessions: sql<number>`count(distinct ${analyticsEvents.sessionId})::int` }).from(analyticsEvents).where(inTime(analyticsEvents.createdAt)).groupBy(analyticsEvents.name),
    db.selectDistinctOn([analyticsEvents.sessionId], { attribution: analyticsEvents.attribution }).from(analyticsEvents).where(and(eq(analyticsEvents.name, "page_view"), inTime(analyticsEvents.createdAt))).orderBy(analyticsEvents.sessionId, analyticsEvents.createdAt),
    db.select({ path: analyticsEvents.path, n: count() }).from(analyticsEvents).where(and(eq(analyticsEvents.name, "page_view"), inTime(analyticsEvents.createdAt))).groupBy(analyticsEvents.path).orderBy(sql`count(*) desc`).limit(8),
    db.select({ attribution: analyticsEvents.attribution, n: count() }).from(analyticsEvents).where(and(eq(analyticsEvents.name, "assessment_completed"), inTime(analyticsEvents.createdAt))).groupBy(analyticsEvents.attribution),
  ]);
  const sum = <T>(rows: T[], f: (r: T) => number) => rows.reduce((a, r) => a + f(r), 0);
  const brlPay = pay.filter((p) => p.currency === "BRL");
  const revenueEntries = ledger.filter((l) => l.kind === "revenue" && l.currency === "BRL");
  const digital = sum(brlPay.filter((p) => p.kind === "payment"), (p) => p.cents);
  const reversals = sum(brlPay.filter((p) => p.kind !== "payment"), (p) => p.cents); // negative
  const consulting = sum(revenueEntries, (l) => l.amountCents);
  const costs = sum(ledger.filter((l) => l.kind === "variable_cost" && l.currency === "BRL"), (l) => l.amountCents);
  const net = digital + reversals + consulting;
  const margin = net - costs;
  const hours = sum(time, (t) => t.minutes) / 60;
  const ev = (n: string) => events.find((e) => e.name === n)?.n ?? 0;
  const won = closed.filter((o) => o.stage === "won");
  const wonValue = sum(won, (o) => o.valueCents ?? 0);
  const paidOrders = new Set(brlPay.filter((p) => p.kind === "payment").map((p) => p.number)).size;
  const finished = jobs.filter((j) => j.status === "succeeded" && j.seconds != null);
  const attr = (r: { attribution: Attribution }) => channelOf(r.attribution);
  return {
    north: hours ? Math.round(margin / hours) : null,
    financial: {
      digital, reversals, consulting, net, costs, margin, hours, recurring: sum(revenueEntries.filter((l) => l.recurring), (l) => l.amountCents), ticket: paidOrders ? Math.round(digital / paidOrders) : null,
      foreign: tally(pay.filter((p) => p.currency !== "BRL"), (p) => p.currency, (p) => p.cents), byProduct: tally(sold.filter((x) => x.currency === "BRL"), (x) => x.name, (x) => x.cents), hoursBy: tally(time, (t) => t.activity, (t) => t.minutes / 60),
    },
    commercial: {
      leads: newContacts.length, briefings: newOpps.length, qualified: newOpps.filter((o) => o.priority === "high").length, open: openOpps.length, pipeline: sum(openOpps, (o) => o.valueCents ?? 0), weighted: Math.round(sum(openOpps, (o) => ((o.valueCents ?? 0) * o.probability) / 100)),
      won: won.length, wonValue, wonTicket: won.length ? Math.round(wonValue / won.length) : null, winRate: pct(won.length, closed.length), byStage: tally(openOpps, (o) => o.stage), overdue: openOpps.filter((o) => o.nextActionAt && o.nextActionAt < new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date())).length,
    },
    operational: {
      delivered: ev("product_delivered"), downloads: ev("product_downloaded"), jobsFailed: jobs.filter((j) => j.status === "failed").length, jobsPending: jobs.filter((j) => j.status === "queued" || j.status === "running").length,
      seconds: finished.length ? Math.round(sum(finished, (j) => Number(j.seconds)) / finished.length) : null, mailsFailed: mails.find((m) => m.status === "failed")?.n ?? 0, mailsSent: mails.find((m) => m.status === "sent")?.n ?? 0, tickets: tick[0].n, exceptions: exc, successRate: pct(finished.length, finished.length + jobs.filter((j) => j.status === "failed").length),
    },
    marketing: {
      sessions: visits.length, views: ev("page_view"), channels: tally(visits, attr), leadChannels: tally(newContacts, attr), revenueChannels: tally(brlPay.filter((p) => p.kind === "payment"), attr, (p) => p.cents), pages: views, assessmentChannels: tally(landings, attr, (r) => r.n),
      funnel: [["Visitas", visits.length], ["Diagnósticos iniciados", ev("assessment_started")], ["Diagnósticos concluídos", ev("assessment_completed")], ["Leads", newContacts.length], ["Leads prioritários", newOpps.filter((o) => o.priority === "high").length], ["Checkouts iniciados", ev("checkout_started")], ["Pagamentos confirmados", ev("payment_confirmed")]] as [string, number][],
    },
  };
}
