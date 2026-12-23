import { eq } from "drizzle-orm";
import { db, assessmentSessions, assessmentVersions, entitlements, orderItems, orders } from "@/db";
import type { Locale } from "@/content/types";
import { sha256 } from "../crypto";
import { buildReport, validateModel } from "./analyze";
import { renderReport } from "./pdf";

async function session(id: string | null) {
  if (!id) return null;
  const [r] = await db.select({ s: assessmentSessions, def: assessmentVersions.definition }).from(assessmentSessions)
    .innerJoin(assessmentVersions, eq(assessmentVersions.id, assessmentSessions.versionId)).where(eq(assessmentSessions.id, id));
  return r?.s.status === "completed" ? r : null;
}

export async function generateProjectReport(entitlementId: string) {
  const [row] = await db.select({ ent: entitlements, order: orders }).from(entitlements)
    .innerJoin(orderItems, eq(orderItems.id, entitlements.orderItemId)).innerJoin(orders, eq(orders.id, orderItems.orderId)).where(eq(entitlements.id, entitlementId));
  if (!row) throw new Error("Direito de acesso não encontrado.");
  if (row.ent.status !== "active" || !row.order.paidAt) throw new Error("Pedido sem pagamento confirmado ou acesso suspenso.");
  const main = await session(row.ent.assessmentSessionId);
  const intake = await session(row.ent.intakeSessionId);
  if (!main?.s.result || !intake) throw new Error("Diagnóstico ou informações complementares ausentes.");
  if (main.s.userId !== row.ent.userId || intake.s.userId !== row.ent.userId) throw new Error("As respostas não pertencem ao comprador.");
  const locale = row.order.locale as Locale;
  const model = buildReport(main.def, main.s.answers, main.s.result, intake.def, intake.s.answers, locale);
  const problems = validateModel(model);
  if (problems.length) throw new Error(`Validação do relatório falhou: ${problems.join(", ")}.`);
  const date = new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en-GB", { dateStyle: "long", timeZone: "America/Sao_Paulo" }).format(new Date());
  const data = await renderReport(model, { orderNumber: row.order.number, date, productVersion: row.ent.productVersion });
  return {
    orderId: row.order.id, locale, productVersion: row.ent.productVersion, methodologyVersion: model.methodologyVersion,
    file: { name: `Project-Intelligence-Report-${row.order.number}.pdf`, mime: "application/pdf", size: data.length, sha256: sha256(data), data },
  };
}
