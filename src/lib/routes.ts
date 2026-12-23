import type { Locale } from "@/content/types";

/**
 * Internal routes are in English and live under /[locale]. Public URLs are localized:
 * Portuguese at the root (/solucoes), English under /en (/en/solutions).
 */
export const SEGMENTS_PT: Record<string, string> = {
  about: "sobre",
  experience: "experiencia",
  solutions: "solucoes",
  lab: "lab",
  result: "resultado",
  store: "loja",
  checkout: "checkout",
  confirmation: "confirmacao",
  insights: "insights",
  "professional-inquiries": "oportunidades-profissionais",
  contact: "contato",
  booking: "agendamento",
  login: "entrar",
  workspace: "minha-conta",
  products: "produtos",
  orders: "pedidos",
  assessments: "diagnosticos",
  settings: "configuracoes",
  support: "suporte",
  privacy: "privacidade",
  terms: "termos-de-uso",
  "refund-policy": "politica-de-reembolso",
  unsubscribe: "descadastro",
};
const PT_TO_INTERNAL = Object.fromEntries(Object.entries(SEGMENTS_PT).map(([a, b]) => [b, a]));

/** Segments after a dynamic slug are never translated, so slugs cannot collide with route names. */
const translate = (path: string, map: Record<string, string>) => {
  const parts = path.split("/").filter(Boolean);
  if (!parts.length) return "/";
  const out = parts.map((p, i) => (i === 0 || (i === 1 && NESTED.has(parts[0])) ? map[p] ?? p : p));
  return "/" + out.join("/");
};
const NESTED = new Set(["workspace", "minha-conta", "checkout", "lab"]);

export const toPublic = (locale: Locale, internalPath: string): string => {
  const [path, tail = ""] = splitTail(internalPath);
  if (locale === "en") return (path === "/" ? "/en" : `/en${path}`) + tail;
  return translate(path, SEGMENTS_PT) + tail;
};
export const ptToInternal = (path: string) => translate(path, PT_TO_INTERNAL);

function splitTail(p: string): [string, string] {
  const i = p.search(/[?#]/);
  return i < 0 ? [p, ""] : [p.slice(0, i), p.slice(i)];
}

/** Only same-site relative paths are accepted as redirect targets. */
export const safeRedirect = (target: string | null | undefined, fallback: string) =>
  target && /^\/(?![/\\])[^\s\\]*$/.test(target) ? target : fallback;
