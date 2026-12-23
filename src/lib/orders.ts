import { and, eq, inArray, lt, ne, sql } from "drizzle-orm";
import type Stripe from "stripe";
import {
  db, assessmentSessions, entitlements, exceptions, files, generatedDocuments, generationJobs, interactions, orderItems, orders, payments, productAssets,
  productPrices, products, users, webhookEvents, type Attribution, type Tx,
} from "@/db";
import type { Locale } from "@/content/types";
import { paymentsEnabled, SITE_URL } from "./env";
import { upsertContact } from "./crm";
import { randomToken } from "./crypto";
import { createLoginLink } from "./auth";
import { sendMail } from "./email";
import { log, raiseException, resolveException, track } from "./ops";
import { stripe } from "./payments";
import { toPublic } from "./routes";

export const TERMS_VERSION = "2027-01";
type Order = typeof orders.$inferSelect;

/** RN-007 / RN-017: a product is purchasable only when published, priced and actually deliverable. */
export async function purchasable(productKey: string, currency: string) {
  const [row] = await db.select({ product: products, price: productPrices }).from(products)
    .innerJoin(productPrices, and(eq(productPrices.productId, products.id), eq(productPrices.currency, currency), eq(productPrices.active, true)))
    .where(and(eq(products.key, productKey), eq(products.status, "published")));
  if (!row || row.price.amountCents <= 0) return null;
  if (row.product.deliveryType === "static_download" && !(await deliverableAssets(row.product.id, row.product.version)).length) return null;
  return row;
}
export const deliverableAssets = (productId: string, version: string) =>
  db.select({ id: productAssets.id, label: productAssets.label, fileId: productAssets.fileId, locale: productAssets.locale, name: files.name, size: files.size }).from(productAssets)
    .innerJoin(files, eq(files.id, productAssets.fileId))
    .where(and(eq(productAssets.productId, productId), eq(productAssets.version, version), eq(productAssets.active, true)));

export async function createCheckout(i: { productKey: string; currency: string; email: string; name: string; company?: string; locale: Locale; attribution: Attribution; assessmentSessionId?: string }) {
  if (!paymentsEnabled()) return { error: "disabled" as const };
  const item = await purchasable(i.productKey, i.currency);
  if (!item) return { error: "unavailable" as const };
  let assessmentSessionId: string | undefined;
  if (i.assessmentSessionId && item.product.deliveryType === "personalized_report") {
    const [s] = await db.select({ id: assessmentSessions.id }).from(assessmentSessions).where(and(eq(assessmentSessions.id, i.assessmentSessionId), eq(assessmentSessions.status, "completed")));
    assessmentSessionId = s?.id;
  }
  const number = `CC-${new Date().getUTCFullYear()}-${randomToken(5).replace(/[-_]/g, "X").toUpperCase().slice(0, 7)}`;
  const name = item.product.content[i.locale].name;
  const order = await db.transaction(async (tx) => {
    const [o] = await tx.insert(orders).values({
      number, email: i.email.toLowerCase(), name: i.name, company: i.company, locale: i.locale, currency: i.currency, totalCents: item.price.amountCents,
      provider: "stripe", termsVersion: TERMS_VERSION, termsAcceptedAt: new Date(), attribution: i.attribution,
    }).returning();
    await tx.insert(orderItems).values({ orderId: o.id, productId: item.product.id, productVersion: item.product.version, name, unitCents: item.price.amountCents, assessmentSessionId });
    return o;
  });
  try {
    // Payment methods (card, Pix) come from the Stripe Dashboard, so none are listed here.
    const session = await stripe().checkout.sessions.create({
      mode: "payment", client_reference_id: order.id, customer_email: order.email, locale: i.locale === "pt" ? "pt-BR" : "en",
      line_items: [{ quantity: 1, price_data: { currency: i.currency.toLowerCase(), unit_amount: item.price.amountCents, product_data: { name } } }],
      metadata: { order_id: order.id }, payment_intent_data: { metadata: { order_id: order.id } },
      success_url: `${SITE_URL()}${toPublic(i.locale, "/checkout/confirmation")}?session={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SITE_URL()}${toPublic(i.locale, `/checkout?p=${i.productKey}&canceled=1`)}`,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
    }, { idempotencyKey: `checkout:${order.id}` });
    await db.update(orders).set({ providerSessionId: session.id }).where(eq(orders.id, order.id));
    await track("checkout_started", { attribution: i.attribution, locale: i.locale, props: { product: i.productKey, value: item.price.amountCents, currency: i.currency } });
    return { url: session.url! };
  } catch (err) {
    log("error", "checkout_failed", { order: order.number, err: String(err) });
    await db.update(orders).set({ status: "failed" }).where(eq(orders.id, order.id));
    await raiseException("integration", "stripe:checkout", `Falha ao abrir o checkout do pedido ${order.number}: ${String(err).slice(0, 300)}`, order.id);
    return { error: "provider" as const };
  }
}

