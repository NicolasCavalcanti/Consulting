import type { L } from "@/content/types";

export type Condition = { question: string; op: "eq" | "neq" | "gte" | "lte"; value: string | number | boolean };

type Base = {
  id: string;
  label: L;
  help?: L;
  required?: boolean;
  showIf?: Condition;
};
export type Question =
  | (Base & { type: "scale"; dimension: string; weight?: number; options: { value: number; label: L }[] })
  | (Base & { type: "choice"; options: { value: string; label: L }[] })
  | (Base & { type: "boolean" })
  | (Base & { type: "number"; min: number; max: number; unit?: L })
  | (Base & { type: "money"; currency: string; min: number; max: number })
  | (Base & { type: "text"; maxLength: number; multiline?: boolean });

export type Dimension = { id: string; name: L; weight: number; description: L };

export type RecommendationRule = {
  dimension: string;
  /** Applies when the dimension score is at or below this value. Lowest matching threshold wins. */
  maxScore: number;
  finding: L;
  action: L;
};

export type AssessmentDefinition = {
  key: string;
  version: string;
  title: L;
  description: L;
  methodology: L;
  limitations: L;
  dimensions: Dimension[];
  questions: Question[];
  rules: RecommendationRule[];
  relatedServiceKey?: string;
  relatedProductKey?: string;
};

export type Answers = Record<string, string | number | boolean>;
export type Classification = "critical" | "at_risk" | "attention" | "healthy";
export type DimensionResult = { id: string; score: number; average: number; classification: Classification };
export type AssessmentResult = {
  version: string;
  score: number;
  classification: Classification;
  dimensions: DimensionResult[];
  /** Weakest first; indexes into definition.rules. */
  findings: { dimension: string; rule: number }[];
};
