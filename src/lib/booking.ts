import { and, eq, gte, inArray, lt } from "drizzle-orm";
import { db, bookings, contacts, interactions, opportunities, type Attribution } from "@/db";
import type { Locale } from "@/content/types";
import { adminEmail, SITE_URL } from "./env";
import { randomToken, sha256 } from "./crypto";
import { sendMail } from "./email";
import { track } from "./ops";
import { toPublic } from "./routes";
import { getSetting, type SettingsShape } from "./settings";

type Cfg = SettingsShape["booking"];
const DAY = 86_400_000;

/** Wall-clock time in a zone → UTC instant, correct across daylight-saving changes. */
export function zonedToUtc(day: string, time: string, timeZone: string) {
  const guess = Date.parse(`${day}T${time}:00Z`);
  const offset = (t: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(t).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
  };
  const first = guess - offset(guess);
  return new Date(guess - offset(first));
}
export const dayIn = (t: number | Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);

/** Pure so the rules (notice, buffer, daily cap, blocked days) can be tested without a database. */
export function computeSlots(cfg: Cfg, busy: { startsAt: Date; endsAt: Date }[], now = new Date()): Date[] {
  const slots: Date[] = [];
  const earliest = now.getTime() + cfg.minNoticeHours * 3_600_000;
  const step = (cfg.durationMin + cfg.bufferMin) * 60_000;
  const perDay = new Map<string, number>();
  for (const b of busy) { const d = dayIn(b.startsAt, cfg.timezone); perDay.set(d, (perDay.get(d) ?? 0) + 1); }
  for (let i = 0; i <= cfg.horizonDays; i++) {
    const day = dayIn(now.getTime() + i * DAY, cfg.timezone);
    if (cfg.blockedDates.includes(day) || (perDay.get(day) ?? 0) >= cfg.maxPerDay) continue;
    const weekday = String(new Date(`${day}T12:00:00Z`).getUTCDay());
    for (const [from, to] of cfg.weekly[weekday] ?? []) {
      const end = zonedToUtc(day, to, cfg.timezone).getTime();
      for (let t = zonedToUtc(day, from, cfg.timezone).getTime(); t + cfg.durationMin * 60_000 <= end; t += step) {
        if (t < earliest) continue;
        const pad = cfg.bufferMin * 60_000;
        if (busy.some((b) => t < b.endsAt.getTime() + pad && t + cfg.durationMin * 60_000 + pad > b.startsAt.getTime())) continue;
        slots.push(new Date(t));
      }
    }
  }
  return slots;
}

export async function availableSlots(excludeId?: string) {
  const cfg = await getSetting("booking");
  if (!cfg.enabled) return [];
  const busy = await db.select().from(bookings).where(and(eq(bookings.status, "confirmed"), gte(bookings.startsAt, new Date(Date.now() - DAY))));
  return computeSlots(cfg, busy.filter((b) => b.id !== excludeId));
}

export async function opportunityForBooking(token: string | undefined) {
  if (!token) return null;
  const [row] = await db.select({ opp: opportunities, contact: contacts }).from(opportunities).innerJoin(contacts, eq(contacts.id, opportunities.contactId))
    .where(eq(opportunities.bookingTokenHash, sha256(token)));
  if (!row) return null;
  const cfg = await getSetting("booking");
  return cfg.enabled && (!cfg.qualifiedOnly || row.opp.priority === "high" || row.opp.stage !== "new") ? row : null;
}
export const bookingByToken = async (token: string) => {
  const [row] = await db.select({ booking: bookings, contact: contacts }).from(bookings).innerJoin(contacts, eq(contacts.id, bookings.contactId)).where(eq(bookings.tokenHash, sha256(token)));
  return row ?? null;
};

