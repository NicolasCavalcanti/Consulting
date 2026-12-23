"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ptToInternal, toPublic } from "@/lib/routes";
import type { Locale } from "@/content/types";

export function MobileMenu({ open, close, children }: { open: string; close: string; children: React.ReactNode }) {
  const [on, setOn] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!on) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOn(false); btn.current?.focus(); } };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [on]);
  return (
    <div className="xl:hidden">
      <button ref={btn} type="button" className="btn btn-2 btn-sm min-h-11" aria-expanded={on} aria-controls="mobile-menu" onClick={() => setOn(!on)}>{on ? close : open}</button>
      <div id="mobile-menu" hidden={!on} className="absolute inset-x-0 top-full z-40 border-b border-line bg-cream shadow-[0_12px_24px_rgb(2_41_79/0.12)]" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOn(false); }}>{children}</div>
    </div>
  );
}

/** Follows the page's own hreflang link, so slugs translate correctly; otherwise maps the route. */
export function LanguageLink({ locale, label }: { locale: Locale; label: string }) {
  const path = usePathname();
  const other: Locale = locale === "pt" ? "en" : "pt";
  // During a rewrite the server sees the internal path (/pt/...); the browser sees the public one.
  const internal = locale === "en" ? path.replace(/^\/en/, "") || "/" : ptToInternal(path.replace(/^\/pt(?=\/|$)/, "") || "/");
  const depth = internal.split("/").filter(Boolean);
  const dynamic = depth.length > 1 && ["solutions", "store", "lab", "insights"].includes(depth[0]) && depth[1] !== "result";
  const fallback = toPublic(other, dynamic ? `/${depth[0]}` : internal);
  return (
    <a href={fallback} lang={other === "pt" ? "pt-BR" : "en"} hrefLang={other === "pt" ? "pt-BR" : "en"} className="text-slate hover:text-navy"
      onClick={(e) => {
        const alt = document.querySelector<HTMLLinkElement>(`link[rel="alternate"][hreflang="${other === "pt" ? "pt-BR" : "en"}"]`)?.href;
        if (alt) { e.preventDefault(); window.location.assign(new URL(alt).pathname + window.location.search); }
        else if (window.location.search && !dynamic) { e.preventDefault(); window.location.assign(fallback + window.location.search); }
      }}>{label}</a>
  );
}

type Attr = Record<string, string>;
const ATTR = "cc_attribution";
export function readAttribution(): Attr {
  try { return JSON.parse(localStorage.getItem(ATTR) ?? "{}").v ?? {}; } catch { return {}; }
}
/** First touch wins for 90 days; a new campaign click replaces it. */
function captureAttribution() {
  try {
    const q = new URLSearchParams(location.search);
    const now: Attr = {};
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid"]) { const v = q.get(k); if (v) now[k] = v.slice(0, 200); }
    const stored = JSON.parse(localStorage.getItem(ATTR) ?? "null") as { at: number; v: Attr } | null;
    if (stored && Date.now() - stored.at < 90 * 864e5 && !Object.keys(now).length) return;
    const ref = document.referrer ? new URL(document.referrer).hostname : "";
    if (ref && ref !== location.hostname) now.referrer = ref;
    now.landing = location.pathname;
    localStorage.setItem(ATTR, JSON.stringify({ at: Date.now(), v: now }));
  } catch { /* storage blocked: attribution is optional */ }
}
declare global { interface Window { dataLayer?: unknown[] } }

export function sendEvent(name: string, locale: string, props: Record<string, string | number> = {}) {
  let sid = "";
  try { sid = sessionStorage.getItem("cc_sid") ?? ""; if (!sid) sessionStorage.setItem("cc_sid", (sid = crypto.randomUUID())); } catch { /* ignore */ }
  const body = JSON.stringify({ name, locale, path: location.pathname, sessionId: sid || undefined, attribution: readAttribution(), props });
  if (!navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" }))) void fetch("/api/events", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  window.dataLayer?.push({ event: name, ...props });
}

export function PageViews({ locale }: { locale: string }) {
  const path = usePathname();
  useEffect(() => { captureAttribution(); sendEvent("page_view", locale); }, [path, locale]);
  return null;
}
export function Track({ name, locale, props }: { name: string; locale: string; props?: Record<string, string | number> }) {
  const sent = useRef(false);
  useEffect(() => { if (!sent.current) { sent.current = true; sendEvent(name, locale, props); } }, [name, locale, props]);
  return null;
}

/** Google tags load only after acceptance (Consent Mode v2, denied by default). */
export function Consent({ gtm, text, accept, reject }: { gtm: string; text: string; accept: string; reject: string }) {
  const [state, setState] = useState<"unknown" | "ask" | "done">("unknown");
  useEffect(() => {
    const saved = localStorage.getItem("cc_consent");
    if (saved === "yes") load(gtm);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the choice only exists in the browser
    setState(saved ? "done" : "ask");
  }, [gtm]);
  if (state !== "ask") return null;
  const choose = (yes: boolean) => { localStorage.setItem("cc_consent", yes ? "yes" : "no"); if (yes) load(gtm); setState("done"); };
  return (
    <section aria-label="Cookies" className="fixed inset-x-0 bottom-0 z-50 border-t-[3px] border-red bg-white">
      <div className="wrap flex flex-wrap items-center justify-between gap-4 py-4"><p className="max-w-2xl">{text}</p><div className="flex gap-3"><button className="btn btn-2 btn-sm" onClick={() => choose(false)}>{reject}</button><button className="btn btn-2 btn-sm" onClick={() => choose(true)}>{accept}</button></div></div>
    </section>
  );
}
function load(id: string) {
  if (document.getElementById("gtm")) return;
  window.dataLayer = window.dataLayer ?? [];
  function gtag(...args: unknown[]) {
    void args;
    // eslint-disable-next-line prefer-rest-params -- GTM only understands the Arguments object
    window.dataLayer!.push(arguments);
  }
  gtag("consent", "default", { ad_storage: "granted", analytics_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" });
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const s = document.createElement("script");
  s.id = "gtm"; s.async = true; s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
  document.head.append(s);
}
