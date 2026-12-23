import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { Bullets, PageHead } from "@/components/ui";
import { getLinker, getProducts, money } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const d = t(locale).store;
  return pageMeta({ locale, title: d.metaTitle, description: d.metaDescription, paths: { pt: "/store", en: "/store" } });
}
export default async function Page({ params }: P) {
  const { locale } = await params;
  const d = t(locale);
  const [products, link] = await Promise.all([getProducts(), getLinker(locale)]);
  return (
    <>
      <PageHead locale={locale} crumbs={[{ name: d.store.title, path: "/store" }]} title={d.store.title} lead={d.store.lead} />
      <div className="border-t border-line bg-white"><div className="wrap grid gap-16 py-14">
        {!products.length && <p>{d.store.empty}</p>}
        {products.map((p) => {
          const c = p.content[locale];
          return (
            <article key={p.key} className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:gap-20">
              <div><h2 className="h-section">{c.name}</h2><p className="mt-1 text-slate">{c.headline}</p><p className="mt-4 max-w-[58ch] text-lg">{c.summary}</p><p className="mt-6 text-2xl font-black text-navy">{p.prices.map((x) => money(x.amountCents, x.currency, locale)).join(" / ")}</p><Link className="btn mt-5" href={link(`/store/@${p.key}`)}>{d.cta.details}<span className="sr-only">: {c.name}</span></Link></div>
              <div><h3 className="h-item mb-4">{d.store.included}</h3><Bullets items={c.deliverables} /></div>
            </article>
          );
        })}
      </div></div>
    </>
  );
}
