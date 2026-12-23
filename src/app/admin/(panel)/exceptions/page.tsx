import { desc, eq } from "drizzle-orm";
import { retryException, updateException } from "@/app/actions/admin";
import { Field, Hidden, Tabs, Title } from "@/components/admin/ui";
import { SaveForm } from "@/components/admin/save-form";
import { db, exceptions } from "@/db";
import { adminPage, dt, tr } from "@/lib/admin-page";

const STATUS: [string, string][] = [["open", "Abertas"], ["in_progress", "Em andamento"], ["resolved", "Resolvidas"]];
export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  await adminPage();
  const q = (await searchParams).s;
  const s = (STATUS.find(([v]) => v === q)?.[0] ?? "open") as "open";
  const rows = await db.select().from(exceptions).where(eq(exceptions.status, s)).orderBy(desc(exceptions.updatedAt)).limit(100);
  return (
    <>
      <Title note="Tudo o que falhou ou precisa da sua atenção aparece aqui. O que funciona sozinho não aparece.">Exceções</Title>
      <Tabs base="/admin/exceptions" param="s" value={s} items={STATUS} />
      {!rows.length && <p className="panel text-slate">Nenhuma exceção nesta lista.</p>}
      <ul className="grid gap-5">{rows.map((e) => (
        <li key={e.id} className="panel" data-testid="exception"><h2 className="text-lg font-bold">{tr(e.kind)}</h2><p className="text-[0.9375rem] text-slate">Aberta em {dt(e.createdAt)}{e.updatedAt.getTime() - e.createdAt.getTime() > 60_000 && `, atualizada em ${dt(e.updatedAt)}`}</p><p className="mt-3 whitespace-pre-line break-words">{e.message}</p>
          {e.kind === "lead" && e.refId && <p className="mt-3"><a className="link" href={`/admin/opportunities/${e.refId}`}>Abrir oportunidade</a></p>}
          {e.history.length > 0 && <details className="mt-3"><summary className="font-bold text-navy">Histórico ({e.history.length})</summary><ul className="mt-2 grid gap-1 text-[0.9375rem]">{e.history.map((h, i) => <li key={i}>{dt(new Date(h.at))}, {h.by === "system" ? "sistema" : h.by}: {h.note}</li>)}</ul></details>}
          <div className="mt-5 grid gap-5 border-t border-line pt-5">
            {e.retryable && e.status !== "resolved" && <SaveForm action={retryException} label="Reprocessar agora" small><Hidden v={{ id: e.id }} /></SaveForm>}
            <SaveForm action={updateException} label="Atualizar" small className="grid gap-4 md:grid-cols-[14rem_1fr_auto] md:items-end"><Hidden v={{ id: e.id }} /><Field name="status" label="Situação" value={e.status} options={STATUS.map(([v]) => [v, tr(v)])} /><Field name="note" label="Nota" /></SaveForm>
          </div>
        </li>))}</ul>
    </>
  );
}
