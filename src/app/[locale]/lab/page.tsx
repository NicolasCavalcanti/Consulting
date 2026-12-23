import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { PageHead } from "@/components/ui";
import { getAssessment, getLinker, getPublicAssessments } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const d = t(locale).lab;
  return pageMeta({ locale, title: d.metaTitle, description: d.metaDescription, paths: { pt: "/lab", en: "/lab" } });
}
export default async function Page({ params }: P) {
  const { locale } = await params;
  const d = t(locale);
  const [tools, link] = await Promise.all([getPublicAssessments(), getLinker(locale)]);
  const defs = (await Promise.all(tools.map((x) => getAssessment(x.key)))).filter((x) => x !== null);
  return (
    <>
      <PageHead locale={locale} crumbs={[{ name: d.lab.title, path: "/lab" }]} title={d.lab.title} lead={d.lab.lead} />
      <div className="border-t border-line bg-white"><div className="wrap grid gap-14 py-14">
        {defs.map(({ a, v }) => (
          <article key={a.key} className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
            <div><h2 className="h-section">{v.definition.title[locale]}</h2><p className="mt-4 max-w-[56ch] text-lg">{v.definition.description[locale]}</p><p className="mt-4 text-slate">{d.lab.time}. {d.lab.noSignup}.</p><Link className="btn mt-7" href={link(`/lab/@${a.key}`)}>{d.lab.start}<span className="sr-only">: {v.definition.title[locale]}</span></Link></div>
            <div><h3 className="h-item">{d.lab.measures}</h3><dl className="mt-4">{v.definition.dimensions.map((x) => <div key={x.id} className="border-t border-line py-3"><dt className="font-bold text-navy">{x.name[locale]}</dt><dd className="text-slate">{x.description[locale]}</dd></div>)}</dl></div>
          </article>
        ))}
      </div></div>
      <section className="wrap py-14"><h2 className="h-item">{d.cta.all}</h2><p className="mt-3"><Link className="link" href={link("/solutions")}>{d.cta.explore}</Link></p></section>
    </>
  );
}
