import { eq } from "drizzle-orm";
import { notFound, permanentRedirect } from "next/navigation";
import { db, redirects } from "@/db";
import type { Locale } from "@/content/types";
import { toPublic } from "@/lib/routes";

export const generateStaticParams = () => [];
export default async function Page({ params }: { params: Promise<{ locale: Locale; rest: string[] }> }) {
  const { locale, rest } = await params;
  const from = toPublic(locale, `/${rest.join("/")}`);
  const [r] = await db.select().from(redirects).where(eq(redirects.fromPath, from));
  if (r) permanentRedirect(r.toPath);
  notFound();
}
