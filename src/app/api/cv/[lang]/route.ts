import { eq } from "drizzle-orm";
import { db, files } from "@/db";
import { getSetting } from "@/lib/settings";

/** Public on purpose: only files the founder chose as CV in the admin panel. */
export async function GET(_: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const f = await getSetting("founder");
  const id = lang === "en" ? f.cvEnFileId : lang === "pt" ? f.cvPtFileId : "";
  const [file] = id ? await db.select().from(files).where(eq(files.id, id)) : [];
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.data), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="Nicolas-Cavalcanti-CV-${lang}.pdf"` } });
}
