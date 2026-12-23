import path from "node:path";
import { Document, Font, Image, Page, Path, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { CLASS_LABEL } from "@/content/ui";
import type { ReportModel } from "./analyze";

const C = { navy: "#02294F", red: "#A21019", ink: "#23292C", cream: "#FBF7F2", slate: "#526777", line: "#DCD4CB", soft: "#E8EEF3", green: "#21624D", amber: "#875412" };
const CLASS_COLOR = { critical: C.red, at_risk: C.amber, attention: C.navy, healthy: C.green };

let ready = false;
function fonts() {
  if (ready) return;
  const dir = path.join(process.cwd(), "src/assets/fonts");
  Font.register({ family: "Lato", fonts: [400, 700, 900].map((w) => ({ src: path.join(dir, `lato-latin-${w}-normal.woff`), fontWeight: w })) });
  Font.registerHyphenationCallback((w) => [w]);
  ready = true;
}
const img = (n: string) => path.join(process.cwd(), "public/brand", n);

const s = StyleSheet.create({
  page: { fontFamily: "Lato", fontSize: 10, lineHeight: 1.5, color: C.ink, backgroundColor: "#fff", paddingTop: 64, paddingBottom: 56, paddingHorizontal: 48 },
  cover: { fontFamily: "Lato", backgroundColor: C.cream, padding: 0, color: C.ink },
  head: { position: "absolute", top: 28, left: 48, right: 48, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: C.slate },
  foot: { position: "absolute", top: 795, lineHeight: 1, left: 48, right: 48, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: C.slate, borderTopWidth: 0.5, borderTopColor: C.line, paddingTop: 7 },
  h1: { fontSize: 21, fontWeight: 900, color: C.navy, lineHeight: 1.15, marginBottom: 12 },
  h2: { fontSize: 12.5, fontWeight: 700, color: C.navy, lineHeight: 1.25, marginTop: 16, marginBottom: 6 },
  p: { marginBottom: 8 },
  muted: { color: C.slate },
  row: { flexDirection: "row" },
  rule: { borderTopWidth: 0.75, borderTopColor: C.line },
});

const T = {
  pt: {
    doc: "Relatório de inteligência de projeto", conf: "Uso exclusivo do comprador", order: "Pedido", date: "Emitido em", auto: "Análise automatizada, baseada nos dados fornecidos pelo comprador.",
    summary: "Resumo executivo", overall: "Pontuação geral", weakest: "Onde agir primeiro", indic: "Indicadores calculados", sched: "Índice de prazo", cost: "Índice de custo", projM: "Duração projetada", projC: "Custo projetado",
    months: "meses", ofBudget: "do orçamento", na: "Não calculado", input: "Informações fornecidas", dims: "Avaliação por dimensão", level: "Nível", now: "Situação informada", next: "Onde chegar", top: "Nível máximo da escala. Mantenha a prática.",
    rec: "Recomendação", risks: "Fragilidades e riscos", weakness: "Fragilidades identificadas", ctx: "Riscos associados ao tipo de projeto", ctxNote: "Riscos comuns a projetos deste tipo. Verifique se se aplicam ao seu caso.", prio: "Priorização de ações",
    prioNote: "A ordem considera a distância de cada dimensão até 100 pontos e soma pontos quando há sinais adicionais: sua principal preocupação (15), índice de prazo ou custo abaixo de 0,90 (10), data fixa em risco (10) e vários fornecedores interligados (5).",
    area: "Dimensão", scoreH: "Pontuação", pts: "Prioridade", plan: "Plano de ação", d30: "Primeiros 30 dias", d60: "De 31 a 60 dias", d90: "De 61 a 90 dias", method: "Metodologia e limitações", how: "Como a pontuação é calculada", howInd: "Como os indicadores são calculados",
    ind: ["Índice de prazo: percentual concluído dividido pelo percentual de tempo decorrido. Abaixo de 1,00, o projeto avança mais devagar que o planejado.", "Índice de custo: percentual concluído dividido pelo percentual do orçamento gasto. Abaixo de 1,00, o projeto gasta mais do que avança.", "Projeções: extrapolação linear do ritmo observado até hoje. Só são calculadas a partir de 10% de conclusão. São referência para discussão, não previsão."],
    limit: "Limitações", limit2: "Os números não foram auditados. As recomendações são regras gerais aplicadas às respostas e não consideram contratos, documentos ou entrevistas. Não há garantia de resultado.", nextT: "Quando buscar uma avaliação independente", nextP: "Se a pontuação geral ficou abaixo de 60, ou se há uma data que não pode ser adiada, vale confirmar o diagnóstico com evidências. O Project X-Ray faz essa verificação com documentos, entrevistas e um plano de recuperação. Conheça em www.cavalcanticonsulting.com/solucoes.",
    none: "Nenhuma dimensão ficou abaixo de 80 pontos. O foco deve ser manter as práticas atuais.",
  },
  en: {
    doc: "Project intelligence report", conf: "For the buyer's use only", order: "Order", date: "Issued on", auto: "Automated analysis based on the data provided by the buyer.",
    summary: "Executive summary", overall: "Overall score", weakest: "Where to act first", indic: "Calculated indicators", sched: "Schedule index", cost: "Cost index", projM: "Projected duration", projC: "Projected cost",
    months: "months", ofBudget: "of budget", na: "Not calculated", input: "Information provided", dims: "Assessment by dimension", level: "Level", now: "Reported situation", next: "Target", top: "Top of the scale. Keep the practice.",
    rec: "Recommendation", risks: "Weaknesses and risks", weakness: "Weaknesses identified", ctx: "Risks associated with the project type", ctxNote: "Risks common to projects of this type. Check whether they apply to your case.", prio: "Action priorities",
    prioNote: "The order considers how far each dimension is from 100 points and adds points when there are further signals: your main concern (15), a schedule or cost index below 0.90 (10), a fixed date at risk (10) and several linked vendors (5).",
    area: "Dimension", scoreH: "Score", pts: "Priority", plan: "Action plan", d30: "First 30 days", d60: "Days 31 to 60", d90: "Days 61 to 90", method: "Methodology and limitations", how: "How the score is calculated", howInd: "How the indicators are calculated",
    ind: ["Schedule index: percentage complete divided by percentage of time elapsed. Below 1.00, the project is progressing slower than planned.", "Cost index: percentage complete divided by percentage of budget spent. Below 1.00, the project is spending more than it progresses.", "Projections: a linear extrapolation of the pace so far. They are calculated only from 10% completion. They support discussion and are not a forecast."],
    limit: "Limitations", limit2: "The figures were not audited. Recommendations are general rules applied to the answers and do not consider contracts, documents or interviews. No result is guaranteed.", nextT: "When to seek an independent review", nextP: "If the overall score is below 60, or there is a date that cannot move, it is worth confirming the diagnosis with evidence. Project X-Ray does so with documents, interviews and a recovery plan. See www.cavalcanticonsulting.com/en/solutions.",
    none: "No dimension scored below 80. The focus should be on keeping current practices.",
  },
};

const Bar = ({ v, color, w = 200 }: { v: number; color: string; w?: number }) => (
  <Svg width={w} height={7}><Path d={`M0 0H${w}V7H0Z`} fill={C.soft} /><Path d={`M0 0H${Math.max(1, (v / 100) * w)}V7H0Z`} fill={color} /></Svg>
);

const Frame = ({ alias, note, children }: { alias: string; note: string; children: React.ReactNode }) => (
  <Page size="A4" style={s.page}>
    <View style={s.head} fixed><Text>CAVALCANTI CONSULTING</Text><Text>{alias}</Text></View>
    {children}
    <View style={s.foot} fixed><Text>{note}</Text><Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} /></View>
  </Page>
);
export type PdfMeta = { orderNumber: string; date: string; productVersion: string };

