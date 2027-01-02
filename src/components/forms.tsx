"use client";
import Link from "next/link";
import { useSearchParams, type ReadonlyURLSearchParams } from "next/navigation";
import { Suspense, useActionState, useCallback, useEffect, useRef, useState } from "react";
import type { Locale } from "@/content/types";
import type { Dict } from "@/content/ui";
import { emailResult } from "@/app/actions/assessment";
import { bookSlot, cancelSlot, requestLogin, sendBriefing, sendInquiry, sendTicket, startCheckout, unsubscribe, type FormState } from "@/app/actions/public";
import { readAttribution } from "./client";

type F = Dict["form"];
type Opt = { value: string; label: string };
const msg = (f: F, code?: string) => (code ? ((f as Record<string, string>)[code] ?? f.generic) : "");

function Field({ name, label, state, f, optional, help, children }: { name: string; label: string; state: FormState; f: F; optional?: boolean; help?: string; children: (p: { id: string; name: string; "aria-invalid": boolean; "aria-describedby"?: string; defaultValue?: string; required?: boolean }) => React.ReactNode }) {
  const err = state.fields?.[name];
  const id = `f-${name}`;
  const desc = [help && `${id}-h`, err && `${id}-e`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}{optional && <span className="font-normal text-slate"> ({f.optional})</span>}</label>
      {help && <small id={`${id}-h`}>{help}</small>}
      {children({ id, name, "aria-invalid": !!err, "aria-describedby": desc, defaultValue: state.values?.[name] })}
      {err && <p id={`${id}-e`} className="err">{msg(f, err)}</p>}
    </div>
  );
}
const Select = ({ p, options, choose, initial }: { p: { id: string; name: string; defaultValue?: string }; options: Opt[]; choose: string; initial?: string }) => (
  // React resets uncontrolled selects after an action; the key keeps the visitor's choice, and applies a choice that came in the link.
  <select key={p.defaultValue ?? initial} className="input" {...p} defaultValue={p.defaultValue ?? initial ?? ""}><option value="">{choose}</option>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
);
const Honeypot = () => <div className="absolute -left-[9999px]" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>;
function Attribution() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.value = JSON.stringify(readAttribution()); });
  return <input ref={ref} type="hidden" name="attribution" />;
}
function Problem({ state, f }: { state: FormState; f: F }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (state.error) ref.current?.focus(); }, [state]);
  return state.error ? <p ref={ref} tabIndex={-1} role="alert" className="err border-l-4 border-red bg-white p-4 outline-none">{msg(f, state.error)}</p> : null;
}
function Done({ title, children }: { title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return <div className="panel border-t-[3px] border-t-green" role="status"><h2 ref={ref} tabIndex={-1} className="h-section outline-none">{title}</h2><div className="mt-4 grid gap-4">{children}</div></div>;
}
const Marketing = ({ f }: { f: F }) => <label className="check"><input type="checkbox" name="marketing" /><span>{f.marketing}</span></label>;
const Privacy = ({ f, href }: { f: F; href: string }) => <p className="text-[0.9375rem] text-slate">{f.privacy} <Link className="underline underline-offset-4" href={href}>{f.privacyLink}</Link>.</p>;

/** The contact page is one stored file for everyone, so what comes in the link is read in the browser. */
function LinkParams({ onRead }: { onRead: (q: ReadonlyURLSearchParams) => void }) {
  const q = useSearchParams();
  useEffect(() => onRead(q), [q, onRead]);
  return null;
}

export function BriefingForm({ locale, f, c, options, services, problems, privacyHref, submit }: { locale: Locale; f: F; c: Dict["contact"]; options: Record<"role" | "segment" | "size" | "problem" | "urgency" | "investment", Opt[]>; services: Opt[]; problems: Record<string, string>; privacyHref: string; submit: string }) {
  const [state, action, pending] = useActionState(sendBriefing, {});
  const [link, setLink] = useState<{ service?: string; assessment?: string }>({});
  const read = useCallback((q: ReadonlyURLSearchParams) => setLink({ service: q.get("s") ?? undefined, assessment: q.get("a") ?? undefined }), []);
  const service = services.find((s) => s.value === link.service)?.value;
  if (state.ok) return (
    <Done title={c.ok}><p>{c.okText}</p>
      {state.data?.booking && <div><p className="font-bold">{c.okBook}</p><Link className="btn mt-3" href={state.data.booking}>{c.okBookBtn}</Link></div>}
      {state.data?.url && <p>{c.okRec} <Link className="link" href={state.data.url}>{state.data.name}</Link></p>}
    </Done>
  );
  const s = { state, f };
  return (
    <form action={action} noValidate className="grid gap-6">
      <Suspense><LinkParams onRead={read} /></Suspense>
      <Problem {...s} /><Honeypot /><Attribution /><input type="hidden" name="locale" value={locale} />{link.assessment && <input type="hidden" name="assessment" value={link.assessment} />}
      <Field name="problem" label={f.problem} {...s}>{(p) => <Select p={p} options={options.problem} choose={f.choose} initial={Object.keys(problems).find((k) => problems[k] === service)} />}</Field>
      <Field name="description" label={f.description} help={f.descriptionHelp} {...s}>{(p) => <textarea className="input" maxLength={3000} {...p} />}</Field>
      <Field name="goal" label={f.goal} {...s}>{(p) => <input className="input" maxLength={1000} {...p} />}</Field>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field name="urgency" label={f.urgency} {...s}>{(p) => <Select p={p} options={options.urgency} choose={f.choose} />}</Field>
        <Field name="investment" label={f.investment} optional {...s}>{(p) => <Select p={p} options={options.investment} choose={f.choose} />}</Field>
      </div>
      <Field name="service" label={f.service} optional {...s}>{(p) => <Select p={p} options={services} choose={f.serviceAny} initial={service} />}</Field>
      <div className="grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
        <Field name="name" label={f.name} {...s}>{(p) => <input className="input" autoComplete="name" {...p} />}</Field>
        <Field name="email" label={f.workEmail} {...s}>{(p) => <input className="input" type="email" autoComplete="email" {...p} />}</Field>
        <Field name="company" label={f.company} {...s}>{(p) => <input className="input" autoComplete="organization" {...p} />}</Field>
        <Field name="role" label={f.role} {...s}>{(p) => <Select p={p} options={options.role} choose={f.choose} />}</Field>
        <Field name="segment" label={f.segment} optional {...s}>{(p) => <Select p={p} options={options.segment} choose={f.choose} />}</Field>
        <Field name="size" label={f.size} optional {...s}>{(p) => <Select p={p} options={options.size} choose={f.choose} />}</Field>
      </div>
      <Marketing f={f} /><Privacy f={f} href={privacyHref} />
      <button className="btn justify-self-start" disabled={pending}>{pending ? f.sending : submit}</button>
    </form>
  );
}

export function InquiryForm({ locale, f, r, privacyHref }: { locale: Locale; f: F; r: Dict["recruit"]; privacyHref: string }) {
  const [state, action, pending] = useActionState(sendInquiry, {});
  if (state.ok) return <Done title={r.ok}><p>{r.okText}</p></Done>;
  const s = { state, f };
  const opts = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));
  return (
    <form action={action} noValidate className="grid gap-6">
      <Problem {...s} /><Honeypot /><input type="hidden" name="locale" value={locale} />
      <Field name="roleTitle" label={r.roleTitle} {...s}>{(p) => <input className="input" {...p} />}</Field>
      <Field name="description" label={r.description} {...s}>{(p) => <textarea className="input" maxLength={4000} {...p} />}</Field>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field name="workMode" label={r.mode} {...s}>{(p) => <Select p={p} options={opts(r.modes)} choose={f.choose} />}</Field>
        <Field name="contractType" label={r.contract} optional {...s}>{(p) => <Select p={p} options={opts(r.contracts)} choose={f.choose} />}</Field>
        <Field name="location" label={r.location} optional {...s}>{(p) => <input className="input" {...p} />}</Field>
        <Field name="timezone" label={r.timezone} optional {...s}>{(p) => <input className="input" {...p} />}</Field>
        <Field name="compensation" label={r.pay} optional {...s}>{(p) => <input className="input" {...p} />}</Field>
        <Field name="link" label={r.link} optional {...s}>{(p) => <input className="input" type="url" {...p} />}</Field>
      </div>
      <div className="grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
        <Field name="name" label={r.recruiter} {...s}>{(p) => <input className="input" autoComplete="name" {...p} />}</Field>
        <Field name="company" label={f.company} {...s}>{(p) => <input className="input" autoComplete="organization" {...p} />}</Field>
        <Field name="email" label={f.email} {...s}>{(p) => <input className="input" type="email" autoComplete="email" {...p} />}</Field>
      </div>
      <Privacy f={f} href={privacyHref} />
      <button className="btn justify-self-start" disabled={pending}>{pending ? f.sending : r.send}</button>
    </form>
  );
}

