import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { db, orderItems, orders, products } from "@/db";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { OrderStatus } from "@/components/order-status";
import { toPublic } from "@/lib/routes";

type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ session?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: t((await params).locale).confirm.title, robots: { index: false, follow: false } };
}
/** Coming back from the provider proves nothing: this page only reads what the verified webhook wrote (CA-005). */
export default async function Page({ params, searchParams }: P) {
  const [{ locale }, { session }] = await Promise.all([params, searchParams]);
  const d = t(locale).confirm;
  const [row] = session ? await db.select({ status: orders.status, number: orders.number, type: products.deliveryType }).from(orders).innerJoin(orderItems, eq(orderItems.orderId, orders.id)).innerJoin(products, eq(products.id, orderItems.productId)).where(eq(orders.providerSessionId, session)) : [];
  return (
    <div className="wrap py-12 md:py-20"><h1 className="h-page">{d.title}</h1>
      <div className="panel mt-8 max-w-2xl">{row ? <OrderStatus session={session!} initial={row.status} number={row.number} report={row.type === "personalized_report"} d={d} login={toPublic(locale, "/login")} /> : <p>{d.notFound}</p>}</div>
    </div>
  );
}