function Report({ m, meta }: { m: ReportModel; meta: PdfMeta }) {
  const t = T[m.locale];
  const cls = CLASS_LABEL[m.locale];
  const num = (n: number, d = 2) => n.toLocaleString(m.locale === "pt" ? "pt-BR" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const i = m.indicators;
  const kpis: [string, string, boolean][] = [
    [t.sched, i.scheduleIndex === null ? t.na : num(i.scheduleIndex), i.scheduleIndex !== null && i.scheduleIndex < 0.9],
    [t.cost, i.costIndex === null ? t.na : num(i.costIndex), i.costIndex !== null && i.costIndex < 0.9],
    [t.projM, i.projectedMonths === null ? t.na : `${num(i.projectedMonths, 1)} ${t.months}`, i.projectedMonths !== null && i.projectedMonths > i.planned * 1.1],
    [t.projC, i.projectedCostPct === null ? t.na : `${i.projectedCostPct}% ${t.ofBudget}`, i.projectedCostPct !== null && i.projectedCostPct > 110],
  ];
  const top = m.ranked.slice(0, 3);
  const weak = m.dimensions.filter((d) => d.finding).sort((a, b) => a.score - b.score);
  const pt = m.locale === "pt";
  const sentence = pt
    ? `${m.alias}: o projeto obteve ${m.score} de 100 pontos, na faixa "${cls[m.classification].toLowerCase()}". As áreas que pedem atenção primeiro são ${top.map((x) => x.name.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " e $1")}.`
    : `Project ${m.alias} scored ${m.score} out of 100, in the "${cls[m.classification].toLowerCase()}" band. The areas to address first are ${top.map((x) => x.name.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " and $1")}.`;
  const pace = i.scheduleIndex === null ? null : pt
    ? `Com ${num(i.elapsed, 0)} de ${num(i.planned, 0)} meses decorridos, o esperado seria ter ${i.expected}% do trabalho concluído. O informado é ${num(i.complete, 0)}%, com ${num(i.spent, 0)}% do orçamento gasto.`
    : `With ${num(i.elapsed, 0)} of ${num(i.planned, 0)} months elapsed, about ${i.expected}% of the work would be expected to be complete. The reported figure is ${num(i.complete, 0)}%, with ${num(i.spent, 0)}% of the budget spent.`;
  const dl = i.deadline === null || i.remaining === null || i.deadlineGap === null ? null : i.deadlineGap > 0
    ? (pt ? `No ritmo atual, faltariam ${num(i.remaining, 1)} meses de trabalho para uma data fixa a ${num(i.deadline, 0)} meses. A diferença de ${num(i.deadlineGap, 1)} meses precisa de decisão sobre escopo ou capacidade.` : `At the current pace, ${num(i.remaining, 1)} months of work remain against a fixed date ${num(i.deadline, 0)} months away. The ${num(i.deadlineGap, 1)}-month gap needs a decision on scope or capacity.`)
    : (pt ? `No ritmo atual, o trabalho restante (${num(i.remaining, 1)} meses) cabe antes da data fixa, a ${num(i.deadline, 0)} meses.` : `At the current pace, the remaining work (${num(i.remaining, 1)} months) fits before the fixed date, ${num(i.deadline, 0)} months away.`);

  return (
    <Document title={`Project Intelligence Report | ${m.alias}`} author="Cavalcanti Consulting" subject={t.auto} language={pt ? "pt-BR" : "en"}>
      <Page size="A4" style={s.cover}>
        <View style={{ backgroundColor: C.navy, height: 330, padding: 48, justifyContent: "flex-end" }}>
          <Svg style={{ position: "absolute", top: 0, right: 0 }} width={360} height={330} viewBox="0 0 360 330">
            <Path d="M20 250 L200 90 L380 250 L380 210 L200 50 L20 210 Z" fill="#0D3A65" /><Path d="M20 330 L200 170 L380 330 L380 290 L200 130 L20 290 Z" fill="#0D3A65" />
          </Svg>
          <Text style={{ fontSize: 34, fontWeight: 900, color: "#fff", lineHeight: 1.08, width: 330 }}>Project Intelligence Report</Text>
          <Text style={{ color: "#DCE6EF", fontSize: 12, marginTop: 12 }}>{t.doc}</Text>
        </View>
        <View style={{ height: 4, backgroundColor: C.red }} />
        <View style={{ padding: 48 }}>
          <Text style={{ fontSize: 24, fontWeight: 900, color: C.navy, lineHeight: 1.2 }}>{m.alias}</Text>
          <View style={{ marginTop: 26, fontSize: 10.5, lineHeight: 1.7 }}>
            <Text>{t.order}: {meta.orderNumber}</Text><Text>{t.date}: {meta.date}</Text>
            <Text>{pt ? "Versão do produto" : "Product version"}: {meta.productVersion}</Text><Text>{pt ? "Metodologia" : "Methodology"}: {m.methodologyVersion}</Text>
          </View>
          <Text style={{ marginTop: 26, color: C.slate, fontSize: 10 }}>{t.auto} {t.conf}.</Text>
        </View>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt prop */}
        <Image src={img("logo-horizontal.png")} style={{ position: "absolute", bottom: 48, left: 48, width: 190 }} />
      </Page>

      <Frame alias={m.alias} note={t.auto}>
        <Text style={s.h1}>{t.summary}</Text>
        <View style={[s.row, { alignItems: "center", marginBottom: 14 }]}>
          <View style={{ width: 150 }}>
            <Text style={{ fontSize: 54, fontWeight: 900, color: CLASS_COLOR[m.classification], lineHeight: 1 }}>{m.score}</Text>
            <Text style={{ fontWeight: 700, color: CLASS_COLOR[m.classification], fontSize: 12 }}>{cls[m.classification]}</Text>
            <Text style={[s.muted, { fontSize: 8.5 }]}>{t.overall}, {pt ? "0 a 100" : "0 to 100"}</Text>
          </View>
          <View style={{ flex: 1 }}>
            {m.dimensions.map((d) => (
              <View key={d.id} style={[s.row, { alignItems: "center", marginBottom: 4 }]}>
                <Text style={{ width: 104, fontSize: 9 }}>{d.name}</Text><Bar v={d.score} color={CLASS_COLOR[d.classification]} w={165} /><Text style={{ width: 30, textAlign: "right", fontWeight: 700, fontSize: 9 }}>{d.score}</Text>
              </View>
            ))}
          </View>
        </View>
        <Text style={s.p}>{sentence}</Text>
        {pace && <Text style={s.p}>{pace}</Text>}
        {dl && <Text style={s.p}>{dl}</Text>}
        <Text style={s.h2}>{t.indic}</Text>
        <View style={[s.row, s.rule, { paddingTop: 10 }]}>
          {kpis.map(([k, v, bad]) => <View key={k} style={{ flex: 1, paddingRight: 8 }}><Text style={[s.muted, { fontSize: 8.5 }]}>{k}</Text><Text style={{ fontSize: 13, fontWeight: 900, color: bad ? C.red : C.navy }}>{v}</Text></View>)}
        </View>
        <Text style={s.h2}>{t.weakest}</Text>
        {top.map((r) => <View key={r.id} style={[s.row, s.rule, { paddingVertical: 7 }]} wrap={false}><Text style={{ width: 24, fontWeight: 900, color: C.red }}>{r.rank}</Text><Text style={{ width: 118, fontWeight: 700, color: C.navy }}>{r.name}</Text><Text style={{ flex: 1 }}>{r.plan.d30[m.locale]}</Text></View>)}
      </Frame>

      <Frame alias={m.alias} note={t.auto}>
        <Text style={s.h1}>{t.input}</Text>
        {m.provided.map((r) => <View key={r.label} style={[s.row, s.rule, { paddingVertical: 6 }]} wrap={false}><Text style={[s.muted, { width: 235, paddingRight: 12 }]}>{r.label}</Text><Text style={{ flex: 1, fontWeight: 700 }}>{r.value}</Text></View>)}
      </Frame>

      <Frame alias={m.alias} note={t.auto}>
        <Text style={s.h1}>{t.dims}</Text>
        {m.dimensions.map((d) => (
          <View key={d.id} style={{ marginBottom: 14 }} wrap={false}>
            <View style={[s.row, s.rule, { paddingTop: 9, justifyContent: "space-between", alignItems: "flex-end" }]}>
              <Text style={{ fontSize: 13, fontWeight: 900, color: C.navy }}>{d.name}</Text>
              <Text style={{ fontWeight: 700, color: CLASS_COLOR[d.classification] }}>{d.score} · {cls[d.classification]}</Text>
            </View>
            <Text style={[s.muted, { marginTop: 4, marginBottom: 7 }]}>{d.why}</Text>
            {d.items.map((q) => (
              <View key={q.question} style={{ marginBottom: 6 }}>
                <Text style={{ fontWeight: 700 }}>{q.question}</Text>
                <Text>{t.now} ({t.level.toLowerCase()} {q.value} {pt ? "de" : "of"} 5): {q.answer}.</Text>
                <Text style={s.muted}>{q.target ? `${t.next}: ${q.target}.` : t.top}</Text>
              </View>
            ))}
            {d.action && <Text><Text style={{ fontWeight: 700, color: C.navy }}>{t.rec}: </Text>{d.action}</Text>}
          </View>
        ))}
      </Frame>

      <Frame alias={m.alias} note={t.auto}>
        <Text style={s.h1}>{t.risks}</Text>
        <Text style={s.h2}>{t.weakness}</Text>
        {weak.length ? weak.map((d) => <View key={d.id} style={[s.row, s.rule, { paddingVertical: 7 }]} wrap={false}><Text style={{ width: 118, fontWeight: 700, color: CLASS_COLOR[d.classification] }}>{d.name} ({d.score})</Text><Text style={{ flex: 1 }}>{d.finding}</Text></View>) : <Text>{t.none}</Text>}
        <Text style={s.h2}>{t.ctx}</Text><Text style={[s.muted, s.p]}>{t.ctxNote}</Text>
        {m.contextRisks.map((r) => <Text key={r} style={[s.rule, { paddingVertical: 7 }]}>{r}</Text>)}
        <Text style={s.h2}>{t.prio}</Text>
        <View style={[s.row, { fontSize: 8.5, color: C.slate, paddingBottom: 4 }]}><Text style={{ width: 24 }}> </Text><Text style={{ flex: 1 }}>{t.area}</Text><Text style={{ width: 90 }}>{t.scoreH}</Text><Text style={{ width: 60, textAlign: "right" }}>{t.pts}</Text></View>
        {m.ranked.map((r) => <View key={r.id} style={[s.row, s.rule, { paddingVertical: 5 }]} wrap={false}><Text style={{ width: 24, fontWeight: 900, color: C.red }}>{r.rank}</Text><Text style={{ flex: 1, fontWeight: 700 }}>{r.name}</Text><Text style={{ width: 90 }}>{r.score} · {cls[r.classification]}</Text><Text style={{ width: 60, textAlign: "right", fontWeight: 700 }}>{r.points}</Text></View>)}
        <Text style={[s.muted, { marginTop: 8, fontSize: 8.5 }]}>{t.prioNote}</Text>
      </Frame>

      <Frame alias={m.alias} note={t.auto}>
        <Text style={s.h1}>{t.plan}</Text>
        {m.plan.map((h) => (
          <View key={h.horizon} style={{ marginBottom: 12 }}>
            <Text style={{ backgroundColor: C.navy, color: "#fff", fontWeight: 700, paddingVertical: 5, paddingHorizontal: 10 }} minPresenceAhead={60}>{t[h.horizon]}</Text>
            {h.items.map((x) => <View key={x.area} style={[s.row, { paddingVertical: 7, borderBottomWidth: 0.75, borderBottomColor: C.line }]} wrap={false}><Text style={{ width: 128, fontWeight: 700, color: C.navy, paddingLeft: 10 }}>{x.area}</Text><Text style={{ flex: 1 }}>{x.text}</Text></View>)}
          </View>
        ))}
      </Frame>

      <Frame alias={m.alias} note={t.auto}>
        <Text style={s.h1}>{t.method}</Text>
        <Text style={s.h2}>{t.how}</Text><Text style={s.p}>{m.methodology}</Text>
        <Text style={s.h2}>{t.howInd}</Text>{t.ind.map((x) => <Text key={x} style={s.p}>{x}</Text>)}
        <Text style={s.h2}>{t.limit}</Text><Text style={s.p}>{m.limitations}</Text><Text style={s.p}>{t.limit2}</Text>
        <Text style={s.h2}>{t.nextT}</Text><Text style={s.p}>{t.nextP}</Text>
      </Frame>
    </Document>
  );
}

export async function renderReport(m: ReportModel, meta: PdfMeta): Promise<Buffer> {
  fonts();
  const buf = await renderToBuffer(<Report m={m} meta={meta} />);
  const pages = (buf.toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length;
  if (buf.subarray(0, 5).toString() !== "%PDF-" || !buf.subarray(-32).toString("latin1").includes("%%EOF") || pages < 7) throw new Error(`PDF inválido (${pages} páginas).`);
  return buf;
}