/* ---------- webhook ---------- */

/**
 * RN-001 / RN-009 / CA-006. The event id is claimed inside the same transaction as its effects:
 * a duplicate waits on the row lock and then finds it processed; a crash rolls everything back so Stripe can retry.
 */
export async function handleStripeEvent(event: Stripe.Event) {
  const after: (() => Promise<unknown>)[] = [];
  const outcome = await db.transaction(async (tx) => {
    await tx.insert(webhookEvents).values({ id: event.id, type: event.type }).onConflictDoNothing();
    const [row] = await tx.select().from(webhookEvents).where(eq(webhookEvents.id, event.id)).for("update");
    if (row.processedAt) return "duplicate";
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const s = event.data.object;
        if (s.payment_status === "paid") await confirmPayment(tx, s, after); // unpaid = Pix still pending
        break;
      }
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired": {
        const s = event.data.object;
        await tx.update(orders).set({ status: event.type.endsWith("expired") ? "canceled" : "failed", updatedAt: new Date() })
          .where(and(eq(orders.providerSessionId, s.id), eq(orders.status, "pending_payment")));
        break;
      }
      case "charge.refunded": await applyRefund(tx, event.data.object, after); break;
      case "charge.dispute.created":
      case "charge.dispute.closed": await applyDispute(tx, event.data.object, after); break;
    }
    await tx.update(webhookEvents).set({ processedAt: new Date() }).where(eq(webhookEvents.id, event.id));
    return "processed";
  });
  for (const fn of after) await fn();
  return outcome;
}

async function confirmPayment(tx: Tx, s: Stripe.Checkout.Session, after: (() => Promise<unknown>)[]) {
  const [order] = await tx.select().from(orders).where(eq(orders.providerSessionId, s.id)).for("update");
  if (!order) throw new Error(`Order not found for session ${s.id}`); // 500 → Stripe retries
  if (order.paidAt) return;
  if (s.amount_total !== order.totalCents || s.currency?.toUpperCase() !== order.currency) {
    after.push(() => raiseException("payment", `amount:${order.id}`, `Valor pago (${s.amount_total} ${s.currency}) difere do pedido ${order.number}. Entrega bloqueada.`, order.id));
    return;
  }
  const paymentId = typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? s.id);
  const [user] = await tx.insert(users).values({ email: order.email, name: order.name, locale: order.locale })
    .onConflictDoUpdate({ target: users.email, set: { name: sql`coalesce(${users.name}, excluded.name)` } }).returning();
  const [paid] = await tx.update(orders).set({ status: "paid", paidAt: new Date(), userId: user.id, providerPaymentId: paymentId, updatedAt: new Date() }).where(eq(orders.id, order.id)).returning();
  await tx.insert(payments).values({ orderId: order.id, kind: "payment", providerRef: paymentId, amountCents: order.totalCents, currency: order.currency });
  const { contact } = await upsertContact(tx, { email: order.email, name: order.name, company: order.company ?? undefined, locale: order.locale as Locale, source: "purchase", attribution: order.attribution });
  await tx.insert(interactions).values({ contactId: contact.id, kind: "purchase", data: { order: order.number, totalCents: order.totalCents, currency: order.currency } });
  const items = await tx.select({ item: orderItems, product: products }).from(orderItems).innerJoin(products, eq(products.id, orderItems.productId)).where(eq(orderItems.orderId, order.id));
  for (const { item } of items) {
    await tx.insert(entitlements).values({ userId: user.id, orderItemId: item.id, productId: item.productId, productVersion: item.productVersion, assessmentSessionId: item.assessmentSessionId }).onConflictDoNothing();
    if (item.assessmentSessionId) await tx.update(assessmentSessions).set({ userId: user.id, contactId: contact.id }).where(and(eq(assessmentSessions.id, item.assessmentSessionId), sql`${assessmentSessions.userId} is null`));
  }
  const allStatic = items.every((i) => i.product.deliveryType === "static_download");
  await tx.update(orders).set(allStatic ? { status: "delivered", deliveredAt: new Date() } : { status: "processing" }).where(eq(orders.id, order.id));
  after.push(() => afterPayment(paid, items[0].product, allStatic));
}

