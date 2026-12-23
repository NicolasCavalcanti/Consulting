import type { Locale } from "@/content/types";
import { LEGAL_UPDATED } from "@/content/legal";
import { t } from "@/content/ui";
import { formatDate } from "@/lib/catalog";
import { renderMarkdown } from "@/lib/markdown";
import { getSetting } from "@/lib/settings";
import { PageHead } from "./ui";

export async function LegalPage({ locale, doc, path }: { locale: Locale; doc: { title: string; body: string }; path: string }) {
  const c = await getSetting("company");
  const who = [c.legalName || "Nicolas Cavalcanti", c.taxId && `CNPJ ${c.taxId}`, c.address].filter(Boolean).join(", ");
  const { html } = renderMarkdown(doc.body.replaceAll("{company}", who).replaceAll("{email}", c.email), (h) => h);
  return (
    <>
      <PageHead locale={locale} crumbs={[{ name: doc.title, path }]} title={doc.title}><p className="mt-4 text-slate">{t(locale).insights.updated} {formatDate(new Date(`${LEGAL_UPDATED}T12:00:00Z`), locale)}</p></PageHead>
      <div className="border-t border-line bg-white"><div className="wrap py-14"><div className="prose max-w-3xl" dangerouslySetInnerHTML={{ __html: html }} /></div></div>
    </>
  );
}
