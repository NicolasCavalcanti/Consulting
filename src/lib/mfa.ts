import { and, eq, isNull } from "drizzle-orm";
import { db, users } from "@/db";
import { encrypt, newTotpSecret } from "./crypto";

export async function ensureTotpSecret(userId: string) {
  await db.update(users).set({ totpSecret: encrypt(newTotpSecret()) }).where(and(eq(users.id, userId), isNull(users.totpSecret)));
  const [u] = await db.select({ s: users.totpSecret }).from(users).where(eq(users.id, userId));
  return u.s!;
}
