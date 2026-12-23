import type { AssessmentDefinition, Question } from "@/lib/assessment/types";
import type { L } from "./types";

const l = (pt: string, en: string): L => ({ pt, en });
const scale = (id: string, dimension: string, label: L, pt: string[], en: string[]): Question => ({
  id, dimension, label, type: "scale",
  options: pt.map((p, i) => ({ value: i + 1, label: l(p, en[i]) })),
});

export const projectHealthCheck: AssessmentDefinition = {
  key: "project-health-check",
  version: "1.0",
  title: l("Diagnóstico de saúde do projeto", "Project Health Check"),
  description: l(
    "Doze perguntas objetivas sobre governança, cronograma, orçamento, escopo, riscos e realização de valor. O resultado aparece na hora, sem cadastro.",
    "Twelve objective questions on governance, schedule, budget, scope, risk and value realization. You see the result immediately, with no sign-up.",
  ),
  methodology: l(
    "Cada resposta vale de 1 a 5. A média das respostas é convertida para uma escala de 0 a 100 pela fórmula ((média − 1) ÷ 4) × 100. As seis dimensões têm o mesmo peso. Faixas: 0 a 39, crítico; 40 a 59, em risco; 60 a 79, atenção; 80 a 100, saudável.",
    "Each answer is worth 1 to 5. The average is converted to a 0 to 100 scale with ((average − 1) ÷ 4) × 100. The six dimensions carry equal weight. Bands: 0 to 39, critical; 40 to 59, at risk; 60 to 79, attention; 80 to 100, healthy.",
  ),
  limitations: l(
    "Este é um instrumento de autoavaliação: reflete a percepção de quem respondeu, não verifica evidências e não compara o projeto com uma base de mercado. Não substitui uma auditoria ou avaliação independente.",
    "This is a self-assessment: it reflects the respondent's view, does not verify evidence and does not compare the project with a market benchmark. It does not replace an audit or an independent review.",
  ),
  dimensions: [
    { id: "governance", weight: 1, name: l("Governança", "Governance"), description: l("Quem decide, com que frequência e com quais informações.", "Who decides, how often and on what information.") },
    { id: "schedule", weight: 1, name: l("Cronograma", "Schedule"), description: l("Confiabilidade do plano e dos marcos.", "How reliable the plan and milestones are.") },
    { id: "budget", weight: 1, name: l("Orçamento", "Budget"), description: l("Controle do gasto e da previsão até o fim.", "Control of spend and of the forecast to completion.") },
    { id: "scope", weight: 1, name: l("Escopo", "Scope"), description: l("Clareza do que será entregue e controle das mudanças.", "Clarity on what will be delivered and control of changes.") },
    { id: "risk", weight: 1, name: l("Gestão de riscos", "Risk management"), description: l("Antecipação e tratamento do que pode dar errado.", "Anticipating and treating what could go wrong.") },
    { id: "value", weight: 1, name: l("Realização de valor", "Value realization"), description: l("Ligação entre as entregas e o resultado de negócio.", "The link between deliverables and business results.") },
  ],
  questions: [
    scale("gov_sponsor", "governance", l("Como o patrocinador executivo atua no projeto?", "How does the executive sponsor act on the project?"),
      ["Não há patrocinador definido", "Há um nome, mas sem participação", "Participa só quando há crise", "Participa com regularidade e decide", "Decide no prazo e remove obstáculos ativamente"],
      ["There is no named sponsor", "There is a name, but no involvement", "Gets involved only in a crisis", "Is regularly involved and makes decisions", "Decides on time and actively removes obstacles"]),
    scale("gov_decision", "governance", l("Como as decisões importantes são tomadas e registradas?", "How are important decisions made and recorded?"),
      ["Não há fórum nem registro", "São informais e costumam ser revistas", "Há reuniões, mas as decisões atrasam", "Há comitê regular com decisões registradas", "Há alçadas claras, prazos de decisão e acompanhamento"],
      ["No forum and no record", "Informal and often reopened", "Meetings happen, but decisions run late", "A regular committee with recorded decisions", "Clear authority levels, decision deadlines and follow-up"]),
    scale("sch_plan", "schedule", l("Qual é a qualidade do cronograma atual?", "How good is the current schedule?"),
      ["Não existe cronograma", "Existe, mas está desatualizado", "Está atualizado, sem dependências mapeadas", "Tem dependências e caminho crítico", "É atualizado toda semana e usado para decidir"],
      ["There is no schedule", "It exists but is out of date", "Up to date, but dependencies are not mapped", "Has dependencies and a critical path", "Updated every week and used to make decisions"]),
    scale("sch_milestones", "schedule", l("Os últimos marcos foram cumpridos?", "Were the most recent milestones met?"),
      ["Nenhum foi cumprido", "A maioria atrasou mais de um mês", "Cerca de metade atrasou", "Houve atrasos pontuais e recuperados", "Todos foram cumpridos na data prevista"],
      ["None were met", "Most slipped by more than a month", "About half slipped", "A few slipped and were recovered", "All were met on the planned date"]),
    scale("bud_control", "budget", l("Como o gasto é controlado?", "How is spend controlled?"),
      ["Não se sabe quanto foi gasto", "O valor é conhecido com meses de atraso", "Há controle mensal, sem explicar desvios", "Há controle mensal com desvios explicados", "O gasto é comparado ao avanço físico todo mês"],
      ["Nobody knows what has been spent", "The figure is known months late", "Monthly control, but variances go unexplained", "Monthly control with variances explained", "Spend is compared with physical progress every month"]),
    scale("bud_forecast", "budget", l("Existe uma previsão confiável do custo final?", "Is there a reliable forecast of the final cost?"),
      ["Não há previsão", "O custo já superou o aprovado", "A previsão existe, mas muda com frequência", "A previsão é estável e inclui contingência", "A previsão é estável, revisada e aprovada pelo financeiro"],
      ["There is no forecast", "Cost has already exceeded the approved amount", "A forecast exists but changes often", "The forecast is stable and includes contingency", "The forecast is stable, reviewed and approved by finance"]),
    scale("sco_clarity", "scope", l("O escopo está claro para quem entrega e para quem recebe?", "Is the scope clear to those delivering and those receiving it?"),
      ["Não há escopo documentado", "Há um documento que ninguém usa", "Está documentado, com pontos em disputa", "Está documentado e aceito pelas partes", "Tem critérios de aceite para cada entrega"],
      ["There is no documented scope", "There is a document nobody uses", "Documented, with disputed points", "Documented and accepted by all parties", "Has acceptance criteria for each deliverable"]),
    scale("sco_change", "scope", l("O que acontece quando alguém pede uma mudança?", "What happens when someone asks for a change?"),
      ["É incluída sem avaliação", "É discutida, mas o impacto não é medido", "O impacto é medido depois do aceite", "O impacto é medido antes de decidir", "Há processo de aprovação com efeito em prazo e custo"],
      ["It is added with no assessment", "It is discussed, but impact is not measured", "Impact is measured after acceptance", "Impact is measured before deciding", "An approval process that updates time and cost"]),
    scale("ris_register", "risk", l("Como os riscos são acompanhados?", "How are risks tracked?"),
      ["Não são discutidos", "São lembrados quando viram problema", "Há uma lista feita no início", "Há uma lista revisada com responsáveis", "Há revisão periódica, com gatilhos e respostas ativas"],
      ["They are not discussed", "They come up once they are problems", "There is a list made at the start", "A reviewed list with owners", "Periodic review with triggers and active responses"]),
    scale("ris_escalation", "risk", l("As más notícias chegam a tempo a quem decide?", "Does bad news reach decision makers in time?"),
      ["Não chegam", "Chegam quando já não há o que fazer", "Chegam com atraso e suavizadas", "Chegam a tempo na maioria das vezes", "Chegam cedo, com opções de resposta"],
      ["It does not", "It arrives when nothing can be done", "It arrives late and softened", "It arrives in time most of the time", "It arrives early, with response options"]),
    scale("val_case", "value", l("O projeto tem um business case em uso?", "Does the project have a business case in use?"),
      ["Nunca teve", "Foi feito só para aprovar o orçamento", "Existe, mas não foi atualizado", "Está atualizado e é conhecido pela equipe", "É revisado a cada fase e orienta decisões"],
      ["It never had one", "It was made only to get the budget approved", "It exists but has not been updated", "It is up to date and known by the team", "It is reviewed at each phase and guides decisions"]),
    scale("val_benefits", "value", l("Quem responde pelos benefícios depois da entrega?", "Who is accountable for benefits after delivery?"),
      ["Ninguém", "Supõe-se que a equipe do projeto", "Há áreas citadas, sem metas", "Há donos com metas definidas", "Há donos, metas, linha de base e medição prevista"],
      ["No one", "The project team, by assumption", "Areas are mentioned, with no targets", "There are owners with defined targets", "Owners, targets, a baseline and planned measurement"]),
  ],
  rules: [
    { dimension: "governance", maxScore: 39, finding: l("O projeto não tem uma instância que decida no tempo necessário.", "No one is making decisions at the speed the project needs."), action: l("Nomeie um patrocinador com autoridade sobre orçamento e escopo e agende um comitê quinzenal com pauta de decisões, não de status.", "Appoint a sponsor with authority over budget and scope, and schedule a fortnightly committee with an agenda of decisions, not status.") },
    { dimension: "governance", maxScore: 79, finding: l("As decisões acontecem, mas dependem de insistência ou chegam tarde.", "Decisions happen, but only with chasing, or too late."), action: l("Defina alçadas e um prazo máximo para cada decisão pendente. Publique a lista de decisões abertas a cada comitê.", "Define authority levels and a maximum time for each pending decision. Publish the list of open decisions at every committee.") },
    { dimension: "schedule", maxScore: 39, finding: l("O cronograma atual não serve como base para compromissos de data.", "The current schedule cannot support date commitments."), action: l("Congele novas promessas de data. Reconstrua o plano a partir do trabalho restante, com dependências validadas por quem executa.", "Stop making new date promises. Rebuild the plan from the remaining work, with dependencies validated by those doing it.") },
    { dimension: "schedule", maxScore: 79, finding: l("O plano existe, mas perde marcos sem uma análise da causa.", "The plan exists, but milestones slip without a root-cause review."), action: l("Revise o caminho crítico toda semana e registre a causa de cada marco perdido para corrigir a estimativa dos próximos.", "Review the critical path weekly and record the cause of each missed milestone to correct upcoming estimates.") },
    { dimension: "budget", maxScore: 39, finding: l("Não há visibilidade suficiente sobre quanto o projeto vai custar.", "There is not enough visibility on what the project will cost."), action: l("Levante o gasto realizado e os compromissos assumidos em contratos. Estime o custo até o término antes de liberar novas despesas.", "Establish actual spend and contractual commitments. Estimate the cost to complete before releasing new spend.") },
    { dimension: "budget", maxScore: 79, finding: l("O gasto é acompanhado, mas não está ligado ao avanço real.", "Spend is tracked but not tied to real progress."), action: l("Compare, todo mês, o percentual gasto com o percentual concluído e revise a previsão final com o financeiro.", "Each month, compare percentage spent with percentage complete and review the final forecast with finance.") },
    { dimension: "scope", maxScore: 39, finding: l("As partes não concordam sobre o que está sendo entregue.", "The parties do not agree on what is being delivered."), action: l("Liste as entregas com critérios de aceite em um único documento e obtenha o aceite formal de quem recebe.", "List deliverables with acceptance criteria in a single document and get formal acceptance from the receiving side.") },
    { dimension: "scope", maxScore: 79, finding: l("Mudanças entram no projeto sem efeito visível em prazo e custo.", "Changes enter the project with no visible effect on time and cost."), action: l("Exija análise de impacto antes de qualquer aceite e atualize a linha de base a cada mudança aprovada.", "Require impact analysis before any acceptance and update the baseline with every approved change.") },
    { dimension: "risk", maxScore: 39, finding: l("O projeto reage a problemas em vez de antecipá-los.", "The project reacts to problems instead of anticipating them."), action: l("Reúna os responsáveis por duas horas para listar os dez maiores riscos, com dono, resposta e data de revisão.", "Bring those responsible together for two hours to list the ten biggest risks, with owner, response and review date.") },
    { dimension: "risk", maxScore: 79, finding: l("Os riscos são conhecidos, mas o tratamento não é acompanhado.", "Risks are known, but treatment is not followed up."), action: l("Defina gatilhos para os riscos principais e leve ao comitê apenas os que exigem decisão.", "Set triggers for the main risks and take to the committee only those that need a decision.") },
    { dimension: "value", maxScore: 39, finding: l("Não há como demonstrar que o investimento trará retorno.", "There is no way to demonstrate that the investment will pay back."), action: l("Reescreva o business case em uma página: benefício esperado, dono, linha de base e data da primeira medição.", "Rewrite the business case on one page: expected benefit, owner, baseline and date of the first measurement.") },
    { dimension: "value", maxScore: 79, finding: l("Os benefícios foram previstos, mas a medição não está garantida.", "Benefits were planned, but measurement is not assured."), action: l("Atribua cada benefício a um executivo da área usuária e valide a linha de base com o financeiro antes da entrega.", "Assign each benefit to an executive in the user area and validate the baseline with finance before delivery.") },
  ],
  relatedServiceKey: "project-x-ray",
  relatedProductKey: "project-intelligence-report",
};

