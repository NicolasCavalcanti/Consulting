import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, entitlements, files, generatedDocuments, productAssets, products } from "@/db";
import { getAdmin, getSession } from "@/lib/auth";
import { hmac, safeEqual } from "@/lib/crypto";
import { audit, track } from "@/lib/ops";

const TTL = 120;
const sign = (id: string, user: string, exp: number) => hmac("download", `${id}.${user}.${exp}`);

/**
 * Two steps: (1) check ownership and redirect to a signed address valid for 2 minutes; (2) check signature and session, then stream.
 * A leaked address is useless without the owner's session (CA-007).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const q = new URL(req.url).searchParams;
  const s = await getSession();
  if (!s) return new Response("Unauthorized", { status: 401 });
  if (!z.uuid().safeParse(id).success) return new Response("Not found", { status: 404 });
  const uid = s.user.id;
  const sig = q.get("sig");
  if (sig) {
    const exp = Number(q.get("exp"));
    if (!(exp > Date.now() / 1000) || !safeEqual(sig, sign(id, uid, exp))) return new Response("Expired", { status: 403 });
    const [f] = await db.select().from(files).where(eq(files.id, id));
    if (!f) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(f.data), { headers: { "Content-Type": f.mime, "Content-Length": String(f.size), "Content-Disposition": `attachment; filename="${f.name.replace(/[^\w.\- ]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(f.name)}` } });
  }
  if (q.get("admin") === "1") {
    const me = await getAdmin();
    if (!me) return new Response("Not found", { status: 404 });
    await audit(me.id, "download", "file", id);
    const exp = Math.floor(Date.now() / 1000) + TTL;
    return new Response(null, { status: 302, headers: { Location: `/api/files/${id}?exp=${exp}&sig=${sign(id, uid, exp)}` } });
  }
  const ent = q.get("e");
  if (!ent || !z.uuid().safeParse(ent).success) return new Response("Not found", { status: 404 });
  const own = and(eq(entitlements.id, ent), eq(entitlements.userId, uid), eq(entitlements.status, "active"));
  const [doc] = await db.select({ key: products.key }).from(generatedDocuments).innerJoin(entitlements, eq(entitlements.id, generatedDocuments.entitlementId)).innerJoin(products, eq(products.id, entitlements.productId)).where(and(eq(generatedDocuments.fileId, id), own));
  const [asset] = doc ? [doc] : await db.select({ key: products.key }).from(productAssets).innerJoin(entitlements, eq(entitlements.productId, productAssets.productId)).innerJoin(products, eq(products.id, productAssets.productId)).where(and(eq(productAssets.fileId, id), own));
  // 404 rather than 403: does not reveal that the file exists.
  if (!asset) return new Response("Not found", { status: 404 });
  await track("product_downloaded", { props: { product: asset.key } });
  const exp = Math.floor(Date.now() / 1000) + TTL;
  return new Response(null, { status: 302, headers: { Location: `/api/files/${id}?exp=${exp}&sig=${sign(id, uid, exp)}` } });
}
