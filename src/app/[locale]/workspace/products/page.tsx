import Link from "next/link";
import { redirect } from "next/navigation";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { ProductCard } from "@/components/product-card";
import { getSession } from "@/lib/auth";
import { toPublic } from "@/lib/routes";
import { library } from "@/lib/workspace";

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const s = await getSession();
  if (!s) redirect(toPublic(locale, "/login"));
  const d = t(locale);
  const items = await library(s.user.id);
  return <><h1 className="h-page mb-8">{d.ws.products}</h1>{items.length ? <div className="grid gap-6">{items.map((i) => <ProductCard key={i.ent.id} row={i} locale={locale} />)}</div> : <p>{d.ws.noProducts} <Link className="link" href={toPublic(locale, "/store")}>{d.nav.store}</Link></p>}</>;
}
