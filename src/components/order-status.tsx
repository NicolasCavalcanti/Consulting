"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Dict } from "@/content/ui";

export function OrderStatus({ session, initial, number, report, d, login }: { session: string; initial: string; number: string; report: boolean; d: Dict["confirm"]; login: string }) {
  const [status, setStatus] = useState(initial);
  useEffect(() => {
    if (status !== "pending_payment") return;
    let n = 0;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try { const r = await fetch(`/api/orders/status?session=${encodeURIComponent(session)}`, { cache: "no-store" }); if (r.ok) { const s = (await r.json()).status; if (s !== "pending_payment") return setStatus(s); } } catch { /* offline: try again */ }
      if (++n < 60) timer = setTimeout(poll, Math.min(3000 + n * 500, 15000));
    };
    timer = setTimeout(poll, 2000);
    return () => clearTimeout(timer);
  }, [status, session]);
  const ok = ["paid", "processing", "delivered"].includes(status);
  return (
    <div aria-live="polite"><p className="text-slate">{d.order} {number}</p><p className={`mt-3 text-lg ${ok ? "font-bold text-green" : ""}`} data-testid="order-status">{ok ? (report ? d.paidReport : d.paid) : status === "pending_payment" ? d.waiting : d.failed}</p>{ok && <Link className="btn btn-2 mt-6" href={login}>{d.login}</Link>}</div>
  );
}
