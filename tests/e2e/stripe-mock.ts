import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import Stripe from "stripe";

/** Stands in for Stripe's API and hosted page. Webhooks are signed with the real algorithm and sent to the app. */
const APP = process.env.NEXT_PUBLIC_SITE_URL!;
const sessions = new Map<string, { success: string; cancel: string; amount: number; currency: string }>();
const signer = new Stripe("sk_test_local");
const send = (type: string, object: object) => {
  const payload = JSON.stringify({ id: `evt_${randomUUID()}`, object: "event", type, data: { object } });
  return fetch(`${APP}/api/stripe/webhook`, { method: "POST", body: payload, headers: { "stripe-signature": signer.webhooks.generateTestHeaderString({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET! }) } });
};
createServer(async (req, res) => {
  const url = new URL(req.url!, "http://localhost:3199");
  let body = "";
  for await (const c of req) body += c;
  if (req.method === "POST" && url.pathname === "/v1/checkout/sessions") {
    const p = new URLSearchParams(body);
    const id = `cs_test_${randomUUID().replaceAll("-", "")}`;
    sessions.set(id, { success: p.get("success_url")!.replace("{CHECKOUT_SESSION_ID}", id), cancel: p.get("cancel_url")!, amount: Number(p.get("line_items[0][price_data][unit_amount]")), currency: p.get("line_items[0][price_data][currency]")! });
    res.setHeader("content-type", "application/json");
    return res.end(JSON.stringify({ id, object: "checkout.session", url: `http://localhost:3199/pay/${id}` }));
  }
  const s = sessions.get(url.pathname.split("/")[2]);
  if (url.pathname.startsWith("/pay/") && s) {
    const id = url.pathname.split("/")[2];
    if (req.method === "POST") {
      await send("checkout.session.completed", { id, object: "checkout.session", payment_status: "paid", amount_total: s.amount, currency: s.currency, payment_intent: `pi_${id}` });
      res.writeHead(303, { location: s.success });
      return res.end();
    }
    res.setHeader("content-type", "text/html");
    return res.end(`<p id="amount">${s.amount} ${s.currency}</p><form method="post"><button>Pagar</button></form><a href="${s.cancel}">Voltar</a>`);
  }
  res.writeHead(url.pathname === "/health" ? 200 : 404);
  res.end();
}).listen(3199);