async function afterPayment(order: Order, product: typeof products.$inferSelect, delivered: boolean) {
  const locale = order.locale as Locale;
  const pt = locale === "pt";
  await track("payment_confirmed", { attribution: order.attribution, locale, props: { value: order.totalCents, currency: order.currency, product: product.key } });
  if (delivered) await track("product_delivered", { locale, props: { product: product.key } });
  const url = await createLoginLink(order.email, locale, toPublic(locale, "/workspace/products"), 7 * 24 * 60);
  const name = product.content[locale].name;
  await sendMail({
    key: `paid:${order.id}`, to: order.email, template: delivered ? "delivery" : "report_input", locale,
    subject: pt ? `${name}: seu acesso` : `${name}: your access`, title: pt ? "Pagamento confirmado" : "Payment confirmed",
    paragraphs: delivered
      ? [pt ? `Olá, ${order.name}. Os arquivos do ${name} já estão na sua conta.` : `Hello, ${order.name}. The files for ${name} are in your account.`, pt ? `Pedido ${order.number}.` : `Order ${order.number}.`]
      : [pt ? `Olá, ${order.name}. Falta um passo para gerar o seu ${name}: responder às perguntas complementares, que levam cerca de cinco minutos.` : `Hello, ${order.name}. One step remains to generate your ${name}: answer the additional questions, which take about five minutes.`, pt ? `O PDF fica pronto logo depois do envio. Pedido ${order.number}.` : `The PDF is ready shortly after you submit them. Order ${order.number}.`],
    button: { label: delivered ? (pt ? "Baixar arquivos" : "Download files") : pt ? "Completar informações" : "Complete the details", url },
    note: pt ? "Este link vale por 7 dias e funciona uma única vez. Depois, peça um novo na página de entrada com este mesmo e-mail." : "This link is valid for 7 days and works once. After that, request a new one on the sign-in page with this same address.",
  });
}

const itemsOf = (tx: Tx, orderId: string) => tx.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.orderId, orderId));
const orderByPayment = async (tx: Tx, pi: string | Stripe.PaymentIntent | null) => {
  const id = typeof pi === "string" ? pi : pi?.id;
  if (!id) return undefined;
  const [o] = await tx.select().from(orders).where(eq(orders.providerPaymentId, id)).for("update");
  return o;
};

