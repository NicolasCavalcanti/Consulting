import Link from "next/link";
import { redirect } from "next/navigation";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { setMarketing } from "@/app/actions/public";
import { getSession } from "@/lib/auth";
import { hasMarketingConsent } from "@/lib/email";
import { toPublic } from "@/lib/routes";

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const s = await getSession();
  if (!s) redirect(toPublic(locale, "/login"));
  const d = t(locale);
  const on = await hasMarketingConsent(s.user.email);
  return (
    <div className="grid gap-8"><div><h1 className="h-page">{d.ws.settings}</h1><p className="mt-3 text-slate">{s.user.email}</p></div>
      <section className="panel"><h2 className="h-item">{d.settings.marketing}</h2><p className="mt-2">{d.settings.marketingText} {on ? d.settings.on : d.settings.off}</p><form action={setMarketing} className="mt-4"><input type="hidden" name="granted" value={on ? "0" : "1"} /><button className="btn btn-2">{on ? d.settings.unsubscribe : d.settings.subscribe}</button></form></section>
      <section className="panel"><h2 className="h-item">{d.settings.data}</h2><p className="mt-2">{d.settings.deletionText}</p><div className="mt-4 flex flex-wrap gap-3"><a download className="btn btn-2" href="/api/me/export">{d.settings.export}</a><Link className="btn btn-2" href={toPublic(locale, "/support")}>{d.settings.deletion}</Link></div></section>
    </div>
  );
}
