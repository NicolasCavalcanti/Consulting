/** Central place for configuration. Integrations are OFF until every credential they need is present. */
const get = (k: string) => process.env[k]?.trim() || undefined;

export const APP_ENV = () => (get("APP_ENV") ?? (process.env.NODE_ENV === "production" ? "production" : "development")) as "development" | "test" | "production";
export const SITE_URL = () => (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000").replace(/\/$/, "");
/** Set at build time in next.config.ts. Previews are never indexed. */
const isPreview = () => Boolean(process.env.DEPLOY_CONTEXT) && process.env.DEPLOY_CONTEXT !== "production";
/** Only the canonical production host may be indexed; previews never are. */
export const isIndexable = () => APP_ENV() === "test" || (APP_ENV() === "production" && !isPreview());

export function appSecret() {
  const s = get("APP_SECRET");
  if (s && s.length >= 32) return s;
  if (APP_ENV() === "production") throw new Error("APP_SECRET must have at least 32 characters.");
  return "development-only-secret-do-not-use-in-production";
}

export const emailConfig = () => {
  const apiKey = get("RESEND_API_KEY");
  return apiKey ? { apiKey, from: get("EMAIL_FROM") ?? "Cavalcanti Consulting <contato@cavalcanticonsulting.com>" } : undefined;
};
/** Without e-mail, production would take messages nobody hears about and sales nobody could reach. */
export const emailReady = () => Boolean(emailConfig()) || APP_ENV() !== "production";
export const adminEmail = () => (get("ADMIN_EMAIL") ?? "contato@cavalcanticonsulting.com").toLowerCase();

export const stripeConfig = () => {
  const secretKey = get("STRIPE_SECRET_KEY");
  const webhookSecret = get("STRIPE_WEBHOOK_SECRET");
  if (!secretKey || !webhookSecret) return undefined;
  const apiHost = get("STRIPE_API_HOST");
  if (apiHost && APP_ENV() !== "test") throw new Error("STRIPE_API_HOST is only allowed when APP_ENV=test.");
  if (APP_ENV() === "production" && !secretKey.startsWith("sk_live_") && !secretKey.startsWith("rk_live_") && !isPreview())
    return undefined; // Test keys must never sell in production.
  return { secretKey, webhookSecret, apiHost };
};

export const paymentsEnabled = () => Boolean(stripeConfig()) && emailReady();
export const gtmId = () => process.env.NEXT_PUBLIC_GTM_ID?.trim() || undefined;
