import { desc, eq } from "drizzle-orm";
import { Table, Title } from "@/components/admin/ui";
import { auditLogs, db, users } from "@/db";
import { adminPage, dt } from "@/lib/admin-page";

export default async function Page() {
  await adminPage();
  const rows = await db.select({ l: auditLogs, by: users.email }).from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorId)).orderBy(desc(auditLogs.createdAt)).limit(200);
  return <><Title note="As 200 ações administrativas mais recentes. Este registro não pode ser editado pelo painel.">Auditoria</Title><Table head={["Quando", "Quem", "Ação", "Registro", "Detalhe"]} rows={rows.map(({ l, by }) => [dt(l.createdAt), by ?? "sistema", l.action, `${l.entity} ${l.entityId ?? ""}`, <code key="d" className="text-[0.8125rem] break-all">{Object.keys(l.data).length ? JSON.stringify(l.data) : ""}</code>])} /></>;
}
