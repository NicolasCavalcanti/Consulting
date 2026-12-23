import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { Quiz } from "@/components/quiz";
import { Bullets, JsonLd, PageHead } from "@/components/ui";
import { getAssessment, getPublicAssessments, slugOf } from "@/lib/catalog";
import { toPublic } from "@/lib/routes";
import { abs, orgRef, pageMeta } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale; slug: string }> };
export const generateStaticParams = () => [];
const find = async (locale: Locale, slug: string) => (await getPublicAssessments()).find((a) => slugOf(a, locale) === slug);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  const a = await find(locale, slug);
  if (!a) return {};
  const d = t(locale).lab;
  return pageMeta({ locale, title: d.toolMetaTitle, description: d.toolMetaDescription, paths: { pt: `/lab/${a.slugPt}`, en: `/lab/${a.slugEn}` } });
}

export default async function Page({ params }: P) {
  const { locale, slug } = await params;
  const a = await find(locale, slug);
  const row = a && (await getAssessment(a.key));
  if (!row) notFound();
  const d = t(locale);
  const def = row.v.definition;
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: def.title[locale], description: def.description[locale], url: abs(locale, `/lab/${slug}`), applicationCategory: "BusinessApplication", operatingSystem: "Web", offers: { "@type": "Offer", price: 0, priceCurrency: "BRL" }, provider: orgRef() }} />
      <PageHead locale={locale} crumbs={[{ name: d.lab.title, path: "/lab" }, { name: def.title[locale], path: `/lab/${slug}` }]} title={def.title[locale]} lead={def.description[locale]} />
      <div className="border-y border-line bg-white"><div className="wrap py-10 md:py-14">
        <Suspense>
          <Quiz locale={locale} assessmentKey={a!.key} version={def.version} questions={def.questions} dimensions={def.dimensions} text={d.quiz} resultPath={toPublic(locale, "/lab/result")} />
        </Suspense>
      </div></div>
      <div className="wrap grid gap-12 py-14 md:grid-cols-2 md:gap-20">
        <section><h2 className="h-item">{d.lab.measures}</h2><div className="mt-5"><Bullets items={def.dimensions.map((x) => `${x.name[locale]}: ${x.description[locale].toLowerCase()}`)} /></div></section>
        <div className="grid content-start gap-8"><section><h2 className="h-item">{d.lab.method}</h2><p className="mt-3">{def.methodology[locale]}</p></section><section><h2 className="h-item">{d.lab.limits}</h2><p className="mt-3">{def.limitations[locale]}</p></section></div>
      </div>
    </>
  );
}
