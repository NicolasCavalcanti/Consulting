import { asc, desc } from "drizzle-orm";
import Link from "next/link";
import { Table, Title } from "@/components/admin/ui";
import { articles, db } from "@/db";
import { adminPage, dt, tr } from "@/lib/admin-page";

export default async function Page() {
  await adminPage();
  const rows = await db.select({ id: articles.id, title: articles.title, locale: articles.locale, status: articles.status, publishedAt: articles.publishedAt }).from(articles).orderBy(asc(articles.locale), desc(articles.updatedAt));
  return <><Title note="Artigos nascem como rascunho e só aparecem no site depois da sua revisão.">Artigos</Title><p className="mb-6"><Link className="btn" href="/admin/articles/new">Novo artigo</Link></p><Table head={["Título", "Idioma", "Situação", "Publicado em"]} rows={rows.map((a) => [<Link key="l" className="link" href={`/admin/articles/${a.id}`}>{a.title}</Link>, a.locale === "pt" ? "Português" : "Inglês", tr(a.status), dt(a.publishedAt)])} /></>;
}
