import type Stripe from "stripe";
import { stripeConfig } from "@/lib/env";
import { log, raiseException } from "@/lib/ops";
import { handleStripeEvent } from "@/lib/orders";
import { verifyWebhook } from "@/lib/payments";

export async function POST(req: Request) {
  if (!stripeConfig()) return new Response("Payments are disabled", { status: 503 });
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = verifyWebhook(body, req.headers.get("stripe-signature") ?? "");
  } catch {
    log("warn", "webhook_bad_signature");
    return new Response("Invalid signature", { status: 400 });
  }
  try {
    return Response.json({ result: await handleStripeEvent(event) });
  } catch (err) {
    log("error", "webhook_failed", { id: event.id, type: event.type, err: String(err) });
    await raiseException("payment", `webhook:${event.id}`, `Evento ${event.type} (${event.id}) falhou: ${String(err).slice(0, 400)}. A Stripe reenvia automaticamente.`, event.id).catch(() => {});
    return new Response("Processing failed", { status: 500 });
  }
}