const icsDate = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
const icsText = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
export function buildIcs(b: { id: string; startsAt: Date; endsAt: Date; sequence: number }, who: { name: string; email: string }, url: string, canceled = false) {
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Cavalcanti Consulting//Booking//PT", `METHOD:${canceled ? "CANCEL" : "REQUEST"}`, "BEGIN:VEVENT",
    `UID:${b.id}@cavalcanticonsulting.com`, `SEQUENCE:${b.sequence}`, `DTSTAMP:${icsDate(new Date())}`, `DTSTART:${icsDate(b.startsAt)}`, `DTEND:${icsDate(b.endsAt)}`,
    `SUMMARY:${icsText(`Cavalcanti Consulting | ${who.name}`)}`, ...(url ? [`LOCATION:${icsText(url)}`] : []), `ORGANIZER;CN=Cavalcanti Consulting:mailto:${adminEmail()}`,
    `ATTENDEE;CN=${icsText(who.name).replace(/"/g, "")};RSVP=TRUE:mailto:${who.email}`, `STATUS:${canceled ? "CANCELLED" : "CONFIRMED"}`, "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}

export const formatWhen = (d: Date, tz: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en-GB", { timeZone: tz, dateStyle: "full", timeStyle: "short" }).format(d) + ` (${tz.replace(/_/g, " ")})`;

async function notify(kind: "confirmed" | "canceled" | "reminder", b: typeof bookings.$inferSelect, c: typeof contacts.$inferSelect, token?: string) {
  const cfg = await getSetting("booking");
  const locale = b.locale as Locale;
  const pt = locale === "pt";
  const ics = { filename: "convite.ics", content: Buffer.from(buildIcs(b, { name: c.name ?? c.email, email: c.email }, cfg.meetingUrl, kind === "canceled")).toString("base64") };
  const when = formatWhen(b.startsAt, b.visitorTimezone, locale);
  const text = {
    confirmed: pt ? ["Reunião confirmada", `Sua conversa com Nicolas Cavalcanti está marcada para ${when}.`] : ["Meeting confirmed", `Your conversation with Nicolas Cavalcanti is set for ${when}.`],
    canceled: pt ? ["Reunião cancelada", `A conversa de ${when} foi cancelada.`] : ["Meeting canceled", `The conversation on ${when} was canceled.`],
    reminder: pt ? ["Lembrete da sua reunião", `Sua conversa com Nicolas Cavalcanti será em ${when}.`] : ["Meeting reminder", `Your conversation with Nicolas Cavalcanti is on ${when}.`],
  }[kind];
  const link = kind === "canceled" ? "" : cfg.meetingUrl ? (pt ? `Link da reunião: ${cfg.meetingUrl}` : `Meeting link: ${cfg.meetingUrl}`) : pt ? "O link da reunião será enviado por e-mail antes do horário." : "The meeting link will be sent by e-mail beforehand.";
  await sendMail({
    key: `booking:${b.id}:${kind}:${b.sequence}`, to: c.email, template: `booking_${kind}`, locale, subject: text[0], title: text[0],
    paragraphs: [text[1], ...(link ? [link] : [])], attachments: kind === "reminder" ? undefined : [ics],
    button: token && kind === "confirmed" ? { label: pt ? "Remarcar ou cancelar" : "Reschedule or cancel", url: SITE_URL() + toPublic(locale, `/booking?b=${token}`) } : undefined,
  });
  if (kind !== "reminder") await sendMail({
    key: `booking-admin:${b.id}:${kind}:${b.sequence}`, to: adminEmail(), template: `booking_${kind}_admin`, locale: "pt",
    subject: `${kind === "canceled" ? "Cancelada" : "Confirmada"}: reunião com ${c.name ?? c.email}`, title: kind === "canceled" ? "Reunião cancelada" : "Reunião confirmada",
    paragraphs: [formatWhen(b.startsAt, cfg.timezone, "pt")], attachments: [ics],
    button: b.opportunityId ? { label: "Ver briefing", url: `${SITE_URL()}/admin/opportunities/${b.opportunityId}` } : undefined,
  });
}

const isUniqueViolation = (e: unknown): boolean => {
  const x = e as { code?: string; cause?: unknown } | undefined;
  return x?.code === "23505" || (x?.cause ? isUniqueViolation(x.cause) : false);
};

export async function book(token: string, startsAt: Date, visitorTimezone: string, locale: Locale) {
  const row = await opportunityForBooking(token);
  if (!row) return { error: "forbidden" as const };
  const cfg = await getSetting("booking");
  if (!(await availableSlots()).some((s) => s.getTime() === startsAt.getTime())) return { error: "taken" as const };
  const manage = randomToken();
  try {
    const b = await db.transaction(async (tx) => {
      const [b] = await tx.insert(bookings).values({
        contactId: row.contact.id, opportunityId: row.opp.id, startsAt, endsAt: new Date(startsAt.getTime() + cfg.durationMin * 60_000), visitorTimezone, locale, tokenHash: sha256(manage),
      }).returning();
      // The invitation is single use; rescheduling goes through the booking's own link.
      await tx.update(opportunities).set({ bookingTokenHash: null, nextAction: "Reunião de discovery", nextActionAt: dayIn(startsAt, cfg.timezone), ...(["new", "qualified"].includes(row.opp.stage) ? { stage: "discovery" as const, probability: 35 } : {}) }).where(eq(opportunities.id, row.opp.id));
      await tx.insert(interactions).values({ contactId: row.contact.id, opportunityId: row.opp.id, kind: "booking_created", data: { startsAt: startsAt.toISOString() } });
      return b;
    });
    await track("booking_created", { locale, attribution: row.opp.attribution as Attribution });
    await notify("confirmed", b, row.contact, manage);
    return { ok: true as const, manage, startsAt };
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "taken" as const };
    throw e;
  }
}

export async function reschedule(token: string, startsAt: Date, visitorTimezone: string) {
  const row = await bookingByToken(token);
  if (!row || row.booking.status !== "confirmed" || row.booking.startsAt < new Date()) return { error: "forbidden" as const };
  if (!(await availableSlots(row.booking.id)).some((s) => s.getTime() === startsAt.getTime())) return { error: "taken" as const };
  const cfg = await getSetting("booking");
  try {
    const [b] = await db.update(bookings).set({ startsAt, endsAt: new Date(startsAt.getTime() + cfg.durationMin * 60_000), visitorTimezone, sequence: row.booking.sequence + 1, reminderSentAt: null }).where(eq(bookings.id, row.booking.id)).returning();
    await notify("confirmed", b, row.contact, token);
    return { ok: true as const, manage: token, startsAt };
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "taken" as const };
    throw e;
  }
}

