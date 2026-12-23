import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { Bullets, PageHead } from "@/components/ui";
import { toPublic } from "@/lib/routes";
import { pageMeta } from "@/lib/seo";
import { getSetting, type FounderEntry } from "@/lib/settings";

type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const d = t(locale).experience;
  const f = await getSetting("founder");
  // Not indexed until the approved history is filled in: a thin page would represent the founder badly.
  return pageMeta({ locale, title: d.metaTitle, description: d.metaDescription, paths: { pt: "/experience", en: "/experience" }, noindex: !f.experience.length });
}
const Entries = ({ title, items, locale }: { title: string; items: FounderEntry[]; locale: Locale }) => items.length ? (
  <section><h2 className="h-section">{title}</h2><ol className="mt-6">{items.map((e) => <li key={e.period + e.org} className="grid gap-x-8 gap-y-1 border-t border-line py-5 sm:grid-cols-[10rem_1fr]"><p className="text-slate">{e.period}</p><div><h3 className="h-item">{e.title[locale]}</h3><p className="font-bold">{e.org}</p>{e.text[locale] && <p className="mt-2 whitespace-pre-line">{e.text[locale]}</p>}</div></li>)}</ol></section>
) : null;

export default async function Page({ params }: P) {
  const { locale } = await params;
  const d = t(locale);
  const [f, company] = await Promise.all([getSetting("founder"), getSetting("company")]);
  return (
    <>
      <PageHead locale={locale} crumbs={[{ name: d.nav.about, path: "/about" }, { name: d.experience.title, path: "/experience" }]} title={d.experience.title} lead={f.openToWork ? d.experience.open : undefined}>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link className="btn" href={toPublic(locale, "/professional-inquiries")}>{d.about.opportunities}</Link>
          {f.cvPtFileId && <a download className="btn btn-2" href="/api/cv/pt">{d.experience.cvPt}</a>}
          {f.cvEnFileId && <a download className="btn btn-2" href="/api/cv/en">{d.experience.cvEn}</a>}
        </div>
      </PageHead>
      <div className="border-t border-line bg-white"><div className="wrap grid gap-14 py-14 lg:grid-cols-[1.7fr_1fr] lg:gap-20">
        <div className="grid content-start gap-14">
          {!f.experience.length && <div><p className="text-[1.25rem] text-navy">{f.bio[locale]}</p>{company.linkedin && <p className="mt-6">{d.experience.pending} <a className="link" rel="noopener me" href={company.linkedin}>{d.about.linkedin}</a></p>}</div>}
          <Entries title={d.experience.history} items={f.experience} locale={locale} /><Entries title={d.experience.education} items={f.education} locale={locale} />
        </div>
        <div className="grid content-start gap-10">
          <section><h2 className="h-item mb-4">{d.experience.skills}</h2><Bullets items={d.about.areaList} /></section>
          {f.certifications.length > 0 && <section><h2 className="h-item mb-4">{d.experience.certs}</h2><Bullets items={f.certifications} /></section>}
          {f.technologies.length > 0 && <section><h2 className="h-item mb-4">{d.experience.tech}</h2><Bullets items={f.technologies} /></section>}
          {f.languages.length > 0 && <section><h2 className="h-item mb-4">{d.experience.langs}</h2><Bullets items={f.languages.map((l) => l[locale])} /></section>}
        </div>
      </div></div>
    </>
  );
}
