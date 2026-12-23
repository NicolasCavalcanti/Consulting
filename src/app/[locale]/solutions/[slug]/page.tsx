import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { Track } from "@/components/client";
import { Bullets, FaqList, JsonLd, PageHead, Price } from "@/components/ui";
import { getArticles, getLinker, getServices, slugOf } from "@/lib/catalog";
import { movedOrNotFound } from "@/lib/moved";
import { abs, orgRef, pageMeta } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale; slug: string }> };
export const generateStaticParams = () => [];
const find = async (locale: Locale, slug: string) => (await getServices()).find((s) => slugOf(s, locale) === slug);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  const s = await find(locale, slug);
  if (!s) return {};
  return pageMeta({ locale, title: s.content[locale].metaTitle, description: s.content[locale].metaDescription, paths: { pt: `/solutions/${s.slugPt}`, en: `/solutions/${s.slugEn}` }, image: `/og/service/${s.key}/${locale}` });
}

export default async function Page({ params }: P) {
  const { locale, slug } = await params;
  const s = await find(locale, slug);
  if (!s) return movedOrNotFound(locale, `/solutions/${slug}`);
  const d = t(locale);
  const c = s.content[locale];
  const [link, articles, services] = await Promise.all([getLinker(locale), getArticles(locale), getServices()]);
  const related = articles.filter((a) => a.serviceKey === s.key).slice(0, 3);
  const others = services.filter((x) => x.key !== s.key).slice(0, 3);
  const start = link(`/contact?s=${s.key}`);
  return (
    <>
      <Track name="solution_viewed" locale={locale} props={{ service: s.key }} />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Service", name: c.name, serviceType: c.headline, description: c.metaDescription, url: abs(locale, `/solutions/${slug}`), provider: orgRef(), areaServed: ["BR", "Worldwide"],
        ...(s.showPrice && s.priceCents ? { offers: { "@type": "Offer", priceSpecification: { "@type": "PriceSpecification", minPrice: s.priceCents / 100, priceCurrency: s.currency } } } : {}),
      }} />
      <PageHead locale={locale} crumbs={[{ name: d.nav.solutions, path: "/solutions" }, { name: c.name, path: `/solutions/${slug}` }]} title={c.headline} lead={c.summary} />
      <div className="border-t border-line bg-white">
        <div className="wrap grid gap-12 py-14 lg:grid-cols-[1fr_340px] lg:gap-20">
          <div className="grid max-w-3xl gap-14">
            <section><h2 className="h-section">{d.solutions.problem}</h2><p className="mt-4 text-lg">{c.problem}</p></section>
            <section><h2 className="h-section">{d.solutions.value}</h2><p className="mt-4 text-lg">{c.value}</p></section>
            <section className="grid gap-10 md:grid-cols-2">
              <div><h2 className="h-item mb-4">{d.solutions.scope}</h2><Bullets items={c.scope} /></div>
              <div><h2 className="h-item mb-4">{d.solutions.deliverables}</h2><Bullets items={c.deliverables} /></div>
            </section>
            <section><h2 className="h-section mb-6">{d.solutions.methodology}</h2><ol className="steps">{c.methodology.map((m) => <li key={m}>{m}</li>)}</ol></section>
            <section className="grid gap-10 md:grid-cols-2">
              <div><h2 className="h-item mb-4">{d.solutions.audience}</h2><Bullets items={c.audience} /></div>
              <div><h2 className="h-item mb-4">{d.solutions.inputs}</h2><Bullets items={c.inputs} /></div>
              <div><h2 className="h-item mb-4">{d.solutions.limitations}</h2><Bullets items={c.limitations} /></div>
            </section>
            <section><h2 className="h-section mb-5">{d.solutions.faq}</h2><FaqList items={c.faq} /></section>
          </div>
          <aside className="self-start lg:sticky lg:top-8">
            <div className="border-t-[3px] border-red bg-cream p-6">
              <p className="text-xl font-black text-navy">{c.name}</p>
              <dl className="mt-4 grid gap-4"><div><dt className="text-[0.9375rem] text-slate">{d.solutions.investment}</dt><dd className="text-lg"><Price s={s} locale={locale} /></dd></div><div><dt className="text-[0.9375rem] text-slate">{d.solutions.duration}</dt><dd>{c.duration}</dd></div></dl>
              <Link className="btn mt-6 w-full" href={start}>{d.solutions.start}</Link>
              <p className="mt-4 text-[0.9375rem] text-slate">{d.solutions.startNote}</p>
              <p className="mt-4 border-t border-line pt-4 text-[0.9375rem]"><Link className="link" href={link("/lab/@project-health-check")}>{d.solutions.toolCta}</Link></p>
            </div>
          </aside>
        </div>
      </div>
      <div className="wrap grid gap-12 py-14 md:grid-cols-2">
        {related.length > 0 && <section><h2 className="h-item">{d.solutions.related}</h2><ul className="mt-4 grid gap-3">{related.map((a) => <li key={a.id}><Link className="link" href={link(`/insights/${a.slug}`)}>{a.title}</Link></li>)}</ul></section>}
        <section><h2 className="h-item">{d.solutions.other}</h2><ul className="mt-4 grid gap-3">{others.map((o) => <li key={o.key}><Link className="link" href={link(`/solutions/@${o.key}`)}>{o.content[locale].headline}</Link></li>)}</ul></section>
      </div>
    </>
  );
}
