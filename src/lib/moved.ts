import { eq } from "drizzle-orm";
import { notFound, permanentRedirect } from "next/navigation";
import { db, redirects } from "@/db";
import type { Locale } from "@/content/types";
import { toPublic } from "./routes";

/** Last step before a 404: an address that was renamed in the admin panel leads to its current one. */
export async function movedOrNotFound(locale: Locale, internalPath: string): Promise<never> {
  const [r] = await db.select().from(redirects).where(eq(redirects.fromPath, toPublic(locale, internalPath)));
  if (r) permanentRedirect(r.toPath);
  notFound();
}
