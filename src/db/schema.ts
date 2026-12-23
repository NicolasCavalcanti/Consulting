import { sql } from "drizzle-orm";
import {
  boolean, customType, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import type { AssessmentDefinition, AssessmentResult, Answers } from "@/lib/assessment/types";
import type { ServiceContent, ProductContent, Localized } from "@/content/types";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });
const id = () => uuid("id").primaryKey().defaultRandom();
const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updated = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date());
const ts = (name: string) => timestamp(name, { withTimezone: true });
export type Attribution = Partial<Record<"utm_source" | "utm_medium" | "utm_campaign" | "utm_content" | "utm_term" | "gclid" | "referrer" | "landing", string>>;

/* ---------- identity ---------- */
export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name"),
  role: text("role", { enum: ["client", "admin"] }).notNull().default("client"),
  locale: text("locale").notNull().default("pt"),
  totpSecret: text("totp_secret"),
  totpEnabledAt: ts("totp_enabled_at"),
  totpLastStep: integer("totp_last_step"),
  createdAt: created(),
});

export const loginTokens = pgTable("login_tokens", {
  id: id(),
  email: text("email").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  redirectTo: text("redirect_to"),
  locale: text("locale").notNull().default("pt"),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
  createdAt: created(),
});

export const sessions = pgTable("sessions", {
  id: id(),
  tokenHash: text("token_hash").notNull().unique(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  mfaVerifiedAt: ts("mfa_verified_at"),
  expiresAt: ts("expires_at").notNull(),
  createdAt: created(),
});

/* ---------- CRM ---------- */
export const organizations = pgTable("organizations", {
  id: id(),
  name: text("name").notNull(),
  nameKey: text("name_key").notNull().unique(),
  segment: text("segment"),
  size: text("size"),
  createdAt: created(),
});

export const contacts = pgTable("contacts", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name"),
  jobTitle: text("job_title"),
  organizationId: uuid("organization_id").references(() => organizations.id),
  locale: text("locale").notNull().default("pt"),
  source: text("source").notNull(),
  attribution: jsonb("attribution").$type<Attribution>().notNull().default({}),
  createdAt: created(),
  updatedAt: updated(),
});

export const STAGES = ["new", "qualified", "discovery", "proposal", "negotiation", "won", "lost", "nurturing"] as const;
export type Stage = (typeof STAGES)[number];

