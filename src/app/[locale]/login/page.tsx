import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { FormGate } from "@/components/form-gate";
import { LoginForm } from "@/components/forms";
import { getSession } from "@/lib/auth";
import { safeRedirect, toPublic } from "@/lib/routes";

type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ next?: string; expired?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: t((await params).locale).login.title, robots: { index: false, follow: false } };
}
export default async function Page({ params, searchParams }: P) {
  const [{ locale }, q] = await Promise.all([params, searchParams]);
  const next = safeRedirect(q.next, "");
  if (await getSession()) redirect(next || toPublic(locale, "/workspace"));
  const d = t(locale);
  return <div className="wrap py-12 md:py-20"><div className="max-w-lg"><h1 className="h-page">{d.login.title}</h1><div className="mt-4"><FormGate f={d.form}><p className="mb-8">{d.login.lead}</p>{q.expired && <p role="alert" className="mb-6 border-l-4 border-amber bg-white p-4">{d.login.expired}</p>}<LoginForm locale={locale} f={d.form} d={d.login} next={next || undefined} /></FormGate></div></div></div>;
}
