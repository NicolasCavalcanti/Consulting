import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { CheckoutForm } from "@/components/forms";
import { getProducts, money } from "@/lib/catalog";
import { paymentsEnabled } from "@/lib/env";
import { purchasable } from "@/lib/orders";
import { toPublic } from "@/lib/routes";

type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ p?: string; a?: string; canceled?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: t((await params).locale).checkout.title, robots: { index: false, follow: false } };
}
export default async function Page({ params, searchParams }: P) {
  const [{ locale }, q] = await Promise.all([params, searchParams]);
  const d = t(locale);
  const p = (await getProducts()).find((x) => x.key === q.p);
  const prices = p ? (await Promise.all(p.prices.map(async (x) => ((await purchasable(p.key, x.currency)) ? x : null)))).filter((x) => x !== null) : [];
  const a = z.uuid().safeParse(q.a).success && p?.deliveryType === "personalized_report" ? q.a : undefined;
  const store = toPublic(locale, "/store");
  return (
    <div className="wrap py-10 md:py-16">
      <h1 className="h-page">{d.checkout.title}</h1>
      {!p || !prices.length || !paymentsEnabled() ? (
        <div className="panel mt-8 max-w-2xl"><p>{!p ? d.checkout.noProduct : !paymentsEnabled() ? d.checkout.disabled : d.checkout.unavailable}</p><Link className="btn mt-6" href={store}>{d.nav.store}</Link></div>
      ) : (
        <div className="mt-10 grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-20">
          <div>{q.canceled && <p role="status" className="mb-6 border-l-4 border-amber bg-white p-4">{d.checkout.canceled}</p>}<CheckoutForm locale={locale} f={d.form} d={d.checkout} product={p.key} currencies={prices.map((x) => ({ value: x.currency, label: `${x.currency}: ${money(x.amountCents, x.currency, locale)}` }))} assessment={a} hrefs={{ terms: toPublic(locale, "/terms"), refund: toPublic(locale, "/refund-policy") }} /></div>
          <aside className="panel self-start"><h2 className="h-item">{p.content[locale].name}</h2><p className="mt-2 text-slate">{p.content[locale].formats}</p>{a && <p className="mt-3 text-[0.9375rem] font-bold text-green">{d.checkout.linked}</p>}<p className="mt-6 flex items-baseline justify-between border-t border-line pt-4"><span>{d.checkout.total}</span><strong className="text-2xl text-navy">{prices.map((x) => money(x.amountCents, x.currency, locale)).join(" / ")}</strong></p></aside>
        </div>
      )}
    </div>
  );
}
