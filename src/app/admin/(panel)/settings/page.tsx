import { saveSettings } from "@/app/actions/admin";
import { Check, Field, Hidden, Title } from "@/components/admin/ui";
import { SaveForm } from "@/components/admin/save-form";
import { db, products, services } from "@/db";
import { adminPage } from "@/lib/admin-page";
import { cronSecret, emailConfig, gtmId, paymentsEnabled } from "@/lib/env";
import { getSetting, type FounderEntry } from "@/lib/settings";

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const Box = ({ title, k, children, open }: { title: string; k: string; children: React.ReactNode; open?: boolean }) => <details className="panel mb-5" open={open} id={k}><summary className="text-xl font-bold text-navy">{title}</summary><div className="mt-5"><SaveForm action={saveSettings}><Hidden v={{ key: k }} />{children}</SaveForm></div></details>;
const lines = (e: FounderEntry[]) => e.map((x) => [x.period, x.title.pt, x.title.en, x.org, x.text.pt, x.text.en].join(" | ")).join("\n");

export default async function Page() {
  await adminPage();
  const [c, s, b, f, u, sv, pr] = await Promise.all([getSetting("company"), getSetting("scoring"), getSetting("booking"), getSetting("founder"), getSetting("upsell"), db.select({ key: services.key, c: services.content }).from(services), db.select({ key: products.key, c: products.content }).from(products)]);
  const offers = [...pr, ...sv].map((x) => [x.key, x.c.pt.name] as [string, string]);
  const entry = "Uma por linha: período | cargo em português | cargo em inglês | empresa | texto em português | texto em inglês";
  return (
    <>
      <Title>Configurações</Title>
      <section className="panel mb-5"><h2 className="mb-3 text-xl font-bold">Integrações</h2><ul className="grid gap-1.5">{([["Pagamentos (Stripe)", paymentsEnabled()], ["E-mail (Resend)", Boolean(emailConfig())], ["Rotinas automáticas (CRON_SECRET)", Boolean(cronSecret())], ["Google Tag Manager, opcional", Boolean(gtmId())]] as [string, boolean][]).map(([n, on]) => <li key={n}><strong>{n}:</strong> <span className={on ? "text-green" : "text-amber"}>{on ? "configurado" : "desligado"}</span></li>)}</ul><p className="mt-3 text-slate">As credenciais ficam no provedor de hospedagem e nunca aparecem aqui.</p></section>
      <Box title="Perfil do fundador e currículo" k="founder" open>
        <Check name="openToWork" label="Aberto a oportunidades profissionais" on={f.openToWork} />
        <div className="grid gap-5 md:grid-cols-2"><Field name="bioPt" label="Biografia em português" value={f.bio.pt} rows={6} /><Field name="bioEn" label="Biografia em inglês" value={f.bio.en} rows={6} /></div>
        <Field name="experience" label="Experiência" value={lines(f.experience)} rows={5} hint={entry} /><Field name="education" label="Formação" value={lines(f.education)} rows={3} hint="Mesmo formato, com o curso no lugar do cargo e a instituição no lugar da empresa." />
        <div className="grid gap-5 md:grid-cols-3"><Field name="certifications" label="Certificações" value={f.certifications.join("\n")} rows={4} hint="Uma por linha." /><Field name="technologies" label="Tecnologias" value={f.technologies.join("\n")} rows={4} hint="Uma por linha." /><Field name="languages" label="Idiomas" value={f.languages.map((l) => `${l.pt} | ${l.en}`).join("\n")} rows={4} hint="Português | Inglês, um por linha." /></div>
        <div className="grid gap-5 md:grid-cols-2">{([["cvPt", "Currículo em português", f.cvPtFileId], ["cvEn", "Currículo em inglês", f.cvEnFileId]] as const).map(([k, l, id]) => <div key={k} className="grid content-start gap-3"><Field name={k} label={l} type="file" accept=".pdf" hint={id ? "Já existe um arquivo publicado. Enviar outro substitui." : "PDF. Fica público na página de experiência."} />{id && <Check name={`${k}.remove`} label="Retirar o arquivo atual" />}</div>)}</div>
        <Field name="photoUrl" label="Foto" value={f.photoUrl} hint="Caminho de um arquivo na pasta public, como /brand/nicolas.jpg." />
      </Box>
      <Box title="Dados da empresa" k="company"><p>Aparecem no rodapé, nos textos legais e nos dados estruturados do Google.</p><div className="grid gap-5 md:grid-cols-2"><Field name="legalName" label="Razão social" value={c.legalName} /><Field name="taxId" label="CNPJ" value={c.taxId} /><Field name="address" label="Endereço" value={c.address} /><Field name="email" label="E-mail público" value={c.email} type="email" required /><Field name="linkedin" label="LinkedIn" value={c.linkedin} /></div></Box>
      <Box title="Agenda" k="booking">
        <Check name="enabled" label="Agenda ligada" on={b.enabled} /><Check name="qualifiedOnly" label="Oferecer horário apenas a leads de prioridade alta" on={b.qualifiedOnly} />
        <Field name="meetingUrl" label="Link fixo da reunião" value={b.meetingUrl} hint="Google Meet, Teams ou Zoom. Vazio: você envia o link depois." />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><Field name="timezone" label="Fuso" value={b.timezone} /><Field name="durationMin" label="Duração (min)" type="number" value={b.durationMin} /><Field name="bufferMin" label="Intervalo (min)" type="number" value={b.bufferMin} /><Field name="maxPerDay" label="Máximo por dia" type="number" value={b.maxPerDay} /><Field name="minNoticeHours" label="Antecedência mínima (h)" type="number" value={b.minNoticeHours} /><Field name="horizonDays" label="Dias à frente" type="number" value={b.horizonDays} /></div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{DAYS.map((d, i) => <Field key={d} name={`day${i}`} label={d} value={(b.weekly[i] ?? []).map((r) => r.join("-")).join(", ")} hint={i === 0 ? "Exemplo: 09:00-12:00, 14:00-17:00" : undefined} />)}</div>
        <Field name="blockedDates" label="Datas bloqueadas" value={b.blockedDates.join("\n")} rows={3} hint="Formato 2027-01-31, uma por linha." />
      </Box>
      <Box title="Pontuação de leads" k="scoring"><p>Os quatro pesos precisam somar 100.</p><div className="grid gap-5 sm:grid-cols-3"><Field name="investment" label="Investimento" type="number" value={s.investment} /><Field name="urgency" label="Urgência" type="number" value={s.urgency} /><Field name="authority" label="Autoridade" type="number" value={s.authority} /><Field name="intent" label="Intenção" type="number" value={s.intent} /><Field name="high" label="Prioridade alta a partir de" type="number" value={s.high} /><Field name="qualifying" label="A qualificar a partir de" type="number" value={s.qualifying} /></div></Box>
      <Box title="Próxima oferta sugerida" k="upsell"><p>O que o site recomenda depois de cada produto ou serviço.</p><div className="grid gap-5 md:grid-cols-2">{Object.keys(u).map((k) => <Field key={k} name={k} label={`Depois de ${offers.find(([o]) => o === k)?.[1] ?? "Project Health Check"}`} value={u[k]} options={offers} />)}</div></Box>
    </>
  );
}
