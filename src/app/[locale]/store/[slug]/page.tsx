import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { existsSync } from "node:fs";
import path from "node:path";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { Track } from "@/components/client";
import { BuyLink } from "@/components/buy-link";
import { Bullets, FaqList, JsonLd, PageHead } from "@/components/ui";
import { getLinker, getProducts, getServices, money, slugOf } from "@/lib/catalog";
import { paymentsEnabled, SITE_URL } from "@/lib/env";
import { movedOrNotFound } from "@/lib/moved";
import { abs, orgRef, pageMeta } from "@/lib/seo";
import { getSetting } from "@/lib/settings";

type P = { params: Promise<{ locale: Locale; slug: string }> };
export const generateStaticParams = () => [];
const find = async (locale: Locale, slug: string) => (await getProducts()).find((p) => slugOf(p, locale) === slug);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = await find(locale, slug);
  if (!p) return {};
  return pageMeta({ locale, title: p.content[locale].metaTitle, description: p.content[locale].metaDescription, paths: { pt: `/store/${p.slugPt}`, en: `/store/${p.slugEn}` }, image: `/og/product/${p.key}/${locale}` });
}

export default async function Page({ params }: P) {
  const { locale, slug } = await params;
  const p = await find(locale, slug);
  if (!p) return movedOrNotFound(locale, `/store/${slug}`);
  const d = t(locale);
  const c = p.content[locale];
  const [link, services, company] = await Promise.all([getLinker(locale), getServices(), getSetting("company")]);
  const service = services.find((s) => s.key === p.relatedServiceKey);
  const on = paymentsEnabled() && p.prices.length > 0;
  const previews = [1, 2, 3].map((n) => `/brand/preview/${p.key}-${p.languages.includes(locale) ? locale : p.languages[0]}-${n}.webp`).filter((f) => existsSync(path.join(process.cwd(), "public", f)));
  return (
    <>
      <Track name="product_viewed" locale={locale} props={{ product: p.key }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: c.name, description: c.metaDescription, sku: p.key, category: c.headline, brand: { "@type": "Brand", name: "Cavalcanti Consulting" }, image: `${SITE_URL()}/og/product/${p.key}/${locale}`,
        offers: p.prices.map((x) => ({ "@type": "Offer", price: (x.amountCents / 100).toFixed(2), priceCurrency: x.currency, availability: on ? "https://schema.org/InStock" : "https://schema.org/PreOrder", url: abs(locale, `/store/${slug}`), seller: orgRef(), hasMerchantReturnPolicy: { "@type": "MerchantReturnPolicy", applicableCountry: "BR", returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: 7, returnFees: "https://schema.org/FreeReturn", merchantReturnLink: abs(locale, "/refund-policy") } })) }} />
      <PageHead locale={locale} crumbs={[{ name: d.store.title, path: "/store" }, { name: c.name, path: `/store/${slug}` }]} title={c.headline} lead={c.summary} />
      <div className="border-t border-line bg-white"><div className="wrap grid gap-12 py-14 lg:grid-cols-[1fr_340px] lg:gap-20">
        <div className="grid max-w-3xl gap-14">
          {previews.length > 0 && <section><h2 className="h-section">{d.store.preview}</h2><p className="mt-2 text-slate">{d.store.previewNote}</p><ul className={`mt-6 grid gap-4 ${p.deliveryType === "personalized_report" ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2"}`}>{previews.map((f, i) => <li key={f} className="border border-line bg-cream"><a href={f} aria-label={`${d.store.preview} ${i + 1}`}><Image src={f} alt={`${c.name}: ${d.store.preview.toLowerCase()} ${i + 1}`} width={600} height={p.deliveryType === "personalized_report" ? 849 : 400} className="h-auto w-full" /></a></li>)}</ul></section>}
          <section><h2 className="h-section">{d.store.benefit}</h2><p className="mt-4 text-lg">{c.problem}</p><p className="mt-3 text-lg font-bold text-navy">{c.benefit}</p></section>
          <section><h2 className="h-section mb-5">{d.store.included}</h2><Bullets items={c.deliverables} /></section>
          <section><h2 className="h-section mb-6">{d.store.usage}</h2><ol className="steps">{c.usage.map((x) => <li key={x}>{x}</li>)}</ol></section>
          <section className="grid gap-10 md:grid-cols-2"><div><h2 className="h-item mb-4">{d.store.audience}</h2><Bullets items={c.audience} /></div><div><h2 className="h-item mb-4">{d.store.requirements}</h2><Bullets items={c.requirements} /></div><div className="md:col-span-2"><h2 className="h-item mb-4">{d.store.limits}</h2><Bullets items={c.limitations} /></div></section>
          <section><h2 className="h-section mb-5">{d.solutions.faq}</h2><FaqList items={c.faq} /></section>
        </div>
        <aside className="self-start lg:sticky lg:top-8"><div className="border-t-[3px] border-red bg-cream p-6">
          <p className="text-xl font-black text-navy">{c.name}</p>
          <p className="mt-2 text-3xl font-black text-navy">{p.prices.map((x) => money(x.amountCents, x.currency, locale)).join(" / ")}</p>
          {on ? <BuyLink href={link(`/checkout?p=${p.key}`)} label={d.cta.buy} /> : <div className="mt-5 border-t border-line pt-4"><p className="font-bold text-navy">{d.store.soon}</p><p className="mt-1 text-[0.9375rem]">{d.store.soonText.replace("{email}", company.email)}</p></div>}
          <dl className="mt-6 grid gap-3 text-[0.9375rem]">{[[d.store.delivery, c.deliveryTime], [d.store.formats, c.formats], [d.store.license, c.license], [d.store.version, p.version]].map(([k, v]) => <div key={k} className="border-t border-line pt-3"><dt className="font-bold text-navy">{k}</dt><dd>{v}</dd></div>)}</dl>
          <p className="mt-5 text-[0.9375rem]"><Link className="link" href={link("/refund-policy")}>{d.store.policy}</Link></p>
        </div></aside>
      </div></div>
      {service && <section className="wrap py-14"><h2 className="h-item">{service.content[locale].headline}</h2><p className="mt-2 max-w-[60ch]">{service.content[locale].summary}</p><p className="mt-4"><Link className="link" href={link(`/solutions/@${service.key}`)}>{service.content[locale].name}</Link></p></section>}
    </>
  );
}
