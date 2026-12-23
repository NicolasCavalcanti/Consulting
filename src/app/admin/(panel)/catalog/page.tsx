import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { H2, Table, Title } from "@/components/admin/ui";
import { db, productPrices, products, services } from "@/db";
import { adminPage, brl, tr } from "@/lib/admin-page";

export default async function Page() {
  await adminPage();
  const [s, p, prices] = await Promise.all([db.select().from(services).orderBy(asc(services.sort)), db.select().from(products).orderBy(asc(products.sort)), db.select().from(productPrices).where(eq(productPrices.active, true))]);
  return (
    <>
      <Title note="Preços, textos, endereços e publicação. O site é atualizado assim que você salva.">Produtos e serviços</Title>
      <H2>Produtos digitais</H2>
      <Table head={["Produto", "Versão", "Preço", "Situação"]} rows={p.map((x) => [<Link key="l" className="link" href={`/admin/catalog/product/${x.id}`}>{x.content.pt.name}</Link>, x.version, prices.filter((y) => y.productId === x.id).map((y) => brl(y.amountCents, y.currency)).join(", ") || "Sem preço", tr(x.status)])} />
      <H2>Serviços</H2>
      <Table head={["Serviço", "Preço inicial", "Preço visível", "Situação"]} rows={s.map((x) => [<Link key="l" className="link" href={`/admin/catalog/service/${x.id}`}>{x.content.pt.name}</Link>, x.priceCents ? `${brl(x.priceCents, x.currency)}${x.billing === "monthly" ? " por mês" : ""}` : "Sob consulta", x.showPrice ? "Sim" : "Não", tr(x.status)])} />
    </>
  );
}
