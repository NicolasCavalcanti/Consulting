import type { Metadata } from "next";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { UnsubscribeForm } from "@/components/forms";
import { unsubscribeValid } from "@/lib/email";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Page({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ e?: string; t?: string }> }) {
  const [{ locale }, q] = await Promise.all([params, searchParams]);
  const d = t(locale).unsubscribe;
  return <div className="wrap py-12 md:py-20"><div className="max-w-xl"><h1 className="h-page mb-8">{d.title}</h1>{q.e && q.t && unsubscribeValid(q.e, q.t) ? <UnsubscribeForm e={q.e} tk={q.t} d={d} /> : <p>{d.bad}</p>}</div></div>;
}
