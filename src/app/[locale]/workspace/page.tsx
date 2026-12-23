import Link from "next/link";
import { redirect } from "next/navigation";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { ProductCard } from "@/components/product-card";
import { getSession } from "@/lib/auth";
import { formatDate, getLinker, getProducts, getServices } from "@/lib/catalog";
import { toPublic } from "@/lib/routes";
import { getSetting } from "@/lib/settings";
import { assessmentsOf, library } from "@/lib/workspace";

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const s = await getSession();
  if (!s) redirect(toPublic(locale, "/login"));
  const d = t(locale);
  const [items, tests, upsell, services, products, link] = await Promise.all([library(s.user.id), assessmentsOf(s.user.id), getSetting("upsell"), getServices(), getProducts(), getLinker(locale)]);
  const lastKey = items[0]?.product.key ?? (tests.length ? "project-health-check" : undefined);
  const nextKey = lastKey ? upsell[lastKey] : undefined;
  const nextService = services.find((x) => x.key === nextKey);
  const nextProduct = products.find((x) => x.key === nextKey && !items.some((i) => i.product.id === x.id));
  const next = nextService ? { c: nextService.content[locale], href: link(`/solutions/@${nextKey}`) } : nextProduct ? { c: nextProduct.content[locale], href: link(`/store/@${nextKey}`) } : null;
  const results = tests.filter((x) => x.kind === "public" && x.s.result).slice(0, 3);
  return (
    <div className="grid gap-12">
      <h1 className="h-page">{d.ws.hello}{s.user.name ? `, ${s.user.name.split(" ")[0]}` : ""}</h1>
      <section><h2 className="h-item mb-4">{d.ws.products}</h2>{items.length ? <div className="grid gap-5">{items.slice(0, 3).map((i) => <ProductCard key={i.ent.id} row={i} locale={locale} compact />)}</div> : <p>{d.ws.noProducts} <Link className="link" href={toPublic(locale, "/store")}>{d.nav.store}</Link></p>}</section>
      <section><h2 className="h-item mb-4">{d.ws.assessments}</h2>{results.length ? <ul>{results.map((x) => <li key={x.s.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3"><span>{x.def.title[locale]}, {formatDate(x.s.createdAt, locale)}</span><Link className="link" href={toPublic(locale, `/lab/result?id=${x.s.id}`)}>{x.s.result!.score} {d.result.of}</Link></li>)}</ul> : <p>{d.ws.noAssess} <Link className="link" href={link("/lab/@project-health-check")}>{d.cta.assess}</Link></p>}</section>
      {next && <section className="border-t-[3px] border-red bg-white p-6"><h2 className="text-slate">{d.ws.recommended}</h2><p className="mt-1 text-xl font-black text-navy">{next.c.name}</p><p className="mt-2 max-w-[60ch]">{next.c.summary}</p><p className="mt-4"><Link className="link" href={next.href}>{d.cta.details}</Link></p></section>}
    </div>
  );
}
