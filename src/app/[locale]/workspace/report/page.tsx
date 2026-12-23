import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { Quiz } from "@/components/quiz";
import { getSession } from "@/lib/auth";
import { getAssessment } from "@/lib/catalog";
import { toPublic } from "@/lib/routes";
import { findDraft, library } from "@/lib/workspace";

export default async function Page({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ id?: string }> }) {
  const [{ locale }, { id }] = await Promise.all([params, searchParams]);
  const s = await getSession();
  if (!s) redirect(toPublic(locale, "/login"));
  const row = (await library(s.user.id)).find((i) => i.ent.id === id && i.ent.status === "active");
  if (!row) notFound();
  if (row.ent.intakeSessionId || !row.ent.assessmentSessionId) redirect(toPublic(locale, "/workspace/products"));
  const [def, draft] = await Promise.all([getAssessment("project-intelligence-intake"), findDraft(s.user.id, row.ent.id)]);
  const x = def!.v.definition;
  return <><h1 className="h-section">{x.title[locale]}</h1><p className="mt-3 mb-10 max-w-[60ch]">{x.description[locale]}</p><Suspense><Quiz locale={locale} assessmentKey={x.key} version={x.version} questions={x.questions} dimensions={[]} text={t(locale).quiz} entitlementId={row.ent.id} initial={draft?.answers} canSave /></Suspense></>;
}
