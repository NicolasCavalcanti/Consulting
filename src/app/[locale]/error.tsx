"use client";
import { usePathname } from "next/navigation";
import { t } from "@/content/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const d = t(/^\/en(\/|$)/.test(usePathname()) ? "en" : "pt").error;
  return <div className="wrap py-20" role="alert"><h1 className="h-page">{d.title}</h1><p className="lead mt-4">{d.text}</p><button className="btn mt-8" onClick={reset}>{d.retry}</button></div>;
}
