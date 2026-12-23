import { desc } from "drizzle-orm";
import { addLedger, addTime } from "@/app/actions/admin";
import { Check, Field, H2, Table, Title } from "@/components/admin/ui";
import { SaveForm } from "@/components/admin/save-form";
import { db, ledgerEntries, timeEntries } from "@/db";
import { adminPage, brl, day, tr } from "@/lib/admin-page";

export default async function Page() {
  await adminPage();
  const [t, l] = await Promise.all([db.select().from(timeEntries).orderBy(desc(timeEntries.day), desc(timeEntries.createdAt)).limit(60), db.select().from(ledgerEntries).orderBy(desc(ledgerEntries.day), desc(ledgerEntries.createdAt)).limit(60)]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return (
    <>
      <Title note="Estes lançamentos alimentam a margem por hora do cockpit. Vendas pela loja entram sozinhas: lance aqui só a consultoria faturada fora do site e os custos variáveis. Para corrigir, lance o valor de volta no outro tipo.">Horas e receitas</Title>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="panel"><h2 className="mb-4 text-xl font-bold">Lançar horas</h2><SaveForm action={addTime} label="Lançar horas"><div className="grid gap-5 sm:grid-cols-3"><Field name="day" label="Data" type="date" value={today} required /><Field name="hours" label="Horas" required hint="Exemplo: 2,5" /><Field name="activity" label="Atividade" options={timeEntries.activity.enumValues.map((a) => [a, tr(a)])} /></div><Field name="note" label="Observação" /></SaveForm></section>
        <section className="panel"><h2 className="mb-4 text-xl font-bold">Lançar receita ou custo</h2><SaveForm action={addLedger} label="Lançar valor"><div className="grid gap-5 sm:grid-cols-3"><div className="contents"><Field name="day" label="Data" type="date" value={today} required /></div><Field name="kind" label="Tipo" options={ledgerEntries.kind.enumValues.map((a) => [a, tr(a)])} /><Field name="amount" label="Valor (R$)" required /></div><Field name="description" label="Descrição" required /><Check name="recurring" label="Receita recorrente" /></SaveForm></section>
      </div>
      <H2>Últimas horas</H2><Table head={["Data", "Horas", "Atividade", "Observação"]} rows={t.map((x) => [day(x.day), (x.minutes / 60).toLocaleString("pt-BR", { maximumFractionDigits: 2 }), tr(x.activity), x.note ?? ""])} />
      <H2>Últimos valores</H2><Table head={["Data", "Tipo", "Valor", "Descrição"]} rows={l.map((x) => [day(x.day), `${tr(x.kind)}${x.recurring ? ", recorrente" : ""}`, brl(x.amountCents, x.currency), x.description])} />
    </>
  );
}
