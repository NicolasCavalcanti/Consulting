import type { Metadata } from "next";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { FormGate } from "@/components/form-gate";
import { TicketForm } from "@/components/forms";
import { FaqList, PageHead } from "@/components/ui";
import { toPublic } from "@/lib/routes";
import { pageMeta } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const d = t(locale).support;
  return pageMeta({ locale, title: d.metaTitle, description: d.metaDescription, paths: { pt: "/support", en: "/support" } });
}
export default async function Page({ params }: P) {
  const { locale } = await params;
  const d = t(locale);
  return (
    <>
      <PageHead locale={locale} crumbs={[{ name: d.support.title, path: "/support" }]} title={d.support.title} lead={d.support.lead} />
      <div className="border-t border-line bg-white"><div className="wrap grid gap-14 py-14 lg:grid-cols-2 lg:gap-20"><section><h2 className="h-section mb-5">{d.solutions.faq}</h2><FaqList items={d.support.faq.map(([q, a]) => ({ q, a }))} /></section><section><h2 className="h-section mb-6">{d.support.send}</h2><FormGate f={d.form}><TicketForm locale={locale} f={d.form} d={d.support} privacyHref={toPublic(locale, "/privacy")} /></FormGate></section></div></div>
    </>
  );
}
