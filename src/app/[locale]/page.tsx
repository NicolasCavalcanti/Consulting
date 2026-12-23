import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { ChevronField, FinalCta, Price, ScoreBars, StatusTag } from "@/components/ui";
import { formatDate, getArticles, getLinker, getProducts, getServices, money } from "@/lib/catalog";
import { classify } from "@/lib/assessment/engine";
import { projectHealthCheck } from "@/content/assessments";
import { pageMeta } from "@/lib/seo";
import { getSetting } from "@/lib/settings";

type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const d = t(locale).home;
  return pageMeta({ locale, title: d.metaTitle, description: d.metaDescription, paths: { pt: "/", en: "/" } });
}

const EXAMPLE = [71, 38, 54, 63, 46, 29];

export default async function Home({ params }: P) {
  const { locale } = await params;
  const d = t(locale);
  const [services, products, articles, link, founder] = await Promise.all([getServices(), getProducts(), getArticles(locale), getLinker(locale), getSetting("founder")]);
  const featured = services.filter((s) => s.featured);
  const others = services.filter((s) => !s.featured);
  const check = link("/lab/@project-health-check");
  const score = Math.round(EXAMPLE.reduce((a, b) => a + b) / 6);
  return (
    <>
      <section className="wrap grid gap-10 py-10 md:py-16 lg:grid-cols-[1.15fr_1fr] lg:items-stretch lg:gap-14">
        <div className="flex flex-col justify-center">
          <h1 className="h-display">{d.home.h1}</h1>
          <p className="lead mt-6">{d.home.lead}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link className="btn" href={check}>{d.cta.assess}</Link>
            <Link className="btn btn-2" href={link("/solutions")}>{d.cta.explore}</Link>
          </div>
        </div>
        <div className="on-navy relative overflow-hidden rounded-md bg-navy text-white">
          <ChevronField />
          <div className="relative p-6 md:p-9">
            <h2 className="text-2xl font-black text-white">{d.home.problemsTitle}</h2>
            <ul className="mt-5">
              {d.problems.map((p) => (
                <li key={p.id} className="border-t border-white/25">
                  <Link href={link(p.to)} className="group flex min-h-[62px] items-center justify-between gap-4 py-2.5">
                    <span><span className="block text-[1.0625rem] leading-snug font-bold underline-offset-4 group-hover:underline">{p.text}</span><span className="block text-[0.9375rem] text-mist">{p.result}</span></span>
                    <svg viewBox="0 0 12 20" className="h-4 w-2.5 shrink-0 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="m2 2 8 8-8 8" /></svg>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-white">
        <div className="wrap py-16 md:py-24">
          <h2 className="h-section">{d.home.solutionsTitle}</h2>
          <p className="lead mt-4">{d.home.solutionsLead}</p>
          <div className="mt-10">
            {featured.map((s) => {
              const c = s.content[locale];
              return (
                <article key={s.key} className="relative grid gap-x-8 gap-y-3 border-t border-line py-8 md:grid-cols-[1fr_1.5fr_auto]">
                  <div><h3 className="text-[1.625rem] leading-tight font-black"><Link href={link(`/solutions/@${s.key}`)} className="decoration-red decoration-2 underline-offset-[6px] after:absolute after:inset-0 hover:underline">{c.name}</Link></h3><p className="mt-1.5 text-slate">{c.headline}</p></div>
                  <p className="max-w-[46ch]">{c.summary}</p>
                  <p className="md:w-52 md:text-right"><Price s={s} locale={locale} /></p>
                </article>
              );
            })}
            <ul className="grid gap-x-8 border-t border-line pt-6 sm:grid-cols-2 lg:grid-cols-4">
              {others.map((s) => <li key={s.key} className="py-2"><Link href={link(`/solutions/@${s.key}`)} className="link">{s.content[locale].name}</Link><p className="mt-1.5 text-[0.9375rem] text-slate">{s.content[locale].headline}</p></li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="border-t border-line">
        <div className="wrap grid gap-12 py-16 md:py-24 lg:grid-cols-2 lg:items-center lg:gap-20">
          <div>
            <h2 className="h-section">{d.home.labTitle}</h2>
            <p className="lead mt-4">{d.home.labLead}</p>
            <Link className="btn mt-8" href={check}>{d.cta.assess}</Link>
          </div>
          <figure className="panel">
            <figcaption className="text-[0.9375rem] text-slate">{d.home.labExample}</figcaption>
            <p className="mt-3 mb-6 flex items-end gap-4"><strong className="text-6xl leading-none font-black text-navy tabular-nums">{score}</strong><span className="pb-1"><span className="block text-slate">{d.result.of}</span><StatusTag c={classify(score)} locale={locale} /></span></p>
            <ScoreBars locale={locale} rows={projectHealthCheck.dimensions.map((x, i) => ({ name: x.name[locale], score: EXAMPLE[i], classification: classify(EXAMPLE[i]) }))} />
          </figure>
        </div>
      </section>

      {products.length > 0 && (
        <section className="border-t border-line bg-soft">
          <div className="wrap py-16 md:py-24">
            <h2 className="h-section">{d.home.productsTitle}</h2>
            <p className="lead mt-4">{d.home.productsLead}</p>
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {products.slice(0, 4).map((p) => (
                <article key={p.key} className="panel flex flex-col">
                  <h3 className="text-xl font-black">{p.content[locale].name}</h3>
                  <p className="mt-3 grow">{p.content[locale].summary}</p>
                  <p className="mt-6 flex flex-wrap items-center justify-between gap-3"><strong className="text-xl text-navy">{p.prices[0] ? money(p.prices[0].amountCents, p.prices[0].currency, locale) : null}</strong><Link className="link" href={link(`/store/@${p.key}`)}>{d.cta.details}<span className="sr-only">: {p.content[locale].name}</span></Link></p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="border-t border-line bg-white">
        <div className="wrap grid gap-10 py-16 md:py-24 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
          <h2 className="h-section">{d.home.founderTitle}</h2>
          <div>
            <p className="text-[1.375rem] leading-normal text-navy">{founder.bio[locale]}</p>
            <p className="mt-6"><Link className="link" href={link("/about")}>{d.cta.learn}<span className="sr-only">: Nicolas Cavalcanti</span></Link></p>
          </div>
        </div>
      </section>

      {articles.length > 0 && (
        <section className="border-t border-line">
          <div className="wrap py-16 md:py-24">
            <h2 className="h-section">{d.home.insightsTitle}</h2>
            <p className="lead mt-4">{d.home.insightsLead}</p>
            <ul className="mt-10 grid gap-x-8 gap-y-10 md:grid-cols-3">
              {articles.slice(0, 3).map((a) => (
                <li key={a.id} className="border-t-2 border-navy pt-5"><h3 className="h-item"><Link className="decoration-red decoration-2 underline-offset-4 hover:underline" href={link(`/insights/${a.slug}`)}>{a.title}</Link></h3><p className="mt-3 text-slate">{a.description}</p>{a.publishedAt && <p className="mt-3 text-[0.9375rem] text-slate">{formatDate(a.publishedAt, locale)}</p>}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <FinalCta locale={locale} href={link("/contact")} />
    </>
  );
}
