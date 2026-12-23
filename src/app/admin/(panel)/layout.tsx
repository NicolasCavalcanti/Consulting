import { count, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db, exceptions } from "@/db";
import { logout } from "@/app/actions/public";
import { getAdmin, getSession } from "@/lib/auth";
import { APP_ENV } from "@/lib/env";

const NAV = [["/admin", "Cockpit"], ["/admin/exceptions", "Exceções"], ["/admin/opportunities", "Pipeline"], ["/admin/contacts", "Contatos"], ["/admin/bookings", "Agenda"], ["/admin/inquiries", "Vagas"], ["/admin/orders", "Pedidos"], ["/admin/catalog", "Produtos e serviços"], ["/admin/articles", "Artigos"], ["/admin/ledger", "Horas e receitas"], ["/admin/settings", "Configurações"], ["/admin/audit", "Auditoria"]];
export default async function Layout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/entrar?next=/admin");
  if (s.user.role !== "admin") notFound();
  if (!(await getAdmin())) redirect("/admin/mfa");
  const [{ n }] = await db.select({ n: count() }).from(exceptions).where(eq(exceptions.status, "open"));
  return (
    <div className="grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="on-navy bg-navy text-mist lg:min-h-dvh"><div className="p-5 lg:sticky lg:top-0">
        <p className="font-black text-white">Cavalcanti Consulting</p>{APP_ENV() !== "production" && <p className="mt-2 inline-block rounded-sm bg-white px-2 py-0.5 text-[0.8125rem] font-bold text-red">Ambiente de {APP_ENV() === "test" ? "teste" : "desenvolvimento"}</p>}
        <nav aria-label="Painel" className="mt-4"><ul className="flex flex-wrap gap-x-4 lg:grid">{NAV.map(([h, l]) => <li key={h}><Link href={h} className="flex min-h-10 items-center gap-2 underline-offset-4 hover:text-white hover:underline">{l}{h === "/admin/exceptions" && n > 0 && <span className="rounded-sm bg-red px-1.5 text-[0.8125rem] font-bold text-white">{n}</span>}</Link></li>)}</ul></nav>
        <form action={logout} className="mt-3 border-t border-white/20 pt-3"><button className="min-h-10 underline underline-offset-4">Sair</button></form>
      </div></aside>
      <main className="min-w-0 p-5 md:p-9">{children}</main>
    </div>
  );
}
