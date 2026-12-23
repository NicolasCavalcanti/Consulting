import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { FinalCta, PageHead, Price } from "@/components/ui";
import { getLinker, getServices } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const d = t(locale).solutions;
  return pageMeta({ locale, title: d.metaTitle, description: d.metaDescription, paths: { pt: "/solutions", en: "/solutions" } });
}

export default async function Page({ params }: P) {
  const { locale } = await params;
  const d = t(locale);
  const [services, link] = await Promise.all([getServices(), getLinker(locale)]);
  return (
    <>
      <PageHead locale={locale} crumbs={[{ name: d.nav.solutions, path: "/solutions" }]} title={d.solutions.title} lead={d.solutions.lead} />
      {(["intelligence", "assurance", "value"] as const).map((pillar) => {
        const list = services.filter((s) => s.pillar === pillar);
        if (!list.length) return null;
        return (
          <section key={pillar} className="border-t border-line odd:bg-white">
            <div className="wrap grid gap-8 py-14 lg:grid-cols-[1fr_2.4fr] lg:gap-14">
              <div><h2 className="h-section">{d.pillars[pillar]}</h2><p className="mt-3 text-slate">{d.pillarText[pillar]}</p></div>
              <div className="grid gap-10">
                {list.map((s) => {
                  const c = s.content[locale];
                  return (
                    <article key={s.key} className="relative border-t border-line pt-6">
                      <h3 className="text-[1.5rem] leading-tight font-black"><Link href={link(`/solutions/@${s.key}`)} className="decoration-red decoration-2 underline-offset-[6px] after:absolute after:inset-0 hover:underline">{c.name}</Link></h3>
                      <p className="mt-1 text-slate">{c.headline}</p>
                      <p className="mt-3 max-w-[60ch]">{c.summary}</p>
                      <p className="mt-4 flex flex-wrap gap-x-8 gap-y-1 text-[0.9375rem]"><span><Price s={s} locale={locale} /></span><span className="text-slate">{c.duration}</span></p>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })}
      <FinalCta locale={locale} href={link("/contact")} />
    </>
  );
}
