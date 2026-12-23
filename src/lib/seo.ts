import type { Metadata } from "next";
import type { Locale } from "@/content/types";
import { isIndexable, SITE_URL } from "./env";
import { toPublic } from "./routes";
import type { SettingsShape } from "./settings";

export const HREFLANG: Record<Locale, string> = { pt: "pt-BR", en: "en" };
export const abs = (locale: Locale, internal: string) => SITE_URL() + toPublic(locale, internal).replace(/^\/$/, "/");

/**
 * `paths` holds the internal path per language. A language without a version is omitted,
 * so hreflang never points to a page that does not exist.
 */
export function pageMeta(o: { locale: Locale; title: string; description: string; paths: Partial<Record<Locale, string>>; noindex?: boolean; image?: string; article?: { published: Date; modified: Date; author: string } }): Metadata {
  const url = abs(o.locale, o.paths[o.locale]!);
  const languages: Record<string, string> = {};
  for (const l of ["pt", "en"] as const) if (o.paths[l]) languages[HREFLANG[l]] = abs(l, o.paths[l]!);
  if (Object.keys(languages).length > 1) languages["x-default"] = abs("en", o.paths.en!);
  const image = o.image ?? (o.locale === "pt" ? "/brand/og-pt.png" : "/og/site/default/en");
  const suffix = " | Cavalcanti Consulting";
  return {
    metadataBase: new URL(SITE_URL()),
    title: o.title.length + suffix.length <= 62 ? o.title + suffix : o.title,
    description: o.description,
    alternates: { canonical: url, languages },
    robots: o.noindex || !isIndexable() ? { index: false, follow: !o.noindex } : { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
    openGraph: {
      title: o.title, description: o.description, url, siteName: "Cavalcanti Consulting", locale: o.locale === "pt" ? "pt_BR" : "en_US", images: [{ url: image, width: 1200, height: 630, alt: o.title }],
      ...(o.article ? { type: "article", publishedTime: o.article.published.toISOString(), modifiedTime: o.article.modified.toISOString(), authors: [o.article.author] } : { type: "website" }),
    },
    twitter: { card: "summary_large_image" },
  };
}

const ORG = () => `${SITE_URL()}/#organization`;
const PERSON = () => `${SITE_URL()}/#nicolas-cavalcanti`;
export const orgRef = () => ({ "@id": ORG() });
export const personRef = () => ({ "@id": PERSON() });

export function siteGraph(locale: Locale, c: SettingsShape["company"], bio: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfessionalService", "@id": ORG(), name: "Cavalcanti Consulting", url: `${SITE_URL()}/`, email: c.email,
        logo: `${SITE_URL()}/brand/icon-512.png`, image: `${SITE_URL()}/brand/og-pt.png`, slogan: "Transformation. Intelligence. Value.", founder: personRef(),
        areaServed: ["BR", "Worldwide"], availableLanguage: ["pt-BR", "en"], knowsAbout: ["Project management", "PMO", "Benefits realization", "Value Realization Office", "Digital transformation", "Investment appraisal"],
        ...(c.legalName ? { legalName: c.legalName } : {}), ...(c.taxId ? { taxID: c.taxId } : {}), ...(c.address ? { address: c.address } : {}),
      },
      { "@type": "Person", "@id": PERSON(), name: "Nicolas Cavalcanti", jobTitle: locale === "pt" ? "Fundador" : "Founder", worksFor: orgRef(), description: bio, url: abs(locale, "/about"), ...(c.linkedin ? { sameAs: [c.linkedin] } : {}) },
      { "@type": "WebSite", "@id": `${SITE_URL()}/#website`, name: "Cavalcanti Consulting", url: `${SITE_URL()}/`, publisher: orgRef(), inLanguage: ["pt-BR", "en"] },
    ],
  };
}
export const breadcrumbs = (items: { name: string; url: string }[]) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((i, n) => ({ "@type": "ListItem", position: n + 1, name: i.name, item: i.url })),
});
