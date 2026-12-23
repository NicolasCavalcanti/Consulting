import { describe, expect, it } from "vitest";
import { projectHealthCheck as def, reportIntake } from "@/content/assessments";
import { classify, scoreAssessment, toDisplayScore, validateAnswers } from "@/lib/assessment/engine";
import { buildReport, indicators, validateModel } from "@/lib/report/analyze";
import { renderReport } from "@/lib/report/pdf";
import { intake } from "../fixtures";

const all = (v: number) => Object.fromEntries(def.questions.map((q) => [q.id, v]));

describe("assessment engine", () => {
  it.each([[1, 0, "critical"], [2, 25, "critical"], [3, 50, "at_risk"], [4, 75, "attention"], [5, 100, "healthy"]])("all answers %i score %i (%s)", (v, score, c) => {
    const r = scoreAssessment(def, all(v));
    expect([r.score, r.classification]).toEqual([score, c]);
  });
  it("is deterministic (CA-002)", () => {
    const a = { ...all(3), [def.questions[0].id]: 5, [def.questions[7].id]: 1 };
    expect(scoreAssessment(def, a)).toEqual(scoreAssessment(def, structuredClone(a)));
  });
  it("classifies on band edges", () => expect([39, 40, 59, 60, 79, 80].map(classify)).toEqual(["critical", "at_risk", "at_risk", "attention", "attention", "healthy"]));
  it("rounds half up without float noise", () => expect([toDisplayScore(39.5), toDisplayScore(39.49999999), toDisplayScore(39.4)]).toEqual([40, 40, 39]));
  it("lists the weakest dimension first", () => {
    const a = all(4);
    for (const q of def.questions) if (q.type === "scale" && q.dimension === "value") a[q.id] = 1;
    expect(scoreAssessment(def, a).findings[0].dimension).toBe("value");
  });
  it("rejects missing, unknown and out-of-range answers", () => {
    expect(validateAnswers(def, {}).errors).toHaveLength(12);
    expect(validateAnswers(def, { ...all(3), [def.questions[0].id]: 9 }).errors).toHaveLength(1);
    expect(validateAnswers(def, { ...all(3), injected: "x" }).answers).not.toHaveProperty("injected");
    expect(validateAnswers(reportIntake, { ...intake, planned_months: 0 }).errors[0].code).toBe("out_of_range");
  });
  it("ignores answers to hidden questions", () => expect(validateAnswers(reportIntake, { ...intake, has_deadline: false }).answers).not.toHaveProperty("deadline_months"));
});

describe("report", () => {
  it("computes schedule and cost indicators", () => {
    const i = indicators(intake);
    // 50% done where 75% was expected; 80% spent for 50% done; 9 months / 0.5 = 18 months.
    expect(i).toMatchObject({ expected: 75, scheduleIndex: 0.67, costIndex: 0.63, projectedMonths: 18, remaining: 9, deadlineGap: 5, projectedCostPct: 160 });
  });
  it("does not project with too little progress", () => expect(indicators({ ...intake, complete_pct: 5 })).toMatchObject({ projectedMonths: null, projectedCostPct: null, deadlineGap: null }));
  it.each(["pt", "en"] as const)("builds a complete %s PDF", async (locale) => {
    const a = { ...all(3), [def.questions[0].id]: 1 };
    const m = buildReport(def, a, scoreAssessment(def, a), reportIntake, intake, locale);
    expect(validateModel(m)).toEqual([]);
    const pdf = await renderReport(m, { orderNumber: "CC-TEST", date: "1", productVersion: "1.0" });
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    expect(pdf.length).toBeGreaterThan(20_000);
  }, 30_000);
  it("covers every project type, vendor and concern", () => {
    const types = reportIntake.questions.find((q) => q.id === "project_type")!;
    const vendors = reportIntake.questions.find((q) => q.id === "main_vendor")!;
    if (types.type !== "choice" || vendors.type !== "choice") throw new Error();
    for (const t of types.options) for (const v of vendors.options) for (const s of [1, 3, 5])
      expect(validateModel(buildReport(def, all(s), scoreAssessment(def, all(s)), reportIntake, { ...intake, project_type: t.value, main_vendor: v.value }, "pt"))).toEqual([]);
  });
});
