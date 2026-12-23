import { desc, eq } from "drizzle-orm";
import { adminCancelBooking, closeBooking } from "@/app/actions/admin";
import { Field, Hidden, Title } from "@/components/admin/ui";
import { SaveForm } from "@/components/admin/save-form";
import { bookings, contacts, db } from "@/db";
import { adminPage, dt, tr } from "@/lib/admin-page";
import { getSetting } from "@/lib/settings";

export default async function Page() {
  await adminPage();
  const [rows, cfg] = await Promise.all([db.select({ b: bookings, c: contacts }).from(bookings).innerJoin(contacts, eq(contacts.id, bookings.contactId)).orderBy(desc(bookings.startsAt)).limit(200), getSetting("booking")]);
  return (
    <>
      <Title note={cfg.enabled ? "Horários no fuso de São Paulo. Datas livres e regras ficam em Configurações." : "A agenda está desligada. Ative em Configurações depois de revisar os horários e o link da reunião."}>Agenda</Title>
      {!rows.length && <p className="panel text-slate">Nenhuma reunião marcada.</p>}
      <ul className="grid gap-5">{rows.map(({ b, c }) => (
        <li key={b.id} className="panel"><h2 className="text-lg font-bold">{dt(b.startsAt)}, {c.name ?? c.email}</h2><p className="text-slate">{tr(b.status)}. <a className="link" href={`mailto:${c.email}`}>{c.email}</a></p>{b.opportunityId && <p className="mt-2"><a className="link" href={`/admin/opportunities/${b.opportunityId}`}>Ler o briefing</a></p>}
          {b.status === "confirmed" && <div className="mt-4 border-t border-line pt-4">{b.startsAt > new Date() ? <SaveForm action={adminCancelBooking} label="Cancelar reunião" small confirm="O convidado receberá um e-mail de cancelamento."><Hidden v={{ id: b.id }} /></SaveForm> : <SaveForm action={closeBooking} small className="flex flex-wrap items-end gap-4"><Hidden v={{ id: b.id }} /><Field name="status" label="O que aconteceu" options={[["completed", "Realizada"], ["no_show", "Não compareceu"]]} /></SaveForm>}</div>}
        </li>))}</ul>
    </>
  );
}
