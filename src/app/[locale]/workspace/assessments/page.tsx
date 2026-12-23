import Link from "next/link";
import { redirect } from "next/navigation";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { getSession } from "@/lib/auth";
import { visibleQuestions } from "@/lib/assessment/engine";
import { formatDate } from "@/lib/catalog";
import { toPublic } from "@/lib/routes";
import { assessmentsOf } from "@/lib/workspace";

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const s = await getSession();
  if (!s) redirect(toPublic(locale, "/login"));
  const d = t(locale);
  const rows = await assessmentsOf(s.user.id);
  const show = (q: (typeof rows)[number]["def"]["questions"][number], v: string | number | boolean) => q.type === "scale" || q.type === "choice" ? (q.options.find((o) => o.value === v)?.label[locale] ?? String(v)) : q.type === "boolean" ? (v ? d.quiz.yes : d.quiz.no) : String(v);
  return <><h1 className="h-page mb-8">{d.ws.assessments}</h1>{rows.length ? <div className="grid gap-5">{rows.map((r) => (
    <article key={r.s.id} className="panel"><div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="h-item">{r.def.title[locale]}</h2><p className="text-[0.9375rem] text-slate">{formatDate(r.s.createdAt, locale)}. {d.ws.version} {r.version}</p></div>
      <p className="mt-3">{r.s.result ? <Link className="link" href={toPublic(locale, `/lab/result?id=${r.s.id}`)}>{d.ws.view}: {r.s.result.score} {d.result.of}</Link> : r.s.status === "in_progress" && r.s.draftForEntitlement ? <Link className="link" href={toPublic(locale, `/workspace/report?id=${r.s.draftForEntitlement}`)}>{d.ws.inProgress}. {d.ws.resume}</Link> : null}</p>
      <div className="faq mt-4"><details><summary>{d.ws.answers}</summary><dl className="grid gap-3 pb-4">{visibleQuestions(r.def, r.s.answers).filter((q) => r.s.answers[q.id] !== undefined).map((q) => <div key={q.id}><dt className="text-slate">{q.label[locale]}</dt><dd className="font-bold">{show(q, r.s.answers[q.id])}</dd></div>)}</dl></details></div>
    </article>))}</div> : <p>{d.ws.noAssess}</p>}</>;
}
