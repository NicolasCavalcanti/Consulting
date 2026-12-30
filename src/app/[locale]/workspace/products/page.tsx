import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { ProductCard } from "@/components/product-card";
import { getSession } from "@/lib/auth";
import { runJobs } from "@/lib/orders";
import { toPublic } from "@/lib/routes";
import { library } from "@/lib/workspace";

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const s = await getSession();
  if (!s) redirect(toPublic(locale, "/login"));
  const d = t(locale);
  const items = await library(s.user.id);
  // A report that failed is retried as soon as its buyer looks, without waiting for the scheduled routine. Only due jobs are taken.
  const waiting = items.flatMap((i) => (i.job && (i.job.status === "queued" || i.job.status === "running") ? [i.job.id] : []));
  if (waiting.length) after(async () => { for (const id of waiting) await runJobs(1, id); });
  return <><h1 className="h-page mb-8">{d.ws.products}</h1>{items.length ? <div className="grid gap-6">{items.map((i) => <ProductCard key={i.ent.id} row={i} locale={locale} />)}</div> : <p>{d.ws.noProducts} <Link className="link" href={toPublic(locale, "/store")}>{d.nav.store}</Link></p>}</>;
}
