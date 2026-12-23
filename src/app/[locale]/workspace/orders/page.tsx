import { redirect } from "next/navigation";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { getSession } from "@/lib/auth";
import { formatDate, money } from "@/lib/catalog";
import { toPublic } from "@/lib/routes";
import { ordersOf } from "@/lib/workspace";

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const s = await getSession();
  if (!s) redirect(toPublic(locale, "/login"));
  const d = t(locale);
  const rows = await ordersOf(s.user.id);
  return <><h1 className="h-page mb-8">{d.ws.orders}</h1>{rows.length ? <div className="panel overflow-x-auto"><table className="tbl"><thead><tr><th scope="col">{d.confirm.order}</th><th scope="col">{d.checkout.item}</th><th scope="col">{d.ws.date}</th><th scope="col">{d.ws.status}</th><th scope="col" className="right">{d.ws.total}</th></tr></thead><tbody>{rows.map(({ order: o, item }) => <tr key={item.id}><td>{o.number}</td><td>{item.name}</td><td>{formatDate(o.createdAt, locale)}</td><td>{d.ws.orderStatus[o.status]}</td><td className="right">{money(o.totalCents, o.currency, locale)}</td></tr>)}</tbody></table></div> : <p>{d.ws.noOrders}</p>}</>;
}
