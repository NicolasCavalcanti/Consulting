export type Locale = "pt" | "en";
export const LOCALES: Locale[] = ["pt", "en"];
export type Localized<T> = Record<Locale, T>;
export type L = Localized<string>;
export type Faq = { q: string; a: string };

export type ServiceContent = {
  name: string;
  /** Search-facing heading: says what the service is in the words buyers use. */
  headline: string;
  summary: string;
  metaTitle: string;
  metaDescription: string;
  problem: string;
  audience: string[];
  value: string;
  scope: string[];
  deliverables: string[];
  duration: string;
  inputs: string[];
  limitations: string[];
  methodology: string[];
  faq: Faq[];
};

export type ProductContent = {
  name: string;
  headline: string;
  summary: string;
  metaTitle: string;
  metaDescription: string;
  problem: string;
  audience: string[];
  benefit: string;
  deliverables: string[];
  formats: string;
  requirements: string[];
  license: string;
  deliveryTime: string;
  limitations: string[];
  usage: string[];
  faq: Faq[];
};