const ranges = (pairs: [string, string, string][]) => pairs.map(([value, pt, en]) => ({ value, label: l(pt, en) }));

/** Complementary questionnaire completed after purchase of the Project Intelligence Report. */
export const reportIntake: AssessmentDefinition = {
  key: "project-intelligence-intake",
  version: "1.0",
  title: l("Informações complementares do relatório", "Report details"),
  description: l("Dados estruturados para personalizar o seu Project Intelligence Report. Use um codinome para o projeto e não inclua informações confidenciais.", "Structured data to personalize your Project Intelligence Report. Use a code name for the project and do not include confidential information."),
  methodology: l("Os indicadores de prazo e custo são calculados com os números que você informar aqui.", "Schedule and cost indicators are calculated from the figures you provide here."),
  limitations: projectHealthCheck.limitations,
  dimensions: [],
  rules: [],
  questions: [
    { id: "alias", type: "text", maxLength: 60, label: l("Codinome do projeto", "Project code name"), help: l("Aparece na capa do relatório.", "Shown on the report cover.") },
    { id: "project_type", type: "choice", label: l("Tipo de projeto", "Type of project"), options: ranges([
      ["erp", "Implantação de ERP ou sistema de gestão", "ERP or management system implementation"], ["digital", "Transformação digital", "Digital transformation"], ["ai", "Automação ou inteligência artificial", "Automation or artificial intelligence"],
      ["infra", "Infraestrutura ou migração de tecnologia", "Infrastructure or technology migration"], ["process", "Processos ou reorganização", "Process or reorganization"], ["capex", "Obra ou investimento de capital", "Construction or capital project"], ["other", "Outro", "Other"]]) },
    { id: "phase", type: "choice", label: l("Fase atual", "Current phase"), options: ranges([
      ["planning", "Planejamento", "Planning"], ["execution", "Execução", "Execution"], ["testing", "Testes ou homologação", "Testing or acceptance"], ["golive", "Entrada em produção", "Go-live"], ["stabilization", "Estabilização", "Stabilization"]]) },
    { id: "budget_range", type: "choice", label: l("Faixa do orçamento aprovado", "Approved budget range"), options: ranges([
      ["lt500k", "Até R$ 500 mil", "Up to BRL 500k"], ["500k-2m", "R$ 500 mil a R$ 2 milhões", "BRL 500k to 2M"], ["2m-10m", "R$ 2 milhões a R$ 10 milhões", "BRL 2M to 10M"], ["gt10m", "Acima de R$ 10 milhões", "Over BRL 10M"], ["undisclosed", "Prefiro não informar", "Prefer not to say"]]) },
    { id: "planned_months", type: "number", min: 1, max: 120, unit: l("meses", "months"), label: l("Duração total planejada", "Total planned duration") },
    { id: "elapsed_months", type: "number", min: 0, max: 180, unit: l("meses", "months"), label: l("Tempo decorrido desde o início", "Time elapsed since the start") },
    { id: "complete_pct", type: "number", min: 0, max: 100, unit: l("%", "%"), label: l("Quanto do trabalho está concluído?", "How much of the work is complete?"), help: l("Considere entregas aceitas, não horas trabalhadas.", "Count accepted deliverables, not hours worked.") },
    { id: "spent_pct", type: "number", min: 0, max: 300, unit: l("%", "%"), label: l("Quanto do orçamento aprovado já foi gasto?", "How much of the approved budget has been spent?") },
    { id: "has_deadline", type: "boolean", label: l("Existe uma data que não pode ser adiada?", "Is there a date that cannot move?"), help: l("Por exemplo: exigência regulatória, fim de contrato ou virada de sistema.", "For example: a regulatory requirement, contract end or system cutover.") },
    { id: "deadline_months", type: "number", min: 0, max: 60, unit: l("meses", "months"), label: l("Faltam quantos meses para essa data?", "How many months until that date?"), showIf: { question: "has_deadline", op: "eq", value: true } },
    { id: "main_vendor", type: "choice", label: l("Dependência de fornecedores", "Vendor dependency"), options: ranges([
      ["none", "Equipe interna", "In-house team"], ["one", "Um fornecedor principal", "One main vendor"], ["many", "Vários fornecedores com entregas interligadas", "Several vendors with linked deliverables"]]) },
    { id: "concern", type: "choice", label: l("O que mais preocupa hoje?", "What worries you most today?"), options: ranges([
      ["deadline", "Não cumprir o prazo", "Missing the deadline"], ["cost", "Estourar o orçamento", "Exceeding the budget"], ["quality", "Qualidade da entrega", "Quality of delivery"], ["adoption", "A área usuária não adotar a solução", "The business not adopting the solution"], ["return", "Não ter o retorno esperado", "Not getting the expected return"]]) },
  ],
};

export const ASSESSMENTS = [
  { def: projectHealthCheck, kind: "public" as const, slugPt: "diagnostico-de-projetos", slugEn: "project-health-check" },
  { def: reportIntake, kind: "intake" as const, slugPt: "informacoes-do-relatorio", slugEn: "report-details" },
];