export async function cancelBooking(where: { token?: string; id?: string }) {
  const cond = where.token ? eq(bookings.tokenHash, sha256(where.token)) : eq(bookings.id, where.id!);
  const [b] = await db.update(bookings).set({ status: "canceled" }).where(and(cond, eq(bookings.status, "confirmed"))).returning();
  if (!b) return false;
  const [c] = await db.select().from(contacts).where(eq(contacts.id, b.contactId));
  const bumped = { ...b, sequence: b.sequence + 1 };
  await db.update(bookings).set({ sequence: bumped.sequence }).where(eq(bookings.id, b.id));
  await notify("canceled", bumped, c);
  return true;
}

export async function sendReminders() {
  const now = new Date();
  const due = await db.select().from(bookings).where(and(eq(bookings.status, "confirmed"), gte(bookings.startsAt, now), lt(bookings.startsAt, new Date(now.getTime() + 26 * 3_600_000))));
  const todo = due.filter((b) => !b.reminderSentAt && b.startsAt.getTime() - b.createdAt.getTime() > 26 * 3_600_000);
  if (!todo.length) return 0;
  const people = await db.select().from(contacts).where(inArray(contacts.id, todo.map((b) => b.contactId)));
  for (const b of todo) {
    await notify("reminder", b, people.find((p) => p.id === b.contactId)!);
    await db.update(bookings).set({ reminderSentAt: now }).where(eq(bookings.id, b.id));
  }
  return todo.length;
}
