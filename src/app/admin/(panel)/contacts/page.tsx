import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { anonymizeContact } from "@/app/actions/admin";
import { Hidden, Table, Title } from "@/components/admin/ui";
import { SaveForm } from "@/components/admin/save-form";
import { consentRecords, contacts, db, organizations } from "@/db";
import { adminPage, dt } from "@/lib/admin-page";
import { channelOf } from "@/lib/ops";

const SOURCE: Record<string, string> = { briefing: "Briefing", purchase: "Compra", assessment: "Diagnóstico" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await adminPage();
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const rows = await db.select({ c: contacts, org: organizations.name, marketing: sql<boolean | null>`(select ${consentRecords.granted} from ${consentRecords} where ${consentRecords.email} = ${contacts.email} order by ${consentRecords.createdAt} desc limit 1)` }).from(contacts)
    .leftJoin(organizations, eq(organizations.id, contacts.organizationId)).where(q ? or(ilike(contacts.email, like), ilike(contacts.name, like), ilike(organizations.name, like)) : undefined).orderBy(desc(contacts.createdAt)).limit(200);
  return (
    <>
      <Title note="Os 200 contatos mais recentes. Use a exportação para trabalhar com a base completa.">Contatos</Title>
      <div className="mb-6 flex flex-wrap items-end gap-4"><form className="flex flex-wrap items-end gap-3"><div className="field"><label htmlFor="q">Buscar</label><input id="q" name="q" defaultValue={q} className="input" /></div><button className="btn btn-2">Buscar</button></form><a download className="link py-3" href="/api/admin/export?t=contacts">Exportar contatos (CSV)</a><a download className="link py-3" href="/api/admin/export?t=opportunities">Exportar pipeline (CSV)</a></div>
      <Table head={["Contato", "Empresa", "Origem", "Aceita e-mails", "Desde", "Privacidade"]} rows={rows.map(({ c, org, marketing }) => [
        <span key="n"><strong>{c.name ?? "Sem nome"}</strong><br />{c.email}</span>, org ?? "", `${SOURCE[c.source] ?? c.source}, ${channelOf(c.attribution)}`, marketing ? "Sim" : "Não", dt(c.createdAt),
        c.email.endsWith("@anonimo.invalid") ? "Anonimizado" : <details key="p"><summary className="font-bold text-navy">Remover dados</summary><div className="mt-3 min-w-56"><SaveForm action={anonymizeContact} label="Anonimizar" small confirm="Entendo que os dados pessoais serão apagados e isto não pode ser desfeito."><Hidden v={{ id: c.id }} /></SaveForm></div></details>])} />
    </>
  );
}
