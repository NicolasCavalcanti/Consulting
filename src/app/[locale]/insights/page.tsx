import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { PageHead } from "@/components/ui";
import { formatDate, getArticles, getLinker } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const d = t(locale).insights;
  return pageMeta({ locale, title: d.metaTitle, description: d.metaDescription, paths: { pt: "/insights", en: "/insights" }, noindex: !(await getArticles(locale)).length });
}
export default async function Page({ params }: P) {
  const { locale } = await params;
  const d = t(locale);
  const [articles, link] = await Promise.all([getArticles(locale), getLinker(locale)]);
  return (
    <>
      <PageHead locale={locale} crumbs={[{ name: d.insights.title, path: "/insights" }]} title={d.insights.title} lead={d.insights.lead} />
      <div className="border-t border-line bg-white"><div className="wrap py-6 pb-16">
        {articles.length ? <ul>{articles.map((a) => (
          <li key={a.id} className="grid gap-x-10 gap-y-2 border-b border-line py-8 md:grid-cols-[1.2fr_1fr]"><h2 className="text-[1.5rem] leading-tight font-black"><Link className="decoration-red decoration-2 underline-offset-[5px] hover:underline" href={link(`/insights/${a.slug}`)}>{a.title}</Link></h2><div><p>{a.description}</p>{a.publishedAt && <p className="mt-2 text-[0.9375rem] text-slate"><time dateTime={a.publishedAt.toISOString()}>{formatDate(a.publishedAt, locale)}</time></p>}</div></li>
        ))}</ul> : <p className="py-10">{d.insights.empty}</p>}
      </div></div>
    </>
  );
}
