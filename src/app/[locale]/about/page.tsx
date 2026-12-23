import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { Bullets, FinalCta, JsonLd, PageHead } from "@/components/ui";
import { toPublic } from "@/lib/routes";
import { abs, pageMeta, personRef } from "@/lib/seo";
import { getSetting } from "@/lib/settings";

type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const d = t(locale).about;
  return pageMeta({ locale, title: d.metaTitle, description: d.metaDescription, paths: { pt: "/about", en: "/about" } });
}
export default async function Page({ params }: P) {
  const { locale } = await params;
  const d = t(locale);
  const [f, company] = await Promise.all([getSetting("founder"), getSetting("company")]);
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", url: abs(locale, "/about"), mainEntity: personRef() }} />
      <PageHead locale={locale} crumbs={[{ name: d.nav.about, path: "/about" }]} title={d.about.title} lead={d.about.role} />
      <div className="border-t border-line bg-white"><div className="wrap grid gap-12 py-14 lg:grid-cols-[1.5fr_1fr] lg:gap-20">
        <div>
          <p className="text-[1.375rem] leading-normal whitespace-pre-line text-navy">{f.bio[locale]}</p>
          <p className="mt-8 flex flex-wrap gap-x-8 gap-y-4"><Link className="link" href={toPublic(locale, "/experience")}>{d.about.experience}</Link>{company.linkedin && <a className="link" rel="noopener me" href={company.linkedin}>{d.about.linkedin}</a>}</p>
          <h2 className="h-section mt-14">{d.about.principles}</h2>
          <dl className="mt-6">{d.about.principleList.map(([k, v]) => <div key={k} className="grid gap-x-8 gap-y-1 border-t border-line py-4 sm:grid-cols-[12rem_1fr]"><dt className="font-bold text-navy">{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
        <div>
          {f.photoUrl && <Image src={f.photoUrl} alt="Nicolas Cavalcanti" width={480} height={600} className="mb-10 h-auto w-full rounded-md" />}
          <h2 className="h-item mb-5">{d.about.areas}</h2><Bullets items={d.about.areaList} />
        </div>
      </div></div>
      <FinalCta locale={locale} href={toPublic(locale, "/contact")} />
    </>
  );
}