export function TicketForm({ locale, f, d, email, privacyHref }: { locale: Locale; f: F; d: Dict["support"]; email?: string; privacyHref: string }) {
  const [state, action, pending] = useActionState(sendTicket, {});
  if (state.ok) return <Done title={d.ok}><p>{d.okText}</p></Done>;
  const s = { state, f };
  return (
    <form action={action} noValidate className="grid gap-6">
      <Problem {...s} /><Honeypot /><input type="hidden" name="locale" value={locale} />
      <Field name="kind" label={d.kind} {...s}>{(p) => <Select p={p} options={Object.entries(d.kinds).map(([value, label]) => ({ value, label }))} choose={f.choose} />}</Field>
      <Field name="email" label={f.email} {...s}>{(p) => <input className="input" type="email" autoComplete="email" {...p} defaultValue={p.defaultValue ?? email} />}</Field>
      <Field name="orderNumber" label={d.order} optional {...s}>{(p) => <input className="input" {...p} />}</Field>
      <Field name="message" label={d.message} {...s}>{(p) => <textarea className="input" maxLength={3000} {...p} />}</Field>
      <Privacy f={f} href={privacyHref} />
      <button className="btn justify-self-start" disabled={pending}>{pending ? f.sending : d.send}</button>
    </form>
  );
}

