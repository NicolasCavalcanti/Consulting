import type { MetadataRoute } from "next";
import type { Locale } from "@/content/types";
import { LEGAL_UPDATED } from "@/content/legal";
import { getArticles, getProducts, getPublicAssessments, getServices } from "@/lib/catalog";
import { abs, HREFLANG } from "@/lib/seo";
import { getSetting } from "@/lib/settings";

export const revalidate = 86400;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [services, products, labs, pt, en, founder] = await Promise.all([getServices(), getProducts(), getPublicAssessments(), getArticles("pt"), getArticles("en"), getSetting("founder")]);
  const out: MetadataRoute.Sitemap = [];
  const add = (paths: Partial<Record<Locale, string>>, lastModified?: Date) => {
    const languages = Object.fromEntries(Object.entries(paths).map(([l, p]) => [HREFLANG[l as Locale], abs(l as Locale, p)]));
    if (paths.pt && paths.en) languages["x-default"] = abs("en", paths.en);
    for (const [l, p] of Object.entries(paths)) out.push({ url: abs(l as Locale, p), ...(lastModified ? { lastModified } : {}), ...(Object.keys(languages).length > 1 ? { alternates: { languages } } : {}) });
  };
  const same = (p: string, d?: Date) => add({ pt: p, en: p }, d);
  for (const p of ["/", "/solutions", "/lab", "/store", "/about", "/contact", "/professional-inquiries", "/support"]) same(p);
  if (founder.experience.length) same("/experience");
  for (const p of ["/privacy", "/terms", "/refund-policy"]) same(p, new Date(LEGAL_UPDATED));
  for (const s of services) add({ pt: `/solutions/${s.slugPt}`, en: `/solutions/${s.slugEn}` }, s.updatedAt);
  for (const p of products) add({ pt: `/store/${p.slugPt}`, en: `/store/${p.slugEn}` }, p.updatedAt);
  for (const a of labs) add({ pt: `/lab/${a.slugPt}`, en: `/lab/${a.slugEn}` });
  if (pt.length || en.length) add({ ...(pt.length ? { pt: "/insights" } : {}), ...(en.length ? { en: "/insights" } : {}) });
  for (const key of new Set([...pt, ...en].map((a) => a.translationKey))) {
    const p = pt.find((a) => a.translationKey === key), e = en.find((a) => a.translationKey === key);
    add({ ...(p ? { pt: `/insights/${p.slug}` } : {}), ...(e ? { en: `/insights/${e.slug}` } : {}) }, (p ?? e)!.updatedAt);
  }
  return out;
}
