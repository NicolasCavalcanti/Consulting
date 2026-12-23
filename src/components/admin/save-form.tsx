"use client";
import { useActionState } from "react";
import type { AdminState } from "@/app/actions/admin";

/** Wraps any admin action with pending, success and failure states. */
export function SaveForm({ action, label = "Salvar", children, className = "grid gap-5", confirm, small }: { action: (s: AdminState, f: FormData) => Promise<AdminState>; label?: string; children?: React.ReactNode; className?: string; confirm?: string; small?: boolean }) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form action={run} className={className}>
      {children}
      {confirm && <label className="check text-[0.9375rem]"><input type="checkbox" required /><span>{confirm}</span></label>}
      <div className="flex flex-wrap items-center gap-4"><button className={`btn ${small ? "btn-2 btn-sm" : ""}`} disabled={pending}>{pending ? "Salvando" : label}</button>
        <p aria-live="polite" className={state.error ? "err" : "font-bold text-green"}>{state.error ?? state.ok}</p></div>
    </form>
  );
}
