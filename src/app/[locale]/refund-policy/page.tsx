import type { Metadata } from "next";
import type { Locale } from "@/content/types";
import { REFUND } from "@/content/legal";
import { LegalPage } from "@/components/legal";
import { pageMeta } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta({ locale, title: REFUND[locale].title, description: REFUND[locale].metaDescription, paths: { pt: "/refund-policy", en: "/refund-policy" } });
}
export default async function Page({ params }: P) {
  const { locale } = await params;
  return <LegalPage locale={locale} doc={REFUND[locale]} path="/refund-policy" />;
}
