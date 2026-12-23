import type { AssessmentDefinition, AssessmentResult, Answers, Classification, Condition, Question } from "./types";

/** Integer half-up rounding, guarding against binary float noise such as 39.49999999. */
export const toDisplayScore = (value: number) => Math.floor(Math.round(value * 1e6) / 1e6 + 0.5);

export const normalize = (average: number) => ((average - 1) / 4) * 100;

export function classify(score: number): Classification {
  if (score < 40) return "critical";
  if (score < 60) return "at_risk";
  if (score < 80) return "attention";
  return "healthy";
}

function holds(c: Condition, answers: Answers) {
  const v = answers[c.question];
  if (v === undefined) return false;
  switch (c.op) {
    case "eq": return v === c.value;
    case "neq": return v !== c.value;
    case "gte": return Number(v) >= Number(c.value);
    case "lte": return Number(v) <= Number(c.value);
  }
}

export const visibleQuestions = (def: AssessmentDefinition, answers: Answers): Question[] =>
  def.questions.filter((q) => !q.showIf || holds(q.showIf, answers));

export type ValidationError = { question: string; code: "required" | "invalid" | "out_of_range" | "too_long" };

/** Returns only known, visible, well-typed answers plus the list of problems. */
export function validateAnswers(def: AssessmentDefinition, raw: Record<string, unknown>) {
  const errors: ValidationError[] = [];
  const answers: Answers = {};
  for (const q of def.questions) {
    if (q.showIf && !holds(q.showIf, answers)) continue;
    let v = raw[q.id];
    if (typeof v === "string") v = v.trim();
    if (v === undefined || v === null || v === "") {
      if (q.required !== false) errors.push({ question: q.id, code: "required" });
      continue;
    }
    switch (q.type) {
      case "scale": {
        const n = Number(v);
        if (!q.options.some((o) => o.value === n)) errors.push({ question: q.id, code: "invalid" });
        else answers[q.id] = n;
        break;
      }
      case "choice":
        if (!q.options.some((o) => o.value === v)) errors.push({ question: q.id, code: "invalid" });
        else answers[q.id] = v as string;
        break;
      case "boolean":
        if (v === true || v === "true") answers[q.id] = true;
        else if (v === false || v === "false") answers[q.id] = false;
        else errors.push({ question: q.id, code: "invalid" });
        break;
      case "number":
      case "money": {
        const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
        if (!Number.isFinite(n)) errors.push({ question: q.id, code: "invalid" });
        else if (n < q.min || n > q.max) errors.push({ question: q.id, code: "out_of_range" });
        else answers[q.id] = n;
        break;
      }
      case "text":
        if (typeof v !== "string") errors.push({ question: q.id, code: "invalid" });
        else if (v.length > q.maxLength) errors.push({ question: q.id, code: "too_long" });
        else answers[q.id] = v;
        break;
    }
  }
  return { answers, errors };
}

/** Pure and deterministic: same definition + same answers = same result (CA-002). */
export function scoreAssessment(def: AssessmentDefinition, answers: Answers): AssessmentResult {
  const visible = visibleQuestions(def, answers);
  const dims = def.dimensions.map((d) => {
    let sum = 0;
    let weight = 0;
    for (const q of visible) {
      if (q.type !== "scale" || q.dimension !== d.id) continue;
      const v = answers[q.id];
      if (typeof v !== "number") throw new Error(`Missing scale answer: ${q.id}`);
      sum += v * (q.weight ?? 1);
      weight += q.weight ?? 1;
    }
    if (!weight) throw new Error(`Dimension without answers: ${d.id}`);
    return { id: d.id, average: sum / weight, weight: d.weight };
  });
  const totalWeight = dims.reduce((s, d) => s + d.weight, 0);
  const average = dims.reduce((s, d) => s + d.average * d.weight, 0) / totalWeight;
  const score = toDisplayScore(normalize(average));
  const dimensions = dims.map((d) => {
    const s = toDisplayScore(normalize(d.average));
    return { id: d.id, average: d.average, score: s, classification: classify(s) };
  });
  const order = new Map(def.dimensions.map((d, i) => [d.id, i]));
  const findings = [...dimensions]
    .sort((a, b) => a.score - b.score || order.get(a.id)! - order.get(b.id)!)
    .flatMap((d) => {
      const rule = def.rules
        .map((r, i) => ({ r, i }))
        .filter(({ r }) => r.dimension === d.id && d.score <= r.maxScore)
        .sort((a, b) => a.r.maxScore - b.r.maxScore)[0];
      return rule ? [{ dimension: d.id, rule: rule.i }] : [];
    });
  return { version: def.version, score, classification: classify(score), dimensions, findings };
}
