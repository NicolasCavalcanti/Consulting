import { desc, eq, inArray } from "drizzle-orm";
import { Table, Title } from "@/components/admin/ui";
import { db, entitlements, generatedDocuments, generationJobs, orderItems, orders } from "@/db";
import { adminPage, brl, dt, tr } from "@/lib/admin-page";

export default async function Page() {
  await adminPage();
  const rows = await db.select({ o: orders, item: orderItems }).from(orders).innerJoin(orderItems, eq(orderItems.orderId, orders.id)).orderBy(desc(orders.createdAt)).limit(300);
  const jobs = rows.length ? await db.select({ item: entitlements.orderItemId, status: generationJobs.status, file: generatedDocuments.fileId }).from(entitlements).innerJoin(generationJobs, eq(generationJobs.entitlementId, entitlements.id)).leftJoin(generatedDocuments, eq(generatedDocuments.jobId, generationJobs.id)).where(inArray(entitlements.orderItemId, rows.map((r) => r.item.id))) : [];
  return (
    <>
      <Title note="A situação muda somente com a confirmação da Stripe. Reembolsos são feitos no painel da Stripe e chegam aqui sozinhos.">Pedidos</Title>
      <p className="mb-5"><a download className="link" href="/api/admin/export?t=orders">Exportar pedidos (CSV)</a></p>
      <Table head={["Pedido", "Cliente", "Produto", "Total", "Situação", "Datas"]} empty="Nenhum pedido ainda." rows={rows.map(({ o, item }) => { const j = jobs.find((x) => x.item === item.id); return [<strong key="n">{o.number}</strong>, <span key="c">{o.name}<br />{o.email}</span>, <span key="p">{item.name}, v{item.productVersion}{j?.file && <><br /><a className="link" href={`/api/files/${j.file}?admin=1`}>Ver PDF</a></>}</span>, <span key="t" className="tabular-nums">{brl(o.totalCents, o.currency)}{o.refundedCents > 0 && <><br />Devolvido: {brl(o.refundedCents, o.currency)}</>}</span>, tr(o.status), <span key="d">Criado {dt(o.createdAt)}{o.paidAt && <><br />Pago {dt(o.paidAt)}</>}{o.deliveredAt && <><br />Entregue {dt(o.deliveredAt)}</>}</span>]; })} />
    </>
  );
}
