"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@/content/ui";

export default function NotFound() {
  const en = /^\/en(\/|$)/.test(usePathname());
  const d = t(en ? "en" : "pt");
  return <div className="wrap py-20 md:py-28"><h1 className="h-page">{d.notFound.title}</h1><p className="lead mt-4">{d.notFound.text}</p><p className="mt-8 flex flex-wrap gap-3"><Link className="btn" href={en ? "/en" : "/"}>{d.notFound.home}</Link><Link className="btn btn-2" href={en ? "/en/solutions" : "/solucoes"}>{d.cta.explore}</Link></p></div>;
}
