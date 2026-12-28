import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { FormGate } from "@/components/form-gate";
import { BriefingForm } from "@/components/forms";
import { PageHead } from "@/components/ui";
import { getServices } from "@/lib/catalog";
import { LEAD_OPTIONS, PROBLEM_TO_SERVICE } from "@/lib/leads";
import { toPublic } from "@/lib/routes";
import { pageMeta } from "@/lib/seo";
import { getSetting } from "@/lib/settings";

type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ s?: string; a?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const d = t(locale).contact;
  return pageMeta({ locale, title: d.metaTitle, description: d.metaDescription, paths: { pt: "/contact", en: "/contact" } });
}
export default async function Page({ params, searchParams }: P) {
  const [{ locale }, q] = await Promise.all([params, searchParams]);
  const d = t(locale);
  const [services, company] = await Promise.all([getServices(), getSetting("company")]);
  const opts = (k: keyof typeof LEAD_OPTIONS) => LEAD_OPTIONS[k].map((o) => ({ value: o.value as string, label: o.label[locale] }));
  const service = services.find((s) => s.key === q.s)?.key;
  return (
    <>
      <PageHead locale={locale} crumbs={[{ name: d.nav.contact, path: "/contact" }]} title={d.contact.title} lead={d.contact.lead} />
      <div className="border-t border-line bg-white"><div className="wrap grid gap-14 py-14 lg:grid-cols-[1.7fr_1fr] lg:gap-20">
        <FormGate f={d.form}><BriefingForm locale={locale} f={d.form} c={d.contact} submit={d.cta.brief} privacyHref={toPublic(locale, "/privacy")}
          options={{ role: opts("role"), segment: opts("segment"), size: opts("size"), problem: opts("problem"), urgency: opts("urgency"), investment: opts("investment") }}
          services={services.map((s) => ({ value: s.key, label: `${s.content[locale].name}: ${s.content[locale].headline}` }))}
          initial={{ service, problem: Object.entries(PROBLEM_TO_SERVICE).find(([, v]) => v === service)?.[0], assessment: z.uuid().safeParse(q.a).success ? q.a : undefined }} /></FormGate>
        <aside className="grid content-start gap-10">
          <section><h2 className="h-item mb-5">{d.contact.next}</h2><ol className="steps">{d.contact.steps.map((x) => <li key={x}>{x}</li>)}</ol></section>
          <section><h2 className="h-item">{d.contact.direct}</h2><p className="mt-2"><a className="link break-all" href={`mailto:${company.email}`}>{company.email}</a></p></section>
          <section><h2 className="h-item">{d.contact.recruiter}</h2><p className="mt-2"><Link className="link" href={toPublic(locale, "/professional-inquiries")}>{d.contact.recruiterLink}</Link></p></section>
        </aside>
      </div></div>
    </>
  );
}
