import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { FormGate } from "@/components/form-gate";
import { InquiryForm } from "@/components/forms";
import { PageHead } from "@/components/ui";
import { toPublic } from "@/lib/routes";
import { pageMeta } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const d = t(locale).recruit;
  return pageMeta({ locale, title: d.metaTitle, description: d.metaDescription, paths: { pt: "/professional-inquiries", en: "/professional-inquiries" } });
}
export default async function Page({ params }: P) {
  const { locale } = await params;
  const d = t(locale);
  return (
    <>
      <PageHead locale={locale} crumbs={[{ name: d.recruit.title, path: "/professional-inquiries" }]} title={d.recruit.title} lead={d.recruit.lead}><p className="mt-5"><Link className="link" href={toPublic(locale, "/experience")}>{d.about.experience}</Link></p></PageHead>
      <div className="border-t border-line bg-white"><div className="wrap py-14"><div className="max-w-3xl"><FormGate f={d.form}><InquiryForm locale={locale} f={d.form} r={d.recruit} privacyHref={toPublic(locale, "/privacy")} /></FormGate></div></div></div>
    </>
  );
}
