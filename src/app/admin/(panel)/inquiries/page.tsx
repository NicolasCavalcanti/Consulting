import { desc } from "drizzle-orm";
import { saveInquiry } from "@/app/actions/admin";
import { Dl, Field, Hidden, Title } from "@/components/admin/ui";
import { SaveForm } from "@/components/admin/save-form";
import { db, professionalInquiries as P } from "@/db";
import { adminPage, dt, tr } from "@/lib/admin-page";

export default async function Page() {
  await adminPage();
  const rows = await db.select().from(P).orderBy(desc(P.createdAt)).limit(200);
  return (
    <>
      <Title note="Contatos de recrutadores e empresas sobre a sua carreira. Não entram no funil da consultoria.">Vagas e oportunidades profissionais</Title>
      {!rows.length && <p className="panel text-slate">Nenhuma oportunidade recebida.</p>}
      <ul className="grid gap-5">{rows.map((r) => (
        <li key={r.id} className="panel"><h2 className="text-lg font-bold">{r.roleTitle}, {r.company}</h2><p className="mb-4 text-slate">{dt(r.createdAt)}. {tr(r.status)}.</p>
          <Dl rows={[["Contato", <span key="c">{r.name}, <a className="link" href={`mailto:${r.email}`}>{r.email}</a></span>], ["Modalidade", r.workMode], ["Local", r.location], ["Fuso", r.timezone], ["Contrato", r.contractType], ["Remuneração", r.compensation], ["Link", r.link && <a key="l" className="link" href={r.link} rel="noopener noreferrer nofollow" target="_blank">{r.link}</a>]]} />
          <p className="mt-4 whitespace-pre-line break-words">{r.description}</p>
          <div className="mt-5 border-t border-line pt-5"><SaveForm action={saveInquiry} small className="grid gap-4 md:grid-cols-[14rem_1fr_auto] md:items-end"><Hidden v={{ id: r.id }} /><Field name="status" label="Situação" value={r.status} options={P.status.enumValues.map((v) => [v, tr(v)])} /><Field name="notes" label="Anotações" value={r.notes} /></SaveForm></div>
        </li>))}</ul>
    </>
  );
}
