import type { SettingsShape } from "./settings";
import type { L } from "@/content/types";

const o = (value: string, pt: string, en: string, points: number | null) => ({ value, label: { pt, en } as L, points });

/** `points` is the share (0 to 1) of the criterion's weight; null = informative answer that does not score. */
export const LEAD_OPTIONS = {
  investment: [
    o("lt15k", "Até R$ 15 mil", "Up to BRL 15k", 0.2), o("15k-50k", "R$ 15 mil a R$ 50 mil", "BRL 15k to 50k", 0.6),
    o("50k-150k", "R$ 50 mil a R$ 150 mil", "BRL 50k to 150k", 0.9), o("gt150k", "Acima de R$ 150 mil", "Over BRL 150k", 1),
    o("unknown", "Ainda não definido", "Not defined yet", null),
  ],
  urgency: [
    o("now", "Imediata: precisamos começar agora", "Immediate: we need to start now", 1), o("30d", "Nos próximos 30 dias", "Within 30 days", 0.8),
    o("90d", "Neste trimestre", "This quarter", 0.5), o("later", "Sem data definida", "No date yet", 0.15),
  ],
  role: [
    o("c-level", "Sócio, presidente ou diretoria executiva", "Owner, CEO or C-level", 1), o("director", "Diretoria ou superintendência", "Director or VP", 0.85),
    o("head", "Gerência ou head de PMO", "Manager or head of PMO", 0.6), o("specialist", "Coordenação ou especialista", "Coordinator or specialist", 0.3),
    o("other", "Outro", "Other", null),
  ],
  size: [
    o("lt50", "Até 50 pessoas", "Up to 50 people", null), o("50-249", "50 a 249", "50 to 249", null), o("250-999", "250 a 999", "250 to 999", null),
    o("1000-4999", "1.000 a 4.999", "1,000 to 4,999", null), o("gt5000", "5.000 ou mais", "5,000 or more", null),
  ],
  segment: [
    o("industry", "Indústria", "Manufacturing", null), o("finance", "Serviços financeiros", "Financial services", null), o("energy", "Energia e infraestrutura", "Energy and infrastructure", null),
    o("health", "Saúde", "Healthcare", null), o("retail", "Varejo e consumo", "Retail and consumer", null), o("tech", "Tecnologia e telecom", "Technology and telecom", null),
    o("public", "Setor público", "Public sector", null), o("services", "Serviços", "Services", null), o("other", "Outro", "Other", null),
  ],
  problem: [
    o("project_risk", "Meus projetos estão em risco", "My projects are at risk", null), o("roi", "Não consigo mensurar o retorno", "I cannot measure the return", null),
    o("pmo", "Preciso estruturar meu PMO", "I need to structure my PMO", null), o("ai", "Não sei onde investir em IA", "I do not know where to invest in AI", null),
    o("investment", "Preciso avaliar um investimento", "I need to assess an investment", null), o("oversight", "Preciso de supervisão independente", "I need independent oversight", null),
    o("other", "Outra necessidade", "Something else", null),
  ],
} as const;
export type LeadField = keyof typeof LEAD_OPTIONS;
export const optionLabel = (field: LeadField, value: string | undefined, locale: "pt" | "en") =>
  LEAD_OPTIONS[field].find((x) => x.value === value)?.label[locale];

export const PROBLEM_TO_SERVICE: Record<string, string> = {
  project_risk: "project-x-ray", roi: "value-blueprint", pmo: "pmo-blueprint", ai: "ai-opportunity-scan", investment: "investment-gate", oversight: "executive-assurance",
};

export type LeadInput = {
  name: string; company: string; email: string; role?: string; segment?: string; size?: string; problem: string;
  description: string; goal: string; urgency?: string; investment?: string; serviceKey?: string;
};

/**
 * RF-027. The score is normalised over what is known. Missing criteria never count as zero:
 * they lower `completeness` and mark the lead as partially qualified.
 */
export function scoreLead(i: LeadInput, w: SettingsShape["scoring"]) {
  const pts = (f: "investment" | "urgency" | "role", v?: string) => (LEAD_OPTIONS[f].find((x) => x.value === v)?.points ?? null) as number | null;
  const criteria = [
    { key: "investment", weight: w.investment, share: pts("investment", i.investment) },
    { key: "urgency", weight: w.urgency, share: pts("urgency", i.urgency) },
    { key: "authority", weight: w.authority, share: pts("role", i.role) },
    // A named service is a stronger signal than an open question.
    { key: "intent", weight: w.intent, share: i.serviceKey ? 1 : i.problem !== "other" ? 0.6 : 0.3 },
  ];
  const known = criteria.filter((c) => c.share !== null);
  const max = known.reduce((s, c) => s + c.weight, 0);
  const total = criteria.reduce((s, c) => s + c.weight, 0);
  const score = max ? Math.round((known.reduce((s, c) => s + c.weight * c.share!, 0) / max) * 100) : null;
  const missing = criteria.filter((c) => c.share === null).map((c) => c.key);
  const priority = missing.length || score === null ? ("partial" as const) : score >= w.high ? ("high" as const) : score >= w.qualifying ? ("qualifying" as const) : ("low" as const);
  return { score, missing, priority, completeness: total ? Math.round((max / total) * 100) : 0 };
}

export function recommendService(i: Pick<LeadInput, "problem" | "serviceKey">) {
  return PROBLEM_TO_SERVICE[i.problem] ?? i.serviceKey ?? "executive-decision-session";
}

const FREE_MAIL = /@(gmail|hotmail|outlook|yahoo|icloud|live|uol|bol|terra|proton(mail)?)\./i;
const LABEL: Record<string, string> = { investment: "faixa de investimento", urgency: "urgência", authority: "autoridade de decisão", intent: "intenção" };

/** RF-029. Deterministic: only restates what the lead wrote. Always in Portuguese, for the founder. */
export function buildBriefing(i: LeadInput, s: ReturnType<typeof scoreLead>, serviceName: string, healthScore?: number) {
  const t = (f: LeadField, v?: string) => optionLabel(f, v, "pt") ?? "não informado";
  const steps = [
    ...s.missing.map((m) => `Confirmar ${LABEL[m]}.`),
    ...(FREE_MAIL.test(i.email) ? ["Confirmar o vínculo com a empresa: o e-mail é pessoal."] : []),
    s.priority === "high" ? "Oferecer horário de discovery nas próximas 24 horas." : "Responder por e-mail com o escopo resumido antes de marcar reunião.",
    `Apresentar ${serviceName} com entregáveis, prazo e investimento inicial.`,
  ];
  return [
    `PERFIL\n${i.name}, ${t("role", i.role)}, ${i.company}. Segmento: ${t("segment", i.segment)}. Porte: ${t("size", i.size)}.`,
    `PROBLEMA DECLARADO\n${t("problem", i.problem)}. ${i.description}`,
    `OBJETIVO\n${i.goal}`,
    `URGÊNCIA E INVESTIMENTO\n${t("urgency", i.urgency)}. Investimento: ${t("investment", i.investment)}.`,
    `POTENCIAL COMERCIAL\nScore ${s.score ?? "indisponível"} de 100, com ${s.completeness}% dos critérios informados.${healthScore === undefined ? "" : ` Diagnóstico do projeto: ${healthScore} de 100 (autoavaliação).`}`,
    `SERVIÇO RECOMENDADO\n${serviceName}`,
    `PRÓXIMOS PASSOS\n${steps.map((x) => `- ${x}`).join("\n")}`,
  ].join("\n\n");
}