async function applyRefund(tx: Tx, charge: Stripe.Charge, after: (() => Promise<unknown>)[]) {
  const order = await orderByPayment(tx, charge.payment_intent);
  if (!order) return;
  const delta = charge.amount_refunded - order.refundedCents;
  if (delta <= 0) return;
  const full = charge.amount_refunded >= order.totalCents;
  await tx.insert(payments).values({ orderId: order.id, kind: "refund", providerRef: `${charge.id}:${charge.amount_refunded}`, amountCents: -delta, currency: order.currency }).onConflictDoNothing();
  await tx.update(orders).set({ refundedCents: charge.amount_refunded, ...(full ? { status: "refunded" as const } : {}), updatedAt: new Date() }).where(eq(orders.id, order.id));
  if (full) await tx.update(entitlements).set({ status: "revoked" }).where(inArray(entitlements.orderItemId, (await itemsOf(tx, order.id)).map((i) => i.id)));
  after.push(() => track("refund_completed", { props: { value: delta, currency: order.currency } }));
}

async function applyDispute(tx: Tx, d: Stripe.Dispute, after: (() => Promise<unknown>)[]) {
  const order = await orderByPayment(tx, d.payment_intent);
  if (!order || order.status === "refunded") return;
  const ids = (await itemsOf(tx, order.id)).map((i) => i.id);
  if (d.status === "won") {
    await tx.update(entitlements).set({ status: "active" }).where(and(inArray(entitlements.orderItemId, ids), eq(entitlements.status, "suspended")));
    await tx.update(orders).set({ status: order.deliveredAt ? "delivered" : "processing", updatedAt: new Date() }).where(eq(orders.id, order.id));
    after.push(() => resolveException(`dispute:${order.id}`, "Disputa encerrada a favor da empresa."));
    return;
  }
  // Early inquiries do not move money yet: they need attention, not a block.
  if (d.status.startsWith("warning_")) {
    after.push(() => raiseException("payment", `dispute:${order.id}`, `Consulta do banco sobre o pedido ${order.number} (${d.reason}). Responda no painel da Stripe.`, order.id));
    return;
  }
  const lost = d.status === "lost";
  await tx.update(entitlements).set({ status: lost ? "revoked" : "suspended" }).where(inArray(entitlements.orderItemId, ids));
  await tx.update(orders).set({ status: "disputed", updatedAt: new Date() }).where(eq(orders.id, order.id));
  if (lost) await tx.insert(payments).values({ orderId: order.id, kind: "dispute", providerRef: `${d.id}:lost`, amountCents: -d.amount, currency: order.currency }).onConflictDoNothing();
  after.push(() => raiseException("payment", `dispute:${order.id}`, `Disputa ${lost ? "perdida" : "aberta"} no pedido ${order.number} (${d.reason}).`, order.id));
}

/* ---------- report generation ---------- */

/** Called after the buyer submits the complementary questionnaire. */
export async function enqueueReport(entitlementId: string) {
  const [job] = await db.insert(generationJobs).values({ entitlementId, kind: "project-intelligence-report", dedupeKey: `report:${entitlementId}` }).onConflictDoNothing().returning();
  if (job) await track("product_generation_started", { props: { product: "project-intelligence-report" } });
  return job;
}

const STALE_MS = 5 * 60_000;
/** Claims one due job atomically. Jobs left "running" by a crashed instance are picked up again. */
async function claimJob(id?: string) {
  const rows = await db.execute<{ id: string }>(sql`
    update generation_jobs set status = 'running', attempts = attempts + 1, started_at = now()
    where id = (select id from generation_jobs
      where ((status = 'queued' and run_after <= now()) or (status = 'running' and started_at < now() - ${`${STALE_MS} milliseconds`}::interval))
      ${id ? sql`and id = ${id}` : sql``}
      order by run_after limit 1 for update skip locked)
    returning id`);
  return rows.rows[0]?.id;
}

export async function runJobs(limit = 5, only?: string) {
  let done = 0;
  for (let i = 0; i < limit; i++) {
    const id = await claimJob(only);
    if (!id) break;
    await runJob(id);
    done++;
    if (only) break;
  }
  return done;
}