export const opportunities = pgTable("opportunities", {
  id: id(),
  contactId: uuid("contact_id").notNull().references(() => contacts.id),
  organizationId: uuid("organization_id").references(() => organizations.id),
  source: text("source").notNull(),
  stage: text("stage", { enum: STAGES }).notNull().default("new"),
  requestedServiceKey: text("requested_service_key"),
  recommendedServiceKey: text("recommended_service_key"),
  score: integer("score"),
  completeness: integer("completeness").notNull().default(0),
  priority: text("priority", { enum: ["high", "qualifying", "low", "partial"] }).notNull(),
  missing: jsonb("missing").$type<string[]>().notNull().default([]),
  valueCents: integer("value_cents"),
  currency: text("currency").notNull().default("BRL"),
  probability: integer("probability").notNull().default(10),
  owner: text("owner").notNull().default("Nicolas Cavalcanti"),
  nextAction: text("next_action"),
  nextActionAt: date("next_action_at"),
  lostReason: text("lost_reason"),
  intake: jsonb("intake").$type<Record<string, string>>().notNull().default({}),
  briefing: text("briefing"),
  attribution: jsonb("attribution").$type<Attribution>().notNull().default({}),
  bookingTokenHash: text("booking_token_hash").unique(),
  closedAt: ts("closed_at"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("opp_stage_idx").on(t.stage), index("opp_contact_idx").on(t.contactId)]);

export const interactions = pgTable("interactions", {
  id: id(),
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  opportunityId: uuid("opportunity_id").references(() => opportunities.id),
  kind: text("kind").notNull(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: created(),
}, (t) => [index("int_contact_idx").on(t.contactId)]);

/** RN-015: kept apart from the consulting pipeline on purpose. */
export const professionalInquiries = pgTable("professional_inquiries", {
  id: id(),
  name: text("name").notNull(),
  company: text("company").notNull(),
  email: text("email").notNull(),
  roleTitle: text("role_title").notNull(),
  description: text("description").notNull(),
  workMode: text("work_mode"),
  location: text("location"),
  timezone: text("timezone"),
  contractType: text("contract_type"),
  compensation: text("compensation"),
  link: text("link"),
  status: text("status", { enum: ["new", "reviewing", "interviewing", "declined", "closed"] }).notNull().default("new"),
  notes: text("notes"),
  createdAt: created(),
});

/* ---------- catalogue ---------- */
export const PUBLISH_STATUS = ["draft", "published", "unpublished", "archived"] as const;

export const services = pgTable("services", {
  id: id(),
  key: text("key").notNull().unique(),
  slugPt: text("slug_pt").notNull().unique(),
  slugEn: text("slug_en").notNull().unique(),
  pillar: text("pillar", { enum: ["assurance", "intelligence", "value"] }).notNull(),
  priceCents: integer("price_cents"),
  currency: text("currency").notNull().default("BRL"),
  billing: text("billing", { enum: ["one_time", "monthly"] }).notNull().default("one_time"),
  showPrice: boolean("show_price").notNull().default(true),
  featured: boolean("featured").notNull().default(false),
  sort: integer("sort").notNull().default(0),
  status: text("status", { enum: PUBLISH_STATUS }).notNull().default("draft"),
  content: jsonb("content").$type<Localized<ServiceContent>>().notNull(),
  updatedAt: updated(),
});

export const products = pgTable("products", {
  id: id(),
  key: text("key").notNull().unique(),
  slugPt: text("slug_pt").notNull().unique(),
  slugEn: text("slug_en").notNull().unique(),
  category: text("category", { enum: ["report", "kit", "tool", "license"] }).notNull(),
  deliveryType: text("delivery_type", { enum: ["static_download", "personalized_report"] }).notNull(),
  version: text("version").notNull(),
  languages: jsonb("languages").$type<string[]>().notNull(),
  status: text("status", { enum: PUBLISH_STATUS }).notNull().default("draft"),
  sort: integer("sort").notNull().default(0),
  relatedServiceKey: text("related_service_key"),
  relatedProductKey: text("related_product_key"),
  content: jsonb("content").$type<Localized<ProductContent>>().notNull(),
  updatedAt: updated(),
});

export const productPrices = pgTable("product_prices", {
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  currency: text("currency").notNull(),
  amountCents: integer("amount_cents").notNull(),
  active: boolean("active").notNull().default(true),
}, (t) => [primaryKey({ columns: [t.productId, t.currency] })]);

/** Private object storage. Served only through /api/files after an ownership check. */
export const files = pgTable("files", {
  id: id(),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  sha256: text("sha256").notNull(),
  data: bytea("data").notNull(),
  createdAt: created(),
});

export const productAssets = pgTable("product_assets", {
  id: id(),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  version: text("version").notNull(),
  locale: text("locale").notNull().default("pt"),
  label: text("label").notNull(),
  fileId: uuid("file_id").notNull().references(() => files.id),
  active: boolean("active").notNull().default(true),
  createdAt: created(),
}, (t) => [index("asset_product_idx").on(t.productId)]);

/* ---------- assessments ---------- */
export const assessments = pgTable("assessments", {
  id: id(),
  key: text("key").notNull().unique(),
  slugPt: text("slug_pt").notNull().unique(),
  slugEn: text("slug_en").notNull().unique(),
  kind: text("kind", { enum: ["public", "intake"] }).notNull(),
  status: text("status", { enum: PUBLISH_STATUS }).notNull().default("draft"),
});

/** Immutable once published: historical results always point at the rules that produced them (RN-005). */
export const assessmentVersions = pgTable("assessment_versions", {
  id: id(),
  assessmentId: uuid("assessment_id").notNull().references(() => assessments.id),
  version: text("version").notNull(),
  definition: jsonb("definition").$type<AssessmentDefinition>().notNull(),
  publishedAt: ts("published_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("assessment_version_uq").on(t.assessmentId, t.version)]);

export const assessmentSessions = pgTable("assessment_sessions", {
  id: id(),
  versionId: uuid("version_id").notNull().references(() => assessmentVersions.id),
  userId: uuid("user_id").references(() => users.id),
  contactId: uuid("contact_id").references(() => contacts.id),
  locale: text("locale").notNull(),
  status: text("status", { enum: ["in_progress", "completed"] }).notNull(),
  /** Set while a buyer is still filling in the details of a purchased report. */
  draftForEntitlement: uuid("draft_for_entitlement").unique(),
  answers: jsonb("answers").$type<Answers>().notNull(),
  result: jsonb("result").$type<AssessmentResult>(),
  attribution: jsonb("attribution").$type<Attribution>().notNull().default({}),
  completedAt: ts("completed_at"),
  createdAt: created(),
}, (t) => [index("as_user_idx").on(t.userId)]);

/* ---------- commerce ---------- */
export const ORDER_STATUS = ["pending_payment", "paid", "processing", "delivered", "failed", "canceled", "refunded", "disputed"] as const;

export const orders = pgTable("orders", {
  id: id(),
  number: text("number").notNull().unique(),
  userId: uuid("user_id").references(() => users.id),
  email: text("email").notNull(),
  name: text("name").notNull(),
  company: text("company"),
  locale: text("locale").notNull(),
  currency: text("currency").notNull(),
  totalCents: integer("total_cents").notNull(),
  refundedCents: integer("refunded_cents").notNull().default(0),
  status: text("status", { enum: ORDER_STATUS }).notNull().default("pending_payment"),
  provider: text("provider").notNull(),
  providerSessionId: text("provider_session_id").unique(),
  providerPaymentId: text("provider_payment_id").unique(),
  termsVersion: text("terms_version").notNull(),
  termsAcceptedAt: ts("terms_accepted_at").notNull(),
  attribution: jsonb("attribution").$type<Attribution>().notNull().default({}),
  paidAt: ts("paid_at"),
  deliveredAt: ts("delivered_at"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("order_user_idx").on(t.userId), index("order_status_idx").on(t.status)]);

export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id),
  productVersion: text("product_version").notNull(),
  name: text("name").notNull(),
  unitCents: integer("unit_cents").notNull(),
  assessmentSessionId: uuid("assessment_session_id").references(() => assessmentSessions.id),
});

/** Append-only financial ledger: payments, refunds and disputes. */
export const payments = pgTable("payments", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id),
  kind: text("kind", { enum: ["payment", "refund", "dispute"] }).notNull(),
  providerRef: text("provider_ref").notNull().unique(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull(),
  createdAt: created(),
});

export const webhookEvents = pgTable("webhook_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  processedAt: ts("processed_at"),
  createdAt: created(),
});

export const entitlements = pgTable("entitlements", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id),
  orderItemId: uuid("order_item_id").notNull().unique().references(() => orderItems.id),
  productId: uuid("product_id").notNull().references(() => products.id),
  productVersion: text("product_version").notNull(),
  status: text("status", { enum: ["active", "suspended", "revoked"] }).notNull().default("active"),
  assessmentSessionId: uuid("assessment_session_id").references(() => assessmentSessions.id),
  intakeSessionId: uuid("intake_session_id").references(() => assessmentSessions.id),
  createdAt: created(),
}, (t) => [index("ent_user_idx").on(t.userId)]);

