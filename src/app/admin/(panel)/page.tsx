import Link from "next/link";
import { H2, Table, Title } from "@/components/admin/ui";
import { adminPage, brl, tr } from "@/lib/admin-page";
import { cockpit, monthOf, shiftMonth } from "@/lib/cockpit";
import { emailConfig, paymentsEnabled } from "@/lib/env";

const none = "Sem dados";
const Metrics = ({ items }: { items: [string, React.ReactNode, string?][] }) => (
  <dl className="grid border-t border-line sm:grid-cols-2 xl:grid-cols-4">{items.map(([k, v, note]) => <div key={k} className="border-b border-line py-4 pr-5"><dt className="text-slate">{k}</dt><dd className="mt-0.5 text-xl font-bold text-navy tabular-nums">{v ?? none}</dd>{note && <dd className="text-[0.875rem] text-slate">{note}</dd>}</div>)}</dl>
);
const Rank = ({ title, rows, fmt = String }: { title: string; rows: { name: string; value: number }[]; fmt?: (n: number) => string }) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return <section><h3 className="mb-2 font-bold">{title}</h3>{rows.length ? <ul className="grid gap-2">{rows.slice(0, 8).map((r) => <li key={r.name}><span className="flex justify-between gap-3"><span className="truncate">{tr(r.name)}</span><strong className="tabular-nums">{fmt(r.value)}</strong></span><span className="block h-1.5 bg-soft"><span className="block h-full bg-navy" style={{ width: `${(r.value / max) * 100}%` }} /></span></li>)}</ul> : <p className="text-slate">{none}</p>}</section>;
};

export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const me = await adminPage();
  const q = (await searchParams).m ?? "";
  const m = /^20\d\d-(0[1-9]|1[0-2])$/.test(q) ? q : monthOf();
  const c = await cockpit(m);
  const f = c.financial, s = c.commercial, o = c.operational, k = c.marketing;
  const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15`));
  const off = [!paymentsEnabled() && "pagamentos (Stripe)", !emailConfig() && "e-mail (Resend)"].filter(Boolean);
  return (
    <>
      <Title>Cockpit</Title>
      <nav aria-label="Mês" className="-mt-3 mb-6 flex items-center gap-5"><Link className="link" href={`/admin?m=${shiftMonth(m, -1)}`}>Mês anterior</Link><strong>{label}</strong>{m < monthOf() && <Link className="link" href={`/admin?m=${shiftMonth(m, 1)}`}>Próximo mês</Link>}</nav>
      {off.length > 0 && <p className="mb-6 border-y border-amber py-3 font-bold text-amber">Integrações desligadas por falta de credenciais: {off.join(" e ")}. <a className="underline underline-offset-4" href="https://github.com/NicolasCavalcanti/Consulting/blob/main/docs/INTEGRATIONS.md">Ver o passo a passo</a></p>}
      {!me.totpEnabledAt && <p className="mb-6 border-y border-line py-3">Sugestão: hoje, quem abrir a sua caixa de e-mail também entra neste painel. <Link className="link" href="/admin/mfa">Ativar a verificação em duas etapas</Link></p>}
      <section className="on-navy bg-navy p-6 text-white md:p-8"><h2 className="text-white">Margem de contribuição por hora do fundador</h2><p className="mt-1 text-[2.5rem] leading-none font-black tabular-nums">{c.north === null ? none : brl(c.north)}</p><p className="mt-3 text-mist">{c.north === null ? <>Registre suas horas em <Link className="underline" href="/admin/ledger">Horas e receitas</Link> para calcular.</> : `${brl(f.margin)} de margem em ${f.hours.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} horas.`}</p></section>

      <H2>Financeiro</H2>
      <Metrics items={[["Receita líquida", brl(f.net)], ["Produtos digitais", brl(f.digital), f.reversals ? `Reembolsos e disputas: ${brl(f.reversals)}` : undefined], ["Consultoria", brl(f.consulting), "Lançada em Horas e receitas"], ["Receita recorrente", brl(f.recurring)], ["Custos variáveis", brl(f.costs), "Inclua as taxas da Stripe"], ["Margem de contribuição", brl(f.margin)], ["Ticket médio digital", f.ticket === null ? null : brl(f.ticket)], ["Outras moedas", f.foreign.length ? f.foreign.map((x) => brl(x.value, x.name)).join(", ") : "Nenhuma", "Fora da margem em reais"]]} />
      <div className="mt-6 grid gap-8 md:grid-cols-2"><Rank title="Receita por produto" rows={f.byProduct} fmt={(n) => brl(n)} /><Rank title="Horas por atividade" rows={f.hoursBy} fmt={(n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} /></div>

      <H2>Comercial</H2>
      <Metrics items={[["Novos leads", s.leads], ["Briefings", s.briefings, `${s.qualified} de prioridade alta`], ["Pipeline aberto", brl(s.pipeline), `${s.open} ${s.open === 1 ? "oportunidade" : "oportunidades"}`], ["Pipeline ponderado", brl(s.weighted)], ["Ganhas no mês", s.won, brl(s.wonValue)], ["Ticket médio de consultoria", s.wonTicket === null ? null : brl(s.wonTicket)], ["Taxa de ganho", s.winRate === null ? null : `${s.winRate}%`], ["Próximas ações vencidas", s.overdue]]} />
      <div className="mt-6 grid gap-8 md:grid-cols-2"><Rank title="Oportunidades por etapa" rows={s.byStage} /><Rank title="Leads por canal" rows={k.leadChannels} /></div>

      <H2>Operação</H2>
      <Metrics items={[["Entregas", o.delivered, `${o.downloads} downloads`], ["Relatórios com falha", o.jobsFailed, `${o.jobsPending} na fila`], ["Tempo médio até o PDF", o.seconds === null ? null : `${o.seconds} s`], ["Sucesso na geração", o.successRate === null ? null : `${o.successRate}%`], ["E-mails enviados", o.mailsSent, `${o.mailsFailed} com falha`], ["Pedidos de suporte", o.tickets], ["Exceções abertas", <Link key="e" className="link" href="/admin/exceptions">{o.exceptions.reduce((a, e) => a + e.n, 0)}</Link>]]} />

      <H2>Marketing</H2>
      <Table head={["Etapa", "Total no mês", "Sobre as visitas"]} rows={k.funnel.map(([n, v], i) => [n, v, i === 0 || !k.sessions ? "" : `${((v / k.sessions) * 100).toFixed(1).replace(".", ",")}%`])} />
      <div className="mt-6 grid gap-8 md:grid-cols-2"><Rank title="Visitas por canal" rows={k.channels} /><Rank title="Páginas mais vistas" rows={k.pages.map((p) => ({ name: p.path ?? "", value: p.n }))} /><Rank title="Diagnósticos por canal" rows={k.assessmentChannels} /><Rank title="Receita digital por canal" rows={k.revenueChannels} fmt={(n) => brl(n)} /></div>
    </>
  );
}
