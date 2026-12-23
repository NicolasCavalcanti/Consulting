import { eq } from "drizzle-orm";
import { db, orders } from "@/db";

/** The Stripe session id is unguessable and only its buyer has it. Nothing personal is returned. */
export async function GET(req: Request) {
  const session = new URL(req.url).searchParams.get("session");
  if (!session || session.length > 200) return new Response(null, { status: 400 });
  const [o] = await db.select({ status: orders.status }).from(orders).where(eq(orders.providerSessionId, session));
  return o ? Response.json(o) : new Response(null, { status: 404 });
}
