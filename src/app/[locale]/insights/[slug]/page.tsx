import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { Crumbs, JsonLd } from "@/components/ui";
import { formatDate, getArticles, getLinker, getProducts, getServices, getTranslations } from "@/lib/catalog";
import { SITE_URL } from "@/lib/env";
import { renderMarkdown } from "@/lib/markdown";
import { movedOrNotFound } from "@/lib/moved";
import { abs, HREFLANG, orgRef, pageMeta, personRef } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale; slug: string }> };
export const generateStaticParams = () => [];
const find = async (l: Locale, slug: string) => (await getArticles(l)).find((a) => a.slug === slug);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  const a = await find(locale, slug);
  if (!a) return {};
  const paths = Object.fromEntries((await getTranslations(a.translationKey)).map((x) => [x.locale, `/insights/${x.slug}`])) as Partial<Record<Locale, string>>;
  return pageMeta({ locale, title: a.metaTitle ?? a.title, description: a.description, paths, image: a.imageUrl ?? `/og/article/${a.translationKey}/${locale}`, article: { published: a.publishedAt!, modified: a.updatedAt, author: a.author } });
}

export default async function Page({ params }: P) {
  const { locale, slug } = await params;
  const a = await find(locale, slug);
  if (!a) return movedOrNotFound(locale, `/insights/${slug}`);
  const d = t(locale);
  const [link, articles, services, products] = await Promise.all([getLinker(locale), getArticles(locale), getServices(), getProducts()]);
  const { html, headings, minutes } = renderMarkdown(a.body, link);
  const service = services.find((s) => s.key === a.serviceKey);
  const product = products.find((p) => p.key === a.productKey);
  const related = articles.filter((x) => x.id !== a.id).sort((x, y) => Number(y.serviceKey === a.serviceKey) - Number(x.serviceKey === a.serviceKey)).slice(0, 3);
  return (
    <article>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.description, inLanguage: HREFLANG[locale], datePublished: a.publishedAt, dateModified: a.updatedAt, author: a.author === "Nicolas Cavalcanti" ? { ...personRef(), "@type": "Person", name: a.author, url: abs(locale, "/about") } : { "@type": "Person", name: a.author }, publisher: orgRef(), mainEntityOfPage: abs(locale, `/insights/${slug}`), image: `${SITE_URL()}${a.imageUrl ?? `/og/article/${a.translationKey}/${locale}`}` }} />
      <header className="wrap pt-8 pb-12">
        <Crumbs locale={locale} items={[{ name: d.insights.title, path: "/insights" }, { name: a.title, path: `/insights/${slug}` }]} />
        <h1 className="h-page mt-6 max-w-[26ch]">{a.title}</h1>
        <p className="lead mt-5">{a.description}</p>
        <p className="mt-6 text-[0.9375rem] text-slate">{d.insights.by} <Link rel="author" className="font-bold text-navy underline underline-offset-4" href={link("/about")}>{a.author}</Link>. {d.insights.updated} <time dateTime={a.updatedAt.toISOString()}>{formatDate(a.updatedAt, locale)}</time>. {minutes} {d.insights.minutes}.</p>
      </header>
      <div className="border-t border-line bg-white"><div className="wrap grid gap-12 py-14 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-20">
        <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
        <aside className="grid content-start gap-8 self-start lg:sticky lg:top-8">
          {headings.length > 2 && <nav aria-label={locale === "pt" ? "Neste artigo" : "In this article"} className="hidden lg:block"><ul className="grid gap-2.5 border-l-2 border-line pl-5 text-[0.9375rem]">{headings.map((h) => <li key={h.id}><a className="text-slate hover:text-navy hover:underline" href={`#${h.id}`}>{h.text}</a></li>)}</ul></nav>}
          <div className="border-t-[3px] border-red bg-cream p-6"><p className="text-xl leading-tight font-black text-navy">{d.insights.tool}</p><p className="mt-2">{d.insights.toolText}</p><Link className="btn mt-5 w-full" href={link("/lab/@project-health-check")}>{d.cta.assess}</Link></div>
          {(service || product) && <ul className="grid gap-4">{service && <li><Link className="link" href={link(`/solutions/@${service.key}`)}>{service.content[locale].headline}</Link></li>}{product && <li><Link className="link" href={link(`/store/@${product.key}`)}>{product.content[locale].name}</Link></li>}</ul>}
        </aside>
      </div></div>
      {related.length > 0 && <section className="wrap py-14"><h2 className="h-item">{d.insights.related}</h2><ul className="mt-5 grid gap-6 md:grid-cols-3">{related.map((r) => <li key={r.id} className="border-t border-line pt-4"><Link className="font-bold text-navy underline-offset-4 hover:underline" href={link(`/insights/${r.slug}`)}>{r.title}</Link></li>)}</ul></section>}
    </article>
  );
}