export const generationJobs = pgTable("generation_jobs", {
  id: id(),
  entitlementId: uuid("entitlement_id").notNull().references(() => entitlements.id),
  kind: text("kind").notNull(),
  dedupeKey: text("dedupe_key").notNull().unique(),
  status: text("status", { enum: ["queued", "running", "succeeded", "failed"] }).notNull().default("queued"),
  attempts: integer("attempts").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(3),
  runAfter: ts("run_after").notNull().defaultNow(),
  startedAt: ts("started_at"),
  finishedAt: ts("finished_at"),
  lastError: text("last_error"),
  createdAt: created(),
}, (t) => [index("job_due_idx").on(t.status, t.runAfter)]);

export const generatedDocuments = pgTable("generated_documents", {
  id: id(),
  jobId: uuid("job_id").notNull().unique().references(() => generationJobs.id),
  entitlementId: uuid("entitlement_id").notNull().references(() => entitlements.id),
  fileId: uuid("file_id").notNull().references(() => files.id),
  productVersion: text("product_version").notNull(),
  methodologyVersion: text("methodology_version").notNull(),
  locale: text("locale").notNull(),
  createdAt: created(),
});

/* ---------- content ---------- */
export const articles = pgTable("articles", {
  id: id(),
  locale: text("locale", { enum: ["pt", "en"] }).notNull(),
  slug: text("slug").notNull(),
  translationKey: text("translation_key").notNull(),
  title: text("title").notNull(),
  metaTitle: text("meta_title"),
  description: text("description").notNull(),
  body: text("body").notNull(),
  author: text("author").notNull().default("Nicolas Cavalcanti"),
  imageUrl: text("image_url"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  assessmentKey: text("assessment_key"),
  productKey: text("product_key"),
  serviceKey: text("service_key"),
  status: text("status", { enum: PUBLISH_STATUS }).notNull().default("draft"),
  publishedAt: ts("published_at"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [uniqueIndex("article_slug_uq").on(t.locale, t.slug), uniqueIndex("article_translation_uq").on(t.locale, t.translationKey)]);

/** Old path → new path, created automatically when a slug changes. */
export const redirects = pgTable("redirects", {
  fromPath: text("from_path").primaryKey(),
  toPath: text("to_path").notNull(),
  createdAt: created(),
});

/* ---------- booking ---------- */
export const bookings = pgTable("bookings", {
  id: id(),
  contactId: uuid("contact_id").notNull().references(() => contacts.id),
  opportunityId: uuid("opportunity_id").references(() => opportunities.id),
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at").notNull(),
  visitorTimezone: text("visitor_timezone").notNull(),
  locale: text("locale").notNull(),
  status: text("status", { enum: ["confirmed", "canceled", "completed", "no_show"] }).notNull().default("confirmed"),
  tokenHash: text("token_hash").notNull().unique(),
  sequence: integer("sequence").notNull().default(0),
  reminderSentAt: ts("reminder_sent_at"),
  createdAt: created(),
}, (t) => [uniqueIndex("booking_slot_uq").on(t.startsAt).where(sql`${t.status} = 'confirmed'`)]);

/* ---------- operations ---------- */
export const emailEvents = pgTable("email_events", {
  id: id(),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  to: text("to_email").notNull(),
  template: text("template").notNull(),
  category: text("category", { enum: ["transactional", "marketing"] }).notNull(),
  subject: text("subject").notNull(),
  html: text("html"),
  attachments: jsonb("attachments").$type<{ filename: string; content: string }[]>(),
  status: text("status", { enum: ["queued", "sent", "failed", "suppressed", "disabled"] }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  providerId: text("provider_id"),
  lastError: text("last_error"),
  createdAt: created(),
  sentAt: ts("sent_at"),
});

/** Latest row per (email, purpose) wins. Append-only so the history is provable. */
export const consentRecords = pgTable("consent_records", {
  id: id(),
  email: text("email").notNull(),
  purpose: text("purpose", { enum: ["marketing"] }).notNull(),
  granted: boolean("granted").notNull(),
  source: text("source").notNull(),
  createdAt: created(),
}, (t) => [index("consent_email_idx").on(t.email, t.createdAt)]);

export const tickets = pgTable("tickets", {
  id: id(),
  kind: text("kind", { enum: ["support", "payment", "access", "refund", "privacy_access", "privacy_correction", "privacy_deletion"] }).notNull(),
  email: text("email").notNull(),
  userId: uuid("user_id").references(() => users.id),
  orderNumber: text("order_number"),
  message: text("message").notNull(),
  status: text("status", { enum: ["open", "in_progress", "resolved"] }).notNull().default("open"),
  notes: text("notes"),
  createdAt: created(),
  resolvedAt: ts("resolved_at"),
});

export const analyticsEvents = pgTable("analytics_events", {
  id: id(),
  name: text("name").notNull(),
  sessionId: text("session_id"),
  path: text("path"),
  locale: text("locale"),
  attribution: jsonb("attribution").$type<Attribution>().notNull().default({}),
  props: jsonb("props").$type<Record<string, string | number>>().notNull().default({}),
  createdAt: created(),
}, (t) => [index("ae_name_idx").on(t.name, t.createdAt)]);

export const exceptions = pgTable("exceptions", {
  id: id(),
  dedupeKey: text("dedupe_key").notNull().unique(),
  kind: text("kind", { enum: ["payment", "generation", "email", "delivery", "refund", "lead", "privacy", "support", "integration"] }).notNull(),
  message: text("message").notNull(),
  refId: text("ref_id"),
  retryable: boolean("retryable").notNull().default(false),
  status: text("status", { enum: ["open", "in_progress", "resolved"] }).notNull().default("open"),
  history: jsonb("history").$type<{ at: string; by: string; note: string }[]>().notNull().default([]),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("exc_status_idx").on(t.status)]);

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  actorId: uuid("actor_id").references(() => users.id),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: created(),
}, (t) => [index("audit_created_idx").on(t.createdAt)]);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updated(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").notNull(),
  windowStart: ts("window_start").notNull(),
  count: integer("count").notNull().default(1),
}, (t) => [primaryKey({ columns: [t.key, t.windowStart] })]);

/** Founder hours: denominator of the North Star Metric. */
export const timeEntries = pgTable("time_entries", {
  id: id(),
  day: date("day").notNull(),
  minutes: integer("minutes").notNull(),
  activity: text("activity", { enum: ["delivery", "sales", "content", "operations"] }).notNull(),
  note: text("note"),
  createdAt: created(),
});

/** Manually recorded consulting revenue and variable costs (invoiced outside the platform). */
export const ledgerEntries = pgTable("ledger_entries", {
  id: id(),
  day: date("day").notNull(),
  kind: text("kind", { enum: ["revenue", "variable_cost"] }).notNull(),
  recurring: boolean("recurring").notNull().default(false),
  description: text("description").notNull(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull().default("BRL"),
  opportunityId: uuid("opportunity_id").references(() => opportunities.id),
  createdAt: created(),
});
