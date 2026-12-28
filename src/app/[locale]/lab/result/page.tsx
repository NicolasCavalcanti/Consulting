import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { db, assessmentSessions, assessmentVersions } from "@/db";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { Track } from "@/components/client";
import { EmailResultForm } from "@/components/forms";
import { ScoreBars, StatusTag } from "@/components/ui";
import { getArticles, getLinker, getProducts, money } from "@/lib/catalog";
import { emailReady } from "@/lib/env";

type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ id?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: t((await params).locale).result.title, robots: { index: false, follow: false }, referrer: "no-referrer" };
}
export default async function Page({ params, searchParams }: P) {
  const [{ locale }, { id }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const [row] = await db.select({ s: assessmentSessions, def: assessmentVersions.definition }).from(assessmentSessions).innerJoin(assessmentVersions, eq(assessmentVersions.id, assessmentSessions.versionId)).where(eq(assessmentSessions.id, id!));
  const r = row?.s.result;
  if (!r || row.s.status !== "completed" || !row.def.dimensions.length) notFound();
  const d = t(locale);
  const { def } = row;
  const [link, products, articles] = await Promise.all([getLinker(locale), getProducts(), getArticles(locale)]);
  const report = products.find((p) => p.key === def.relatedProductKey);
  const price = report?.prices[0];
  const name = (x: string) => def.dimensions.find((k) => k.id === x)!.name[locale];
  const rows = r.dimensions.map((x) => ({ name: name(x.id), score: x.score, classification: x.classification }));
  const reading = articles.filter((a) => a.assessmentKey === def.key).slice(0, 3);
  return (
    <>
      <Track name="assessment_result_viewed" locale={locale} props={{ assessment: def.key }} />
      <div className="wrap grid gap-12 py-10 md:py-16 lg:grid-cols-[1fr_1.35fr] lg:gap-20">
        <div>
          <h1 className="h-page">{d.result.title}</h1>
          <p className="mt-8 flex items-end gap-4"><strong className="text-[6.5rem] leading-[0.85] font-black text-navy tabular-nums" data-testid="score">{r.score}</strong><span className="pb-1 text-lg"><span className="block text-slate">{d.result.of}</span><StatusTag c={r.classification} locale={locale} /></span></p>
          <p className="mt-8 text-[0.9375rem] text-slate">{d.result.private}</p>
        </div>
        <section className="panel self-start"><h2 className="h-item mb-6">{d.result.byDim}</h2><ScoreBars rows={rows} locale={locale} /></section>
      </div>
      <section className="border-t border-line bg-white"><div className="wrap py-14">
        <h2 className="h-section">{d.result.weak}</h2>
        {r.findings.length ? (
          <ol className="mt-8">{r.findings.map((f) => {
            const rule = def.rules[f.rule];
            const dim = r.dimensions.find((x) => x.id === f.dimension)!;
            return <li key={f.dimension} className="grid gap-x-10 gap-y-2 border-t border-line py-6 md:grid-cols-[13rem_1fr]"><div><h3 className="h-item">{name(f.dimension)}</h3><StatusTag c={dim.classification} locale={locale} className="mt-1 text-[0.9375rem]" /></div><div className="max-w-[62ch]"><p className="font-bold">{rule.finding[locale]}</p><p className="mt-2">{rule.action[locale]}</p></div></li>;
          })}</ol>
        ) : <p className="mt-4 max-w-[62ch]">{d.result.none}</p>}
      </div></section>
      <section className="border-t border-line bg-soft"><div className={`wrap grid gap-6 py-14 ${emailReady() ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
        {report && <div className="panel flex flex-col border-t-[3px] border-t-red"><h2 className="h-item">{d.result.reportTitle}</h2><p className="mt-3 grow">{d.result.reportText}</p>{price && <p className="mt-4 text-xl font-black text-navy">{money(price.amountCents, price.currency, locale)}</p>}<Link className="btn mt-4" href={`${link(`/store/@${report.key}`)}?a=${row.s.id}`}>{d.result.reportBtn}</Link></div>}
        <div className="panel flex flex-col"><h2 className="h-item">{d.result.consultTitle}</h2><p className="mt-3 grow">{d.result.consultText}</p><Link className="btn btn-2 mt-4" href={link(`/contact?s=${def.relatedServiceKey}&a=${row.s.id}`)}>{d.result.consultBtn}</Link></div>
        {emailReady() && <div className="panel"><h2 className="h-item">{d.result.emailTitle}</h2><EmailResultForm locale={locale} id={row.s.id} text={{ ...d.form, btn: d.result.emailBtn, ok: d.result.emailOk }} /></div>}
      </div></section>
      <div className="wrap grid gap-12 py-14 md:grid-cols-2 md:gap-20">
        <section><h2 className="h-item">{d.result.method}</h2><p className="mt-3">{def.methodology[locale]}</p><h2 className="h-item mt-8">{d.result.limits}</h2><p className="mt-3">{def.limitations[locale]}</p></section>
        <section>{reading.length > 0 && <><h2 className="h-item">{d.result.readMore}</h2><ul className="mt-4 mb-8 grid gap-3">{reading.map((a) => <li key={a.id}><Link className="link" href={link(`/insights/${a.slug}`)}>{a.title}</Link></li>)}</ul></>}<Link className="link" href={link(`/lab/@${def.key}`)}>{d.result.retake}</Link></section>
      </div>
    </>
  );
}
