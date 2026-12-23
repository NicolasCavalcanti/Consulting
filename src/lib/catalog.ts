import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { cache } from "react";
import { db, articles, assessmentVersions, assessments, files, productAssets, productPrices, products, services } from "@/db";
import type { Locale } from "@/content/types";
import { toPublic } from "./routes";

export type Service = typeof services.$inferSelect;
export type Article = typeof articles.$inferSelect;
export const slugOf = (x: { slugPt: string; slugEn: string }, l: Locale) => (l === "pt" ? x.slugPt : x.slugEn);

export const getServices = cache(() => db.select().from(services).where(eq(services.status, "published")).orderBy(asc(services.sort)));
export const getProducts = cache(async () => {
  const rows = await db.select().from(products).where(eq(products.status, "published")).orderBy(asc(products.sort));
  const prices = rows.length ? await db.select().from(productPrices).where(and(inArray(productPrices.productId, rows.map((r) => r.id)), eq(productPrices.active, true))) : [];
  return rows.map((r) => ({ ...r, prices: prices.filter((p) => p.productId === r.id) }));
});
export type Product = Awaited<ReturnType<typeof getProducts>>[number];
export const getPublicAssessments = cache(() => db.select().from(assessments).where(and(eq(assessments.status, "published"), eq(assessments.kind, "public"))));

export const getAssessment = cache(async (key: string) => {
  const [row] = await db.select({ a: assessments, v: assessmentVersions }).from(assessments).innerJoin(assessmentVersions, eq(assessmentVersions.assessmentId, assessments.id))
    .where(eq(assessments.key, key)).orderBy(desc(assessmentVersions.publishedAt)).limit(1);
  return row ?? null;
});
export const getArticles = cache((locale: Locale) =>
  db.select().from(articles).where(and(eq(articles.locale, locale), eq(articles.status, "published"))).orderBy(desc(articles.publishedAt), asc(articles.slug)));
export const getTranslations = cache((key: string) => db.select({ locale: articles.locale, slug: articles.slug }).from(articles).where(and(eq(articles.translationKey, key), eq(articles.status, "published"))));

export const assetsPreview = (productId: string) =>
  db.select({ label: productAssets.label, name: files.name, size: files.size }).from(productAssets).innerJoin(files, eq(files.id, productAssets.fileId)).where(and(eq(productAssets.productId, productId), eq(productAssets.active, true)));

/**
 * Resolves key-based links ("/solutions/@value-blueprint", "@article:what-is-vro") to the current localized URL,
 * so a slug can change without leaving broken links behind. Unpublished targets fall back to their hub page.
 */
export const getLinker = cache(async (locale: Locale) => {
  const [s, p, a, r] = await Promise.all([getServices(), getProducts(), getPublicAssessments(), getArticles(locale)]);
  const find = (kind: string, key: string): string | undefined => {
    if (kind === "service") { const x = s.find((i) => i.key === key); return x ? `/solutions/${slugOf(x, locale)}` : "/solutions"; }
    if (kind === "product") { const x = p.find((i) => i.key === key); return x ? `/store/${slugOf(x, locale)}` : "/store"; }
    if (kind === "assessment") { const x = a.find((i) => i.key === key); return x ? `/lab/${slugOf(x, locale)}` : "/lab"; }
    if (kind === "article") { const x = r.find((i) => i.translationKey === key); return x ? `/insights/${x.slug}` : "/insights"; }
  };
  const KIND: Record<string, string> = { "/solutions/@": "service", "/store/@": "product", "/lab/@": "assessment" };
  return (target: string) => {
    for (const [prefix, kind] of Object.entries(KIND)) if (target.startsWith(prefix)) return toPublic(locale, find(kind, target.slice(prefix.length))!);
    const m = target.match(/^@(\w+):(.+)$/);
    return m ? toPublic(locale, find(m[1], m[2]) ?? "/") : toPublic(locale, target);
  };
});

export const money = (cents: number, currency: string, locale: Locale) =>
  new Intl.NumberFormat(locale === "pt" ? "pt-BR" : "en-US", { style: "currency", currency, currencyDisplay: locale === "en" && currency === "BRL" ? "code" : "symbol", minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
export const formatDate = (d: Date, locale: Locale) => new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en-GB", { dateStyle: "long", timeZone: "America/Sao_Paulo" }).format(d);
