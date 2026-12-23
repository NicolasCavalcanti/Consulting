import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { formatDate, getLinker } from "@/lib/catalog";
import { deliverableAssets } from "@/lib/orders";
import { toPublic } from "@/lib/routes";
import type { library } from "@/lib/workspace";

const size = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
export async function ProductCard({ row, locale, compact }: { row: Awaited<ReturnType<typeof library>>[number]; locale: Locale; compact?: boolean }) {
  const { ent, product, order, job, doc } = row;
  const d = t(locale).ws;
  const c = product.content[locale];
  const active = ent.status === "active";
  const assets = active && product.deliveryType === "static_download" ? await deliverableAssets(product.id, product.version) : [];
  const link = await getLinker(locale);
  const report = product.deliveryType === "personalized_report";
  return (
    <article className="panel" data-testid="product-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-xl font-black">{c.name}</h2><p className="text-[0.9375rem] text-slate">{d.version} {report ? ent.productVersion : product.version}. {d.bought} {formatDate(order.createdAt, locale)}</p></div>
      {!active ? <p className="mt-4 font-bold">{ent.status === "suspended" ? d.suspended : d.revoked}</p> : report ? (
        doc?.id ? <a className="btn mt-5" href={`/api/files/${doc.fileId}?e=${ent.id}`}>{d.download} PDF ({size(doc.size ?? 0)})</a>
          : job ? <p className="mt-4" role="status">{job.status === "failed" ? d.failedGen : job.lastError ? d.retrying : d.generating}</p>
          : !ent.assessmentSessionId ? <><p className="mt-4">{d.needAssessText}</p><Link className="btn mt-4" href={`${link("/lab/@project-health-check")}?for=${ent.id}`}>{d.needAssess}</Link></>
          : <Link className="btn mt-5" href={toPublic(locale, `/workspace/report?id=${ent.id}`)}>{d.completeInputs}</Link>
      ) : <ul className="mt-4">{assets.map((a) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3"><span><strong className="text-navy">{a.label}</strong><span className="block text-[0.9375rem] text-slate">{a.name}, {size(a.size)}</span></span><a className="btn btn-2 btn-sm" href={`/api/files/${a.fileId}?e=${ent.id}`}>{d.download}<span className="sr-only">: {a.label}</span></a></li>)}</ul>}
      {!compact && <div className="faq mt-6"><details><summary>{d.usage}</summary><ol className="steps pb-2">{c.usage.map((u) => <li key={u}>{u}</li>)}</ol></details><details><summary>{d.license}</summary><p>{c.license}</p></details></div>}
    </article>
  );
}
