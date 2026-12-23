import Stripe from "stripe";
import { stripeConfig } from "./env";

let cached: { key: string; client: Stripe } | undefined;
export function stripe() {
  const cfg = stripeConfig();
  if (!cfg) throw new Error("Stripe is not configured.");
  if (cached?.key !== cfg.secretKey) {
    const url = cfg.apiHost ? new URL(cfg.apiHost) : undefined;
    cached = {
      key: cfg.secretKey,
      client: new Stripe(cfg.secretKey, { maxNetworkRetries: 2, timeout: 15_000, ...(url ? { host: url.hostname, port: url.port, protocol: url.protocol.replace(":", "") as "http" } : {}) }),
    };
  }
  return cached.client;
}
export const verifyWebhook = (body: string, signature: string) => stripe().webhooks.constructEvent(body, signature, stripeConfig()!.webhookSecret);
