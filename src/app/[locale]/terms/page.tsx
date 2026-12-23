import type { Metadata } from "next";
import type { Locale } from "@/content/types";
import { TERMS } from "@/content/legal";
import { LegalPage } from "@/components/legal";
import { pageMeta } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta({ locale, title: TERMS[locale].title, description: TERMS[locale].metaDescription, paths: { pt: "/terms", en: "/terms" } });
}
export default async function Page({ params }: P) {
  const { locale } = await params;
  return <LegalPage locale={locale} doc={TERMS[locale]} path="/terms" />;
}
