import Link from "next/link";

export const Title = ({ children, note }: { children: React.ReactNode; note?: React.ReactNode }) => <header className="mb-7"><h1 className="text-[1.75rem] leading-tight font-black tracking-tight">{children}</h1>{note && <p className="mt-1.5 max-w-[70ch] text-slate">{note}</p>}</header>;
export const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="mt-9 mb-3 text-xl font-bold">{children}</h2>;
export function Table({ head, rows, empty = "Nenhum registro." }: { head: string[]; rows: React.ReactNode[][]; empty?: string }) {
  if (!rows.length) return <p className="panel text-slate">{empty}</p>;
  return <div className="panel overflow-x-auto !py-2"><table className="tbl"><thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
}
export const Tabs = ({ base, param, value, items }: { base: string; param: string; value: string; items: [string, string][] }) => (
  <nav aria-label="Filtro" className="mb-5 flex flex-wrap gap-x-5">{items.map(([v, l]) => <Link key={v} href={`${base}?${param}=${v}`} aria-current={v === value ? "page" : undefined} className={`flex min-h-10 items-center border-b-2 ${v === value ? "border-red font-bold text-navy" : "border-transparent text-slate"}`}>{l}</Link>)}</nav>
);
type F = { name: string; label: string; value?: string | number | null; hint?: string; type?: string; rows?: number; required?: boolean; options?: [string, string][]; accept?: string };
export function Field({ name, label, value, hint, type = "text", rows, options, required, accept }: F) {
  const id = `f-${name}`;
  const common = { id, name, required, className: "input", "aria-describedby": hint ? `${id}-h` : undefined, defaultValue: value ?? "" };
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      {options ? <select {...common}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        : rows ? <textarea {...common} rows={rows} style={{ minHeight: 0 }} />
          : type === "file" ? <input id={id} name={name} type="file" accept={accept} required={required} className="input" /> : <input {...common} type={type} />}
      {hint && <small id={`${id}-h`}>{hint}</small>}
    </div>
  );
}
export const Check = ({ name, label, on }: { name: string; label: string; on?: boolean }) => <label className="check"><input type="checkbox" name={name} defaultChecked={on} /><span>{label}</span></label>;
export const Hidden = ({ v }: { v: Record<string, string> }) => <>{Object.entries(v).map(([k, x]) => <input key={k} type="hidden" name={k} value={x} />)}</>;
export const Dl = ({ rows }: { rows: [string, React.ReactNode][] }) => <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[13rem_1fr]">{rows.filter(([, v]) => v !== "" && v != null).map(([k, v]) => <div key={k} className="contents"><dt className="font-bold text-navy">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>;