export function LoginForm({ locale, f, d, next }: { locale: Locale; f: F; d: Dict["login"]; next?: string }) {
  const [state, action, pending] = useActionState(requestLogin, {});
  if (state.ok) return <Done title={d.title}><p>{d.sent}</p></Done>;
  const s = { state, f: { ...f, disabled: d.disabled } as F };
  return (
    <form action={action} noValidate className="grid gap-6">
      <Problem {...s} /><Honeypot /><input type="hidden" name="locale" value={locale} />{next && <input type="hidden" name="next" value={next} />}
      <Field name="email" label={f.email} {...s}>{(p) => <input className="input" type="email" autoComplete="email" {...p} />}</Field>
      <button className="btn justify-self-start" disabled={pending}>{pending ? f.sending : d.send}</button>
    </form>
  );
}

export function EmailResultForm({ locale, id, text }: { locale: Locale; id: string; text: F & { btn: string; ok: string } }) {
  const [state, action, pending] = useActionState(emailResult, {});
  if (state.ok) return <p role="status" className="mt-4 font-bold text-green">{text.ok}</p>;
  return (
    <form action={action} noValidate className="mt-4 grid gap-4">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="locale" value={locale} />
      <div className="field"><label htmlFor="r-email">{text.email}</label><input id="r-email" name="email" type="email" autoComplete="email" className="input" aria-invalid={!!state.error} aria-describedby={state.error ? "r-err" : undefined} />{state.error && <p id="r-err" className="err">{state.error === "invalid" ? text.email_invalid : state.error === "rate" ? text.too_many : text.generic}</p>}</div>
      <Marketing f={text} />
      <button className="btn btn-2" disabled={pending}>{pending ? text.sending : text.btn}</button>
    </form>
  );
}

export function CheckoutForm({ locale, f, d, product, currencies, assessment, hrefs }: { locale: Locale; f: F; d: Dict["checkout"]; product: string; currencies: { value: string; label: string }[]; assessment?: string; hrefs: { terms: string; refund: string } }) {
  const [state, action, pending] = useActionState(startCheckout, {});
  const s = { state, f: { ...f, disabled: d.disabled, provider: d.provider, unavailable: d.unavailable } as F };
  return (
    <form action={action} noValidate className="grid gap-6">
      <Problem {...s} /><Attribution /><input type="hidden" name="locale" value={locale} /><input type="hidden" name="product" value={product} />{assessment && <input type="hidden" name="assessment" value={assessment} />}
      {currencies.length > 1 ? <Field name="currency" label={d.currency} {...s}>{(p) => <Select p={p} options={currencies} choose={f.choose} initial={currencies[0].value} />}</Field> : <input type="hidden" name="currency" value={currencies[0].value} />}
      <Field name="name" label={d.name} {...s}>{(p) => <input className="input" autoComplete="name" {...p} />}</Field>
      <Field name="email" label={d.email} help={d.emailHelp} {...s}>{(p) => <input className="input" type="email" autoComplete="email" {...p} />}</Field>
      <Field name="company" label={d.company} {...s}>{(p) => <input className="input" autoComplete="organization" {...p} />}</Field>
      <div><label className="check"><input type="checkbox" name="terms" aria-invalid={!!state.fields?.terms} /><span>{d.terms} <Link className="underline underline-offset-4" target="_blank" href={hrefs.terms}>{d.termsLink}</Link> {d.and} <Link className="underline underline-offset-4" target="_blank" href={hrefs.refund}>{d.refundLink}</Link>.</span></label>{state.fields?.terms && <p className="err mt-1">{f.required}</p>}</div>
      <button className="btn" disabled={pending}>{pending ? f.sending : d.pay}</button>
      <p className="text-[0.9375rem] text-slate">{d.secure}</p>
    </form>
  );
}

