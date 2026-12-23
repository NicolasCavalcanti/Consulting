import Link from "next/link";
import type { Locale, Faq } from "@/content/types";
import type { Classification } from "@/lib/assessment/types";
import { CLASS_LABEL, t } from "@/content/ui";
import { money, type Service } from "@/lib/catalog";
import { breadcrumbs, abs } from "@/lib/seo";
import { toPublic } from "@/lib/routes";

export const JsonLd = ({ data }: { data: object }) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
);

export function Crumbs({ locale, items }: { locale: Locale; items: { name: string; path?: string }[] }) {
  const all = [{ name: t(locale).nav.home, path: "/" }, ...items];
  return (
    <>
      <nav aria-label={locale === "pt" ? "Trilha de navegação" : "Breadcrumb"} className="text-[0.9375rem] text-slate">
        <ol className="flex flex-wrap gap-x-2">
          {all.map((i, n) => (
            <li key={i.name} className="flex gap-x-2">
              {n > 0 && <span aria-hidden="true">/</span>}
              {i.path && n < all.length - 1 ? <Link className="underline-offset-4 hover:underline" href={toPublic(locale, i.path)}>{i.name}</Link> : <span aria-current="page">{i.name}</span>}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd data={breadcrumbs(all.map((i) => ({ name: i.name, url: abs(locale, i.path ?? "/") })))} />
    </>
  );
}

export function Price({ s, locale }: { s: Pick<Service, "priceCents" | "currency" | "billing" | "showPrice">; locale: Locale }) {
  const d = t(locale).price;
  if (!s.showPrice || !s.priceCents) return <>{d.request}</>;
  return <>{d.from} <strong className="whitespace-nowrap text-navy">{money(s.priceCents, s.currency, locale)}</strong>{s.billing === "monthly" ? ` ${d.month}` : ""}</>;
}

export const FaqList = ({ items }: { items: Faq[] }) => (
  <div className="faq">{items.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
);

export const Bullets = ({ items }: { items: string[] }) => <ul className="chev">{items.map((i) => <li key={i}>{i}</li>)}</ul>;

const TONE: Record<Classification, { bar: string; text: string; icon: string }> = {
  critical: { bar: "bg-red", text: "text-red", icon: "M12 4 22 20H2Z M12 10v4 M12 17v.5" },
  at_risk: { bar: "bg-amber", text: "text-amber", icon: "M12 4 22 20H2Z M12 10v4 M12 17v.5" },
  attention: { bar: "bg-navy", text: "text-navy", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 8v5 M12 16v.5" },
  healthy: { bar: "bg-green", text: "text-green", icon: "M4 12.5 9.5 18 20 6.5" },
};
export function StatusTag({ c, locale, className = "" }: { c: Classification; locale: Locale; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-bold ${TONE[c].text} ${className}`}>
      <svg viewBox="0 0 24 24" className="size-[1.1em]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TONE[c].icon} /></svg>
      {CLASS_LABEL[locale][c]}
    </span>
  );
}
export function ScoreBars({ rows, locale }: { rows: { name: string; score: number; classification: Classification }[]; locale: Locale }) {
  return (
    <ul className="grid gap-4">
      {rows.map((r) => (
        <li key={r.name} className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3"><span>{r.name}</span><span className="flex items-baseline gap-3"><StatusTag c={r.classification} locale={locale} className="text-[0.875rem]" /><strong className="w-8 text-right text-navy tabular-nums">{r.score}</strong></span></div>
          <div className="h-2 bg-soft" aria-hidden="true"><div className={`h-full ${TONE[r.classification].bar}`} style={{ width: `${Math.max(1, r.score)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Large stacked chevrons from the coat of arms, used once per dark surface. */
export const ChevronField = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice" className={`pointer-events-none absolute inset-0 size-full ${className}`} aria-hidden="true">
    <path d="M-60 430 300 90 660 430V520L300 180-60 520Z" fill="#0D3A65" /><path d="M-60 660 300 320 660 660V750L300 410-60 750Z" fill="#0D3A65" />
  </svg>
);

export const PageHead = ({ locale, crumbs, title, lead, children }: { locale: Locale; crumbs: { name: string; path?: string }[]; title: string; lead?: string; children?: React.ReactNode }) => (
  <div className="wrap pt-8 pb-10 md:pb-14">
    <Crumbs locale={locale} items={crumbs} />
    <h1 className="h-page mt-6 max-w-[20ch] md:max-w-[24ch]">{title}</h1>
    {lead && <p className="lead mt-5">{lead}</p>}
    {children}
  </div>
);

export function FinalCta({ locale, href }: { locale: Locale; href: string }) {
  const d = t(locale);
  return (
    <section className="on-navy relative overflow-hidden border-b border-white/20 bg-navy text-white">
      <ChevronField className="opacity-70" />
      <div className="wrap relative py-16 md:py-24"><h2 className="h-section max-w-[24ch] text-white">{d.home.finalTitle}</h2><p className="mt-4 max-w-[52ch] text-lg text-mist">{d.home.finalLead}</p><Link className="btn btn-inv mt-8" href={href}>{d.cta.brief}</Link></div>
    </section>
  );
}
