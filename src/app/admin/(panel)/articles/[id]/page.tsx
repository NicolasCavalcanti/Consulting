import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import { saveArticle } from "@/app/actions/admin";
import { Check, Field, Hidden, Title } from "@/components/admin/ui";
import { SaveForm } from "@/components/admin/save-form";
import { articles, assessments, db, products, PUBLISH_STATUS, services } from "@/db";
import { adminPage, tr } from "@/lib/admin-page";
import { renderMarkdown } from "@/lib/markdown";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  if (id !== "new" && !z.uuid().safeParse(id).success) notFound();
  const [a] = id === "new" ? [] : await db.select().from(articles).where(eq(articles.id, id));
  if (id !== "new" && !a) notFound();
  const [s, p, q] = await Promise.all([db.select({ key: services.key, c: services.content }).from(services), db.select({ key: products.key, c: products.content }).from(products), db.select({ key: assessments.key }).from(assessments).where(eq(assessments.kind, "public"))]);
  const none: [string, string] = ["", "Nenhum"];
  return (
    <>
      <Title>{a?.title ?? "Novo artigo"}</Title>
      <SaveForm action={saveArticle}><Hidden v={{ id }} />
        <div className="panel grid gap-5 md:grid-cols-2">
          <Field name="title" label="Título" value={a?.title} required /><Field name="metaTitle" label="Título para o Google" value={a?.metaTitle} hint="Até 60 caracteres aparecem inteiros." />
          <Field name="slug" label="Endereço" value={a?.slug} required /><Field name="translationKey" label="Chave de tradução" value={a?.translationKey} required hint="Use a mesma chave na versão em outro idioma." />
          <Field name="locale" label="Idioma" value={a?.locale ?? "pt"} options={[["pt", "Português"], ["en", "Inglês"]]} /><Field name="author" label="Autor" value={a?.author ?? "Nicolas Cavalcanti"} required />
          <div className="md:col-span-2"><Field name="description" label="Descrição para o Google" value={a?.description} rows={2} required hint="De 50 a 170 caracteres." /></div>
          <Field name="tags" label="Temas" value={a?.tags.join(", ")} hint="Separe com vírgulas." /><Field name="imageUrl" label="Imagem" value={a?.imageUrl} hint="Caminho de um arquivo do site. Vazio usa a imagem automática." />
          <Field name="serviceKey" label="Serviço relacionado" value={a?.serviceKey} options={[none, ...s.map((x) => [x.key, x.c.pt.name] as [string, string])]} /><Field name="productKey" label="Produto relacionado" value={a?.productKey} options={[none, ...p.map((x) => [x.key, x.c.pt.name] as [string, string])]} />
          <Field name="assessmentKey" label="Diagnóstico relacionado" value={a?.assessmentKey} options={[none, ...q.map((x) => [x.key, x.key] as [string, string])]} />
        </div>
        <Field name="body" label="Texto (Markdown)" value={a?.body} rows={26} required hint="Links internos por chave, como @service:value-blueprint, seguem funcionando se o endereço mudar." />
        <div className="panel grid gap-5 md:grid-cols-2"><Field name="status" label="Situação" value={a?.status ?? "draft"} options={PUBLISH_STATUS.map((x) => [x, tr(x)])} /><div className="self-end pb-3"><Check name="reviewed" label="Li o texto inteiro e confirmo fatos, fontes e tom." on={a?.status === "published"} /></div></div>
      </SaveForm>
      {a && <details className="panel mt-8"><summary className="text-xl font-bold text-navy">Prévia da versão salva</summary><div className="prose mt-6" dangerouslySetInnerHTML={{ __html: renderMarkdown(a.body, (t) => t).html }} /></details>}
    </>
  );
}
