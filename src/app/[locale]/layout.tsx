import type { Viewport } from "next";
import { notFound } from "next/navigation";
import { LOCALES, type Locale } from "@/content/types";
import { t } from "@/content/ui";
import { Consent, PageViews } from "@/components/client";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { JsonLd } from "@/components/ui";
import { gtmId } from "@/lib/env";
import { HREFLANG, siteGraph } from "@/lib/seo";
import { getSetting } from "@/lib/settings";
import { lato } from "../fonts";
import "../globals.css";

/** Saving in the panel refreshes the pages at once. This daily renewal is only a safety net, and each one uses hosting quota. */
export const revalidate = 86400;
export const viewport: Viewport = { themeColor: "#FBF7F2" };
export const generateStaticParams = () => LOCALES.map((locale) => ({ locale }));
export const metadata = {
  icons: { icon: "/favicon.ico", apple: "/brand/icon-192.png" },
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
};

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  if (!LOCALES.includes(locale)) notFound();
  const [company, founder] = await Promise.all([getSetting("company"), getSetting("founder")]);
  const d = t(locale);
  const gtm = gtmId();
  return (
    <html lang={HREFLANG[locale]} className={lato.variable}>
      <body className="flex min-h-dvh flex-col">
        <Header locale={locale} />
        <main id="main" className="grow">{children}</main>
        <Footer locale={locale} />
        <PageViews locale={locale} />
        {gtm && <Consent gtm={gtm} {...d.consent} />}
        <JsonLd data={siteGraph(locale, company, founder.bio[locale])} />
      </body>
    </html>
  );
}
