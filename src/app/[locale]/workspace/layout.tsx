import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { logout } from "@/app/actions/public";
import { getSession } from "@/lib/auth";
import { toPublic } from "@/lib/routes";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const s = await getSession();
  if (!s) redirect(toPublic(locale, "/login"));
  const d = t(locale).ws;
  const links = [["/workspace", d.overview], ["/workspace/products", d.products], ["/workspace/orders", d.orders], ["/workspace/assessments", d.assessments], ["/workspace/settings", d.settings], ["/support", d.support]];
  return (
    <div className="wrap grid gap-10 py-10 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-16">
      <nav aria-label={d.title} className="self-start"><p className="font-black text-navy">{d.title}</p><ul className="mt-3 flex flex-wrap gap-x-5 lg:grid">{links.map(([p, l]) => <li key={p}><Link className="flex min-h-11 items-center text-slate underline-offset-4 hover:text-navy hover:underline" href={toPublic(locale, p)}>{l}</Link></li>)}</ul><form action={logout} className="mt-2"><button className="min-h-11 text-slate underline underline-offset-4">{d.logout}</button></form></nav>
      <div>{children}</div>
    </div>
  );
}
