import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";
import { db, loginTokens, sessions, users } from "@/db";
import type { Locale } from "@/content/types";
import { adminEmail, SITE_URL } from "./env";
import { randomToken, sha256 } from "./crypto";
import { sendMail } from "./email";
import { audit } from "./ops";

const COOKIE = "cc_session";
const CLIENT_DAYS = 30;
const ADMIN_HOURS = 12;

export async function createLoginLink(email: string, locale: Locale, redirectTo?: string, ttlMinutes = 20) {
  const token = randomToken();
  await db.insert(loginTokens).values({
    email: email.toLowerCase(), tokenHash: sha256(token), locale, redirectTo, expiresAt: new Date(Date.now() + ttlMinutes * 60_000),
  });
  // The page shows a button that POSTs, so e-mail scanners that open links do not burn the token.
  return `${SITE_URL()}/api/auth/verify?token=${token}`;
}

export async function sendLoginLink(email: string, locale: Locale, redirectTo?: string) {
  const url = await createLoginLink(email, locale, redirectTo);
  const pt = locale === "pt";
  return sendMail({
    key: `login:${sha256(url)}`, to: email, template: "login", locale,
    subject: pt ? "Seu link de acesso" : "Your sign-in link",
    title: pt ? "Acesse sua conta" : "Sign in to your account",
    paragraphs: [pt ? "Use o botão abaixo para entrar. O link vale por 20 minutos e funciona uma única vez." : "Use the button below to sign in. The link is valid for 20 minutes and works once."],
    button: { label: pt ? "Entrar" : "Sign in", url },
    note: pt ? "Se você não pediu este acesso, ignore esta mensagem." : "If you did not request this, ignore this message.",
  });
}

/** Single use, enforced by the UPDATE itself. */
export async function consumeLoginToken(token: string) {
  const [row] = await db.update(loginTokens).set({ usedAt: new Date() })
    .where(and(eq(loginTokens.tokenHash, sha256(token)), isNull(loginTokens.usedAt), gt(loginTokens.expiresAt, new Date()))).returning();
  if (!row) return null;
  const role = row.email === adminEmail() ? "admin" : "client";
  const [user] = await db.insert(users).values({ email: row.email, locale: row.locale, role })
    .onConflictDoUpdate({ target: users.email, set: { role: role === "admin" ? "admin" : sql`${users.role}` } }).returning();
  return { user, redirectTo: row.redirectTo, locale: row.locale as Locale };
}

export async function startSession(user: typeof users.$inferSelect) {
  const token = randomToken();
  const ms = user.role === "admin" ? ADMIN_HOURS * 3_600_000 : CLIENT_DAYS * 86_400_000;
  const expiresAt = new Date(Date.now() + ms);
  const [s] = await db.insert(sessions).values({ tokenHash: sha256(token), userId: user.id, expiresAt }).returning({ id: sessions.id });
  // With the second factor on, the access counts only after the code: see confirmMfa.
  if (user.role === "admin" && !user.totpEnabledAt) await audit(user.id, "admin_login", "session", s.id);
  await setCookie(token, expiresAt);
}
const setCookie = async (token: string, expires: Date) =>
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: SITE_URL().startsWith("https"), path: "/", expires });

export const getSession = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db.select({ session: sessions, user: users }).from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())));
  return row ?? null;
});

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  jar.delete(COOKIE);
}

/** Admin of this session. Once the second factor is on, the session must also have confirmed its code. Every admin query and action goes through here (CA-014). */
export async function getAdmin() {
  const s = await getSession();
  return s?.user.role === "admin" && (!s.user.totpEnabledAt || s.session.mfaVerifiedAt) ? s.user : null;
}
export class Forbidden extends Error { constructor() { super("forbidden"); } }
export async function requireAdmin() {
  const u = await getAdmin();
  if (!u) throw new Forbidden();
  return u;
}
export const purgeAuth = async () => {
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.delete(loginTokens).where(lt(loginTokens.expiresAt, new Date(Date.now() - 86_400_000)));
};
