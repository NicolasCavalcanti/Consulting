"use client";
import { useActionState } from "react";
import { confirmMfa } from "@/app/actions/admin";

export function MfaForm() {
  const [state, action, pending] = useActionState(confirmMfa, {});
  return <form action={action} className="mt-6 grid gap-4"><div className="field"><label htmlFor="code">Código de 6 dígitos</label><input id="code" name="code" className="input max-w-44 text-xl tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus /></div>{state.error && <p role="alert" className="err">{state.error}</p>}<button className="btn justify-self-start" disabled={pending}>Confirmar</button></form>;
}