async function runJob(id: string) {
  const [job] = await db.select().from(generationJobs).where(eq(generationJobs.id, id));
  try {
    if (job.attempts > job.maxAttempts) throw new Error("Tentativas esgotadas após interrupção.");
    const { generateProjectReport } = await import("./report/generate");
    const out = await generateProjectReport(job.entitlementId);
    const order = await db.transaction(async (tx) => {
      const [file] = await tx.insert(files).values(out.file).returning({ id: files.id });
      await tx.insert(generatedDocuments).values({ jobId: id, entitlementId: job.entitlementId, fileId: file.id, productVersion: out.productVersion, methodologyVersion: out.methodologyVersion, locale: out.locale });
      await tx.update(generationJobs).set({ status: "succeeded", finishedAt: new Date(), lastError: null }).where(eq(generationJobs.id, id));
      const [o] = await tx.update(orders).set({ status: "delivered", deliveredAt: new Date(), updatedAt: new Date() })
        .where(and(eq(orders.id, out.orderId), inArray(orders.status, ["paid", "processing", "failed"]))).returning();
      return o;
    });
    await resolveException(`job:${id}`, "Relatório gerado.");
    await track("product_delivered", { props: { product: "project-intelligence-report" } });
    if (order) {
      const locale = order.locale as Locale;
      const pt = locale === "pt";
      await sendMail({
        key: `report:${id}`, to: order.email, template: "report_ready", locale, subject: pt ? "Seu relatório está pronto" : "Your report is ready", title: pt ? "Project Intelligence Report" : "Project Intelligence Report",
        paragraphs: [pt ? `Olá, ${order.name}. O PDF do seu relatório está disponível na sua conta.` : `Hello, ${order.name}. The PDF of your report is available in your account.`],
        button: { label: pt ? "Abrir relatório" : "Open report", url: await createLoginLink(order.email, locale, toPublic(locale, "/workspace/products"), 7 * 24 * 60) },
      });
    }
  } catch (err) {
    const lastError = String(err instanceof Error ? err.message : err).slice(0, 1000);
    const exhausted = job.attempts >= job.maxAttempts;
    log("error", "job_failed", { id, attempts: job.attempts, lastError });
    await db.update(generationJobs).set(exhausted ? { status: "failed", lastError, finishedAt: new Date() } : { status: "queued", lastError, runAfter: new Date(Date.now() + 60_000 * 2 ** job.attempts) }).where(eq(generationJobs.id, id));
    if (exhausted) {
      await track("automation_failed", { props: { kind: "report" } });
      await raiseException("generation", `job:${id}`, `Geração do relatório falhou após ${job.attempts} tentativas: ${lastError}`, id, true);
    }
  }
}

/** Manual retry from the exceptions panel. Never charges again: the order is untouched. */
export async function retryJob(id: string) {
  await db.update(generationJobs).set({ status: "queued", attempts: 0, runAfter: new Date(), finishedAt: null }).where(and(eq(generationJobs.id, id), ne(generationJobs.status, "succeeded")));
  await runJobs(1, id);
  const [j] = await db.select().from(generationJobs).where(eq(generationJobs.id, id));
  return j?.status;
}

/** Buyers who paid for a report but never sent the inputs are surfaced instead of silently forgotten. */
export async function flagPendingInputs() {
  const rows = await db.select({ id: entitlements.id, number: orders.number, email: orders.email }).from(entitlements)
    .innerJoin(orderItems, eq(orderItems.id, entitlements.orderItemId)).innerJoin(orders, eq(orders.id, orderItems.orderId)).innerJoin(products, eq(products.id, entitlements.productId))
    .where(and(eq(products.deliveryType, "personalized_report"), eq(entitlements.status, "active"), sql`${entitlements.intakeSessionId} is null`, lt(entitlements.createdAt, new Date(Date.now() - 7 * 86_400_000)),
      sql`not exists (select 1 from ${exceptions} where ${exceptions.dedupeKey} = 'input:' || ${entitlements.id})`)).limit(20);
  for (const r of rows) await raiseException("delivery", `input:${r.id}`, `Pedido ${r.number} (${r.email}) pago há mais de 7 dias sem as informações complementares.`, r.id);
}