export function BookingForm({ locale, slots, token, mode, d, f, locTag }: { locale: Locale; slots: string[]; token: string; mode: "new" | "move"; d: Dict["booking"]; f: F; locTag: string }) {
  const [state, action, pending] = useActionState(bookSlot, {});
  const [tz, setTz] = useState("America/Sao_Paulo");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the time zone is only known in the browser
  useEffect(() => { setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo"); }, []);
  const fmt = (o: Intl.DateTimeFormatOptions, v: string) => new Intl.DateTimeFormat(locTag, { timeZone: tz, ...o }).format(new Date(v));
  if (state.ok) return <Done title={d.ok}><p className="text-lg font-bold">{fmt({ dateStyle: "full", timeStyle: "short" }, state.data!.at!)}</p><p>{d.okText}</p><p><Link className="link" href={state.data!.manage!}>{d.reschedule}</Link></p></Done>;
  if (!slots.length) return <p className="panel">{d.none}</p>;
  const days = new Map<string, string[]>();
  for (const s of slots) { const k = fmt({ weekday: "long", day: "numeric", month: "long" }, s); days.set(k, [...(days.get(k) ?? []), s]); }
  return (
    <form action={action} className="grid gap-8">
      <Problem state={state} f={{ ...f, taken: d.taken, forbidden: d.past } as F} />
      <input type="hidden" name="locale" value={locale} /><input type="hidden" name="token" value={token} /><input type="hidden" name="mode" value={mode} /><input type="hidden" name="timezone" value={tz} />
      <p className="text-slate">{d.tz}: {tz.replace(/_/g, " ")}</p>
      {[...days].map(([day, list]) => (
        <fieldset key={day}><legend className="font-bold text-navy first-letter:uppercase">{day}</legend><div className="mt-3 flex flex-wrap gap-2.5">{list.map((s) => (
          <label key={s} className="flex min-h-12 min-w-24 cursor-pointer items-center justify-center rounded-md border border-line bg-white px-4 font-bold has-checked:border-navy has-checked:bg-navy has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-red"><input type="radio" name="slot" value={s} required className="sr-only" />{fmt({ hour: "2-digit", minute: "2-digit" }, s)}</label>
        ))}</div></fieldset>
      ))}
      <button className="btn justify-self-start" disabled={pending}>{pending ? f.sending : d.confirm}</button>
    </form>
  );
}
export function CancelBooking({ token, d }: { token: string; d: Dict["booking"] }) {
  const [state, action, pending] = useActionState(cancelSlot, {});
  if (state.ok) return <p role="status" className="font-bold">{d.canceled}</p>;
  return <form action={action}><input type="hidden" name="token" value={token} /><button className="btn btn-2" disabled={pending}>{d.cancel}</button>{state.error && <p className="err">{d.past}</p>}</form>;
}
export function UnsubscribeForm({ e, tk, d }: { e: string; tk: string; d: Dict["unsubscribe"] }) {
  const [state, action, pending] = useActionState(unsubscribe, {});
  if (state.ok) return <p role="status">{d.ok}</p>;
  if (state.error) return <p role="alert">{d.bad}</p>;
  return <form action={action} className="grid gap-6"><p>{d.ask.replace("{email}", e)}</p><input type="hidden" name="e" value={e} /><input type="hidden" name="t" value={tk} /><button className="btn justify-self-start" disabled={pending}>{d.btn}</button></form>;
}
