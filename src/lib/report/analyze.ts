import type { AssessmentDefinition, AssessmentResult, Answers } from "../assessment/types";
import type { Locale } from "@/content/types";
import { CONCERN_DIMENSION, PLANS, TYPE_RISKS, VENDOR_RISK } from "./content";

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/** Every number in the report comes from here. No generative AI is involved (RN-006). */
export function indicators(a: Answers) {
  const planned = Number(a.planned_months), elapsed = Number(a.elapsed_months), complete = Number(a.complete_pct), spent = Number(a.spent_pct);
  const expected = Math.min(100, (elapsed / planned) * 100);
  const enough = complete >= 10 && elapsed > 0; // below this a linear projection says nothing
  const projectedMonths = enough ? round(elapsed / (complete / 100), 1) : null;
  const deadline = a.has_deadline === true && a.deadline_months !== undefined ? Number(a.deadline_months) : null;
  const remaining = projectedMonths === null ? null : round(projectedMonths - elapsed, 1);
  return {
    planned, elapsed, complete, spent, expected: Math.round(expected),
    scheduleIndex: expected > 0 ? round(complete / expected) : null,
    costIndex: spent > 0 ? round(complete / spent) : null,
    projectedMonths, remaining,
    projectedCostPct: enough && spent > 0 ? Math.round((spent / complete) * 100) : null,
    deadline, deadlineGap: deadline === null || remaining === null ? null : round(remaining - deadline, 1),
  };
}
export type Indicators = ReturnType<typeof indicators>;

export function priorities(result: AssessmentResult, a: Answers, ind: Indicators) {
  const concern = CONCERN_DIMENSION[String(a.concern)];
  return result.dimensions.map((d) => {
    let points = 100 - d.score;
    if (d.id === concern) points += 15;
    if (d.id === "schedule" && ind.scheduleIndex !== null && ind.scheduleIndex < 0.9) points += 10;
    if (d.id === "schedule" && ind.deadlineGap !== null && ind.deadlineGap > 0) points += 10;
    if (d.id === "budget" && ind.costIndex !== null && ind.costIndex < 0.9) points += 10;
    if (d.id === "risk" && a.main_vendor === "many") points += 5;
    return { ...d, points };
  }).sort((x, y) => y.points - x.points);
}

export function buildReport(def: AssessmentDefinition, answers: Answers, result: AssessmentResult, intake: AssessmentDefinition, extra: Answers, locale: Locale) {
  const ind = indicators(extra);
  const pr = priorities(result, extra, ind);
  const band = (s: number) => (s < 60 ? "weak" : s < 80 ? "fair" : "strong") as "weak" | "fair" | "strong";
  const name = (id: string) => def.dimensions.find((d) => d.id === id)!.name[locale];
  const dimensions = result.dimensions.map((d) => {
    const rule = result.findings.find((f) => f.dimension === d.id);
    const items = def.questions.flatMap((q) => {
      if (q.type !== "scale" || q.dimension !== d.id) return [];
      const v = answers[q.id] as number;
      return [{ question: q.label[locale], value: v, answer: q.options.find((o) => o.value === v)!.label[locale], target: v < 5 ? q.options.find((o) => o.value === (v < 4 ? 4 : 5))!.label[locale] : null }];
    });
    return { ...d, name: name(d.id), why: PLANS[d.id].why[locale], finding: rule ? def.rules[rule.rule].finding[locale] : null, action: rule ? def.rules[rule.rule].action[locale] : null, items };
  });
  const ranked = pr.map((d, i) => ({ rank: i + 1, id: d.id, name: name(d.id), score: d.score, classification: d.classification, points: d.points, plan: PLANS[d.id][band(d.score)] }));
  // Weakest areas first; strong ones only need upkeep, so the plan covers the top four plus anything under 60.
  const planned = ranked.filter((r, i) => i < 4 || r.score < 60);
  const plan = (["d30", "d60", "d90"] as const).map((h) => ({ horizon: h, items: planned.map((r) => ({ area: r.name, text: r.plan[h][locale] })) }));
  const vendor = VENDOR_RISK[String(extra.main_vendor)];
  const provided = intake.questions.filter((q) => extra[q.id] !== undefined).map((q) => {
    const v = extra[q.id];
    const text = q.type === "choice" ? q.options.find((o) => o.value === v)!.label[locale]
      : q.type === "boolean" ? (locale === "pt" ? (v ? "Sim" : "Não") : v ? "Yes" : "No")
      : q.type === "number" ? `${Number(v).toLocaleString(locale === "pt" ? "pt-BR" : "en-US")}${q.unit?.[locale] === "%" ? "%" : ` ${q.unit?.[locale] ?? ""}`}` : String(v);
    return { label: q.label[locale], value: text };
  });
  return {
    locale, alias: String(extra.alias), score: result.score, classification: result.classification, dimensions, ranked, plan, provided, indicators: ind,
    contextRisks: [...TYPE_RISKS[String(extra.project_type)], ...(vendor ? [vendor] : [])].map((r) => r[locale]),
    methodology: def.methodology[locale], limitations: def.limitations[locale], methodologyVersion: `${def.key} ${def.version}`,
  };
}
export type ReportModel = ReturnType<typeof buildReport>;

/** RF-024: checked before anything is delivered. */
export function validateModel(m: ReportModel) {
  const problems: string[] = [];
  if (m.dimensions.length !== 6) problems.push("dimensions");
  if (m.plan.some((p) => !p.items.length)) problems.push("plan");
  if (!m.provided.length || !m.alias.trim()) problems.push("inputs");
  const mean = m.dimensions.reduce((s, d) => s + d.average, 0) / m.dimensions.length;
  if (Math.abs(((mean - 1) / 4) * 100 - m.score) > 0.51) problems.push("score_mismatch");
  // User-provided text is excluded: a project may legitimately be called "TBD".
  const text = JSON.stringify({ ...m, alias: "", provided: [] });
  if (/undefined|NaN|\{\{|lorem ipsum|TODO|TBD/.test(text)) problems.push("placeholder");
  return problems;
}
