/**
 * Turns the localized JSON content of products and services into plain form fields and back.
 * Strings become one field; string lists, one item per line; FAQ, "Question :: Answer" per line.
 */
export type FieldDef = { key: string; kind: "text" | "list" | "faq"; value: string };
type Content = Record<string, unknown>;
export const LABELS: Record<string, string> = {
  name: "Nome", headline: "Título da página (H1)", summary: "Resumo", metaTitle: "Título para o Google", metaDescription: "Descrição para o Google", problem: "Problema", audience: "Público (um por linha)", value: "Valor", benefit: "Benefício",
  scope: "Escopo (um por linha)", deliverables: "Entregáveis (um por linha)", duration: "Prazo", inputs: "Insumos (um por linha)", limitations: "Limitações (uma por linha)", methodology: "Etapas (uma por linha)", faq: "Perguntas frequentes (Pergunta :: Resposta)",
  formats: "Formatos", requirements: "Requisitos (um por linha)", license: "Licença", deliveryTime: "Prazo de entrega", usage: "Como usar (um por linha)",
};
const ORDER = Object.keys(LABELS);

export const toFields = (content: Content): FieldDef[] => // Postgres does not keep the order of JSON keys, so the form follows LABELS.
  Object.entries(content).sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b)).map(([key, v]) => {
  if (Array.isArray(v)) {
    return key === "faq" ? { key, kind: "faq", value: (v as { q: string; a: string }[]).map((f) => `${f.q} :: ${f.a}`).join("\n") } : { key, kind: "list", value: (v as string[]).join("\n") };
  }
  return { key, kind: "text", value: String(v ?? "") };
});
const lines = (s: string) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

/** The current content defines the shape: unknown keys are ignored and none can be left empty. */
export function fromFields(shape: Content, read: (key: string) => string): { content: Content } | { error: string } {
  const content: Content = {};
  for (const f of toFields(shape)) {
    const raw = read(f.key).trim();
    if (!raw) return { error: `O campo "${f.key}" não pode ficar vazio.` };
    if (f.kind === "text") content[f.key] = raw;
    else if (f.kind === "list") content[f.key] = lines(raw);
    else {
      const items = lines(raw).map((l) => l.split(" :: "));
      if (items.some((i) => i.length !== 2 || !i[0] || !i[1])) return { error: "Em perguntas frequentes, use uma linha por item no formato: Pergunta :: Resposta." };
      content[f.key] = items.map(([q, a]) => ({ q, a }));
    }
  }
  return { content };
}
