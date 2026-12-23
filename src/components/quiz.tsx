"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Answers, Dimension, Question } from "@/lib/assessment/types";
import type { Locale } from "@/content/types";
import type { Dict } from "@/content/ui";
import { saveProgress, submitAssessment, submitIntake } from "@/app/actions/assessment";
import { readAttribution, sendEvent } from "./client";

type Props = {
  locale: Locale; assessmentKey: string; version: string; questions: Question[]; dimensions: Dimension[]; text: Dict["quiz"];
  resultPath?: string; initial?: Answers; entitlementId?: string; canSave?: boolean;
};
const visible = (qs: Question[], a: Answers) => qs.filter((q) => {
  if (!q.showIf) return true;
  const v = a[q.showIf.question];
  const w = q.showIf.value;
  if (v === undefined) return false;
  return q.showIf.op === "eq" ? v === w : q.showIf.op === "neq" ? v !== w : q.showIf.op === "gte" ? Number(v) >= Number(w) : Number(v) <= Number(w);
});

/** One renderer for every questionnaire. The server validates and scores; nothing here is trusted. */
export function Quiz({ locale, assessmentKey, version, questions, dimensions, text, resultPath, initial, entitlementId, canSave }: Props) {
  const router = useRouter();
  const query = useSearchParams();
  const key = `cc_quiz_${assessmentKey}_${version}_${entitlementId ?? ""}`;
  const [answers, setAnswers] = useState<Answers>(initial ?? {});
  const [i, setI] = useState(0);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const list = useMemo(() => visible(questions, answers), [questions, answers]);
  const q = list[Math.min(i, list.length - 1)];
  const last = i >= list.length - 1;
  const value = answers[q.id];

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Answers | null;
      const base = { ...initial, ...saved };
      if (Object.keys(base).length) {
        const firstOpen = visible(questions, base).findIndex((x) => base[x.id] === undefined && x.required !== false);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- progress only exists in the browser
        setAnswers(base); setI(firstOpen < 0 ? visible(questions, base).length - 1 : firstOpen);
        if (saved && Object.keys(saved).length) setNote(text.restored);
      }
    } catch { /* storage unavailable */ }
  }, [key, initial, questions, text.restored]);
  useEffect(() => { if (moved.current) heading.current?.focus(); }, [i]);

  const set = (v: string | number | boolean) => {
    if (!Object.keys(answers).length) sendEvent("assessment_started", locale, { assessment: assessmentKey });
    const next = { ...answers, [q.id]: v };
    setAnswers(next); setError(""); setNote("");
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const go = (to: number) => { moved.current = true; setNote(""); setError(""); setI(to); };
  const restart = () => { localStorage.removeItem(key); setAnswers({}); go(0); };

  function check(): boolean {
    if ((value === undefined || value === "") && q.required !== false) { setError(text.required); return false; }
    if ((q.type === "number" || q.type === "money") && value !== undefined && value !== "") {
      const n = Number(value);
      if (!Number.isFinite(n) || n < q.min || n > q.max) { setError(`${text.invalid} (${q.min} – ${q.max})`); return false; }
    }
    return true;
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!check()) return;
    if (!last) return go(i + 1);
    start(async () => {
      try {
        const res = entitlementId
          ? await submitIntake({ entitlementId, answers })
          : await submitAssessment({ key: assessmentKey, version, locale, answers, attribution: readAttribution(), entitlementId: query.get("for") ?? undefined });
        if ("error" in res) return setError(text.error);
        localStorage.removeItem(key);
        router.push("redirect" in res && res.redirect ? res.redirect : `${resultPath}?id=${res.id}`);
        router.refresh();
      } catch { setError(text.error); }
    });
  }

  const dim = q.type === "scale" ? dimensions.find((d) => d.id === q.dimension) : undefined;
  const options = q.type === "scale" || q.type === "choice" ? q.options.map((o) => ({ value: o.value as string | number | boolean, label: o.label[locale] }))
    : q.type === "boolean" ? [{ value: true, label: text.yes }, { value: false, label: text.no }] : null;
  const errId = error ? "quiz-error" : undefined;
  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-2xl" aria-busy={pending}>
      <div className="flex items-baseline justify-between gap-4 text-[0.9375rem] text-slate"><p aria-live="polite">{text.progress.replace("{n}", String(i + 1)).replace("{t}", String(list.length))}</p>{dim && <p className="font-bold text-navy">{dim.name[locale]}</p>}</div>
      <div className="mt-2 h-1.5 bg-soft" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={i + 1} aria-label={text.progress.replace("{n}", String(i + 1)).replace("{t}", String(list.length))}><div className="h-full bg-red transition-[width]" style={{ width: `${((i + 1) / list.length) * 100}%` }} /></div>
      {note && <p className="mt-5 text-[0.9375rem] text-slate" role="status">{note} <button type="button" className="link" onClick={restart}>{text.restart}</button></p>}
      <fieldset className="mt-8 min-h-[23rem]" aria-describedby={errId}>
        <legend className="contents"><h2 ref={heading} tabIndex={-1} id="quiz-q" className="text-[1.625rem] leading-tight font-black outline-none">{q.label[locale]}</h2></legend>
        {q.help && <p className="mt-2 text-slate">{q.help[locale]}</p>}
        {options ? (
          <div className="mt-6 grid gap-2.5">
            {options.map((o) => (
              <label key={String(o.value)} className="flex min-h-[54px] cursor-pointer items-center gap-4 rounded-md border border-line bg-cream px-4 py-3 hover:border-navy has-checked:border-navy has-checked:bg-navy has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-red">
                <input type="radio" name={q.id} className="size-5 shrink-0 accent-navy has-checked:accent-white" checked={value === o.value} onChange={() => set(o.value)} />
                <span>{o.label}</span>
              </label>
            ))}
          </div>
        ) : (
          <div className="mt-6 flex max-w-md items-center gap-3">
            {q.type === "text" && q.multiline
              ? <textarea className="input" aria-labelledby="quiz-q" aria-invalid={!!error} maxLength={q.maxLength} value={String(value ?? "")} onChange={(e) => set(e.target.value)} />
              : <input className="input" aria-labelledby="quiz-q" aria-invalid={!!error} inputMode={q.type === "text" ? undefined : "decimal"} maxLength={q.type === "text" ? q.maxLength : 12} value={String(value ?? "")} onChange={(e) => set(q.type === "text" ? e.target.value : e.target.value.replace(",", ".").replace(/[^\d.]/g, ""))} />}
            {q.type === "number" && q.unit && <span className="text-slate">{q.unit[locale]}</span>}
            {q.type === "money" && <span className="text-slate">{q.currency}</span>}
          </div>
        )}
      </fieldset>
      <p id="quiz-error" className="err min-h-7" role="alert">{error}</p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <button type="button" className="btn btn-2" onClick={() => go(i - 1)} disabled={i === 0 || pending}>{text.back}</button>
        <button className="btn" disabled={pending}>{pending ? text.sending : last ? (entitlementId ? text.send : text.finish) : text.next}</button>
      </div>
      {canSave && entitlementId && <p className="mt-6 text-right"><button type="button" className="link" disabled={pending} onClick={() => start(async () => { const r = await saveProgress({ entitlementId, answers }); setNote("ok" in r ? text.saved : text.error); })}>{text.save}</button></p>}
      <p className="mt-6 text-[0.9375rem] text-slate">{text.confidential}</p>
    </form>
  );
}
