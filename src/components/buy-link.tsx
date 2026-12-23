"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

/** Carries the assessment the visitor just completed into the checkout; the page itself stays static. */
function Inner({ href, label }: { href: string; label: string }) {
  const a = useSearchParams().get("a");
  return <Link className="btn mt-5 w-full" prefetch={false} href={a ? `${href}&a=${encodeURIComponent(a)}` : href}>{label}</Link>;
}
export const BuyLink = (p: { href: string; label: string }) => <Suspense fallback={<Link className="btn mt-5 w-full" prefetch={false} href={p.href}>{p.label}</Link>}><Inner {...p} /></Suspense>;
