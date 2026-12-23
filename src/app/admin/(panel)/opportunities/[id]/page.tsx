import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import { saveOpportunity } from "@/app/actions/admin";
import { Dl, Field, H2, Hidden, Title } from "@/components/admin/ui";
import { SaveForm } from "@/components/admin/save-form";
import { contacts, db, interactions, opportunities, organizations, services, STAGES } from "@/db";
import { adminPage, amount, dt, tr } from "@/lib/admin-page";
import { optionLabel } from "@/lib/leads";
import { channelOf } from "@/lib/ops";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [row] = await db.select({ o: opportunities, c: contacts, org: organizations }).from(opportunities).innerJoin(contacts, eq(contacts.id, opportunities.contactId)).leftJoin(organizations, eq(organizations.id, opportunities.organizationId)).where(eq(opportunities.id, id));
  if (!row) notFound();
  const { o, c, org } = row;
  const [log, svc] = await Promise.all([db.select().from(interactions).where(eq(interactions.contactId, c.id)).orderBy(desc(interactions.createdAt)).limit(50), db.select({ key: services.key, content: services.content }).from(services)]);
  const name = (k: string | null) => svc.find((s) => s.key === k)?.content.pt.name ?? "";
  return (
    <>
      <Title note={`Recebida em ${dt(o.createdAt)}. Canal: ${channelOf(o.attribution)}.`}>{org?.name ?? c.name ?? c.email}</Title>
      <div className="grid gap-8 xl:grid-cols-[1.2fr_1fr]">
        <div className="grid content-start gap-6">
          <section className="panel"><h2 className="mb-4 text-xl font-bold">Contato e qualificação</h2><Dl rows={[["Nome", c.name], ["Cargo", optionLabel("role", c.jobTitle ?? undefined, "pt") ?? c.jobTitle], ["E-mail", <a key="m" className="link" href={`mailto:${c.email}`}>{c.email}</a>], ["Score", o.score === null ? "Não calculado" : `${o.score} de 100`], ["Prioridade", tr(o.priority)], ["Informações completas", `${o.completeness}%`], ["Serviço pedido", name(o.requestedServiceKey)], ["Serviço recomendado", name(o.recommendedServiceKey)]]} /></section>
          {o.briefing && <section className="panel"><h2 className="mb-3 text-xl font-bold">Briefing executivo</h2><p className="whitespace-pre-line break-words">{o.briefing}</p></section>}
        </div>
        <section className="panel content-start self-start"><h2 className="mb-4 text-xl font-bold">Condução</h2>
          <SaveForm action={saveOpportunity}><Hidden v={{ id }} />
            <Field name="stage" label="Etapa" value={o.stage} options={STAGES.map((s) => [s, tr(s)])} />
            <div className="grid gap-5 sm:grid-cols-2"><Field name="value" label={`Valor estimado (${o.currency})`} value={amount(o.valueCents)} hint="Exemplo: 25.000,00" /><Field name="probability" label="Probabilidade (%)" type="number" value={o.probability} /></div>
            <Field name="nextAction" label="Próxima ação" value={o.nextAction} /><Field name="nextActionAt" label="Data da próxima ação" type="date" value={o.nextActionAt} />
            <Field name="lostReason" label="Motivo da perda" value={o.lostReason} hint="Obrigatório para marcar como perdida." /><Field name="note" label="Nova nota" rows={3} />
          </SaveForm></section>
      </div>
      <H2>Histórico do contato</H2>
      <ul className="grid gap-3">{log.map((i) => <li key={i.id} className="border-t border-line pt-3"><strong>{tr(i.kind)}</strong> <span className="text-slate">{dt(i.createdAt)}</span>{i.kind === "note" && <p className="mt-1 whitespace-pre-line">{String(i.data.text)}</p>}{i.kind === "stage_changed" && <p className="mt-1">De {tr(String(i.data.from))} para {tr(String(i.data.to))}.</p>}{i.kind === "purchase" && <p className="mt-1">Pedido {String(i.data.order)}.</p>}</li>)}</ul>
    </>
  );
}
