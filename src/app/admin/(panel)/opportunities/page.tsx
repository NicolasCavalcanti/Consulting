import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { Title } from "@/components/admin/ui";
import { contacts, db, opportunities, organizations, STAGES } from "@/db";
import { adminPage, brl, day, tr } from "@/lib/admin-page";

export default async function Page() {
  await adminPage();
  const rows = await db.select({ o: opportunities, c: contacts, org: organizations.name }).from(opportunities).innerJoin(contacts, eq(contacts.id, opportunities.contactId)).leftJoin(organizations, eq(organizations.id, opportunities.organizationId)).orderBy(desc(opportunities.score), desc(opportunities.createdAt)).limit(500);
  return (
    <>
      <Title note="Cada contato tem no máximo uma oportunidade aberta. Oportunidades de emprego ficam em Vagas, fora deste funil.">Pipeline</Title>
      {!rows.length && <p className="panel text-slate">Nenhuma oportunidade ainda. Elas são criadas quando alguém envia um briefing.</p>}
      {STAGES.map((s) => { const r = rows.filter((x) => x.o.stage === s); return r.length ? (
        <section key={s} className="mb-8"><h2 className="mb-2 flex flex-wrap justify-between gap-3 text-xl font-bold"><span>{tr(s)} ({r.length})</span><span className="tabular-nums">{brl(r.reduce((a, x) => a + (x.o.valueCents ?? 0), 0))}</span></h2>
          <ul className="border-t border-line bg-white">{r.map(({ o, c, org }) => <li key={o.id}><Link href={`/admin/opportunities/${o.id}`} className="grid gap-x-5 gap-y-1 border-b border-line px-4 py-3 hover:bg-soft md:grid-cols-[1.6fr_1fr_1fr_1.3fr]"><strong className="text-navy">{org ?? "Empresa não informada"}<span className="block font-normal text-slate">{c.name ?? c.email}</span></strong><span>Prioridade: {tr(o.priority).toLowerCase()}<span className="block text-slate">{o.score === null ? "Sem score" : `Score ${o.score}`}</span></span><span className="tabular-nums">{brl(o.valueCents, o.currency) || "Sem valor"}<span className="block text-slate">{o.probability}%</span></span><span>{o.nextAction ?? "Sem próxima ação"}{o.nextActionAt && <span className="block text-slate">{day(o.nextActionAt)}</span>}</span></Link></li>)}</ul></section>) : null; })}
    </>
  );
}
