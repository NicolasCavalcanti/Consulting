import { redirect } from "next/navigation";
import { getAdmin } from "./auth";

/** Every admin page calls this itself: layouts are not re-run on client navigation, so they cannot be the only guard. */
export async function adminPage() {
  return (await getAdmin()) ?? redirect("/admin/mfa");
}
export const dt = (d: Date | null | undefined) => d ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(d) : "";
export const day = (d: string | null | undefined) => (d ? d.split("-").reverse().join("/") : "");
export const brl = (c: number | null | undefined, currency = "BRL") => (c == null ? "" : new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(c / 100));
export const amount = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

export const T: Record<string, string> = {
  new: "Novo", qualified: "Qualificado", discovery: "Descoberta", proposal: "Proposta", negotiation: "Negociação", won: "Ganha", lost: "Perdida", nurturing: "Nutrição",
  high: "Alta", qualifying: "A qualificar", low: "Baixa", partial: "Dados insuficientes",
  draft: "Rascunho", published: "Publicado", unpublished: "Despublicado", archived: "Arquivado",
  open: "Aberta", in_progress: "Em andamento", resolved: "Resolvida",
  pending_payment: "Aguardando pagamento", paid: "Pago", processing: "Em processamento", delivered: "Entregue", failed: "Falhou", canceled: "Cancelado", refunded: "Reembolsado", disputed: "Em disputa",
  confirmed: "Confirmada", completed: "Realizada", no_show: "Não compareceu",
  reviewing: "Em análise", interviewing: "Em entrevista", declined: "Recusada", closed: "Encerrada",
  payment: "Pagamento", generation: "Geração de relatório", email: "E-mail", delivery: "Entrega", refund: "Reembolso", lead: "Lead prioritário", privacy: "Privacidade", support: "Suporte", integration: "Integração",
  sales: "Vendas", content: "Conteúdo", operations: "Operação", revenue: "Receita", variable_cost: "Custo variável",
  briefing_received: "Briefing recebido", briefing_updated: "Briefing atualizado", stage_changed: "Mudança de etapa", purchase: "Compra", note: "Nota", booking_created: "Reunião marcada", assessment_result_sent: "Resultado do diagnóstico enviado",
};
export const tr = (k: string | null | undefined) => (k ? (T[k] ?? k) : "");
