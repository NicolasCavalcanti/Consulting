import type { Dict } from "@/content/ui";
import { emailReady } from "@/lib/env";
import { getSetting } from "@/lib/settings";

/** A form opens only when somebody will be told about each message. Until then, visitors get the address to write to. */
export async function FormGate({ f, children }: { f: Dict["form"]; children: React.ReactNode }) {
  if (emailReady()) return children;
  const { email } = await getSetting("company");
  return <div className="panel self-start"><h2 className="h-item">{f.closedTitle}</h2><p className="mt-3">{f.closedText}</p><a className="btn mt-5" href={`mailto:${email}`}>{email}</a></div>;
}
