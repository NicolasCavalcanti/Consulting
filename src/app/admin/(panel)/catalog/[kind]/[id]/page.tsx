import { and, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import { removeAsset, saveCatalogItem, uploadAsset } from "@/app/actions/admin";
import { Check, Field, H2, Hidden, Title } from "@/components/admin/ui";
import { SaveForm } from "@/components/admin/save-form";
import { db, files, productAssets, productPrices, products, PUBLISH_STATUS, services } from "@/db";
import { adminPage, amount, dt, tr } from "@/lib/admin-page";
import { LABELS, toFields } from "@/lib/json-form";

export default async function Page({ params }: { params: Promise<{ kind: string; id: string }> }) {
  await adminPage();
  const { kind, id } = await params;
  if (!z.uuid().safeParse(id).success || (kind !== "product" && kind !== "service")) notFound();
  const [service] = kind === "service" ? await db.select().from(services).where(eq(services.id, id)) : [];
  const [product] = kind === "product" ? await db.select().from(products).where(eq(products.id, id)) : [];
  const item = service ?? product;
  if (!item) notFound();
  const prices = product ? await db.select().from(productPrices).where(and(eq(productPrices.productId, id), eq(productPrices.active, true))) : [];
  const assets = product ? await db.select({ a: productAssets, name: files.name, size: files.size }).from(productAssets).innerJoin(files, eq(files.id, productAssets.fileId)).where(and(eq(productAssets.productId, id), eq(productAssets.active, true))).orderBy(desc(productAssets.createdAt)) : [];
  return (
    <>
      <Title note={product ? "Um produto só pode ser publicado com preço e, se for download, com os arquivos da versão atual." : undefined}>{item.content.pt.name}</Title>
      {product?.deliveryType === "static_download" && (
        <section className="panel mb-8"><h2 className="mb-4 text-xl font-bold">Arquivos entregues ao comprador</h2>
          {assets.length ? <ul className="mb-6 grid gap-3">{assets.map(({ a, name, size }) => <li key={a.id} className="grid gap-3 border-b border-line pb-3 md:grid-cols-[1fr_auto] md:items-center"><span><strong>{a.label}</strong>, versão {a.version}{a.version !== product.version && " (não é a versão atual)"}<br /><a className="link" href={`/api/files/${a.fileId}?admin=1`}>{name}</a>, {Math.ceil(size / 1024)} KB, {dt(a.createdAt)}</span><SaveForm action={removeAsset} label="Retirar" small><Hidden v={{ id: a.id }} /></SaveForm></li>)}</ul> : <p className="mb-6 font-bold text-amber">Nenhum arquivo enviado. O produto não pode ser vendido.</p>}
          <SaveForm action={uploadAsset} label="Enviar arquivo"><Hidden v={{ productId: id }} /><div className="grid gap-5 md:grid-cols-3"><Field name="label" label="Nome do entregável" required /><Field name="locale" label="Idioma" options={[["pt", "Português"], ["en", "Inglês"]]} /><Field name="file" label="Arquivo" type="file" accept=".pdf,.zip,.xlsx,.docx,.pptx" required hint="PDF, ZIP, XLSX, DOCX ou PPTX, até 25 MB." /></div></SaveForm>
        </section>
      )}
      <SaveForm action={saveCatalogItem} className="grid gap-7"><Hidden v={{ kind, id }} />
        <div className="panel grid gap-5 md:grid-cols-2">
          <Field name="status" label="Situação" value={item.status} options={PUBLISH_STATUS.map((s) => [s, tr(s)])} />
          {product ? <Field name="version" label="Versão" value={product.version} hint="Mude ao enviar arquivos novos." /> : <Field name="price" label={`Preço inicial (${service.currency}${service.billing === "monthly" ? ", por mês" : ""})`} value={amount(service.priceCents)} hint="Vazio mostra “sob consulta”." />}
          {product && ["BRL", "USD", "EUR"].map((c) => <Field key={c} name={`price.${c}`} label={`Preço em ${c}`} value={amount(prices.find((p) => p.currency === c)?.amountCents)} hint={c === "BRL" ? "Exemplo: 499,00" : "Vazio não vende nesta moeda."} />)}
          <Field name="slugPt" label="Endereço em português" value={item.slugPt} required hint="Se mudar, o endereço antigo redireciona para o novo." /><Field name="slugEn" label="Endereço em inglês" value={item.slugEn} required />
          {service && <><Check name="showPrice" label="Mostrar o preço no site" on={service.showPrice} /><Check name="featured" label="Destacar na página inicial" on={service.featured} /></>}
        </div>
        {(["pt", "en"] as const).map((l) => <details key={l} className="panel" open={l === "pt"}><summary className="text-xl font-bold text-navy">{l === "pt" ? "Textos em português" : "Textos em inglês"}</summary><div className="mt-5 grid gap-5">{toFields(item.content[l]).map((f) => <Field key={f.key} name={`${l}.${f.key}`} label={LABELS[f.key] ?? f.key} value={f.value} rows={f.kind !== "text" ? Math.max(3, f.value.split("\n").length + 1) : f.value.length > 110 ? 3 : undefined} required />)}</div></details>)}
      </SaveForm>
      <H2>Antes de publicar</H2><p>Revise prazos, escopo e limitações nos dois idiomas: eles valem como oferta.</p>
    </>
  );
}
