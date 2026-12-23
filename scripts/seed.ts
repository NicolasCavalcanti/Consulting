import "dotenv/config";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { closeDb, db, articles, assessmentVersions, assessments, productPrices, products, services } from "../src/db";
import { ASSESSMENTS } from "../src/content/assessments";
import { PRODUCTS } from "../src/content/products";
import { SERVICES } from "../src/content/services";

/**
 * Safe to run on every deploy: it only inserts what is missing. Anything edited in the admin panel is preserved.
 * Articles arrive as drafts because publication requires editorial review (RF-042).
 */
async function main() {
  const publishArticles = process.argv.includes("--publish-articles");
  await db.insert(services).values(SERVICES.map((s) => ({ ...s, status: "published" as const }))).onConflictDoNothing();

  for (const { prices, ...p } of PRODUCTS) {
    // The kit only goes on sale after its files are uploaded in the admin panel (RN-007).
    const status = p.deliveryType === "static_download" ? ("draft" as const) : ("published" as const);
    const [row] = await db.insert(products).values({ ...p, status }).onConflictDoNothing().returning();
    if (row) await db.insert(productPrices).values(prices.map((x) => ({ ...x, productId: row.id })));
  }

  for (const a of ASSESSMENTS) {
    await db.insert(assessments).values({ key: a.def.key, slugPt: a.slugPt, slugEn: a.slugEn, kind: a.kind, status: "published" }).onConflictDoNothing();
    const [row] = await db.select().from(assessments).where(eq(assessments.key, a.def.key));
    await db.insert(assessmentVersions).values({ assessmentId: row.id, version: a.def.version, definition: a.def }).onConflictDoNothing();
  }

  const dir = path.join(process.cwd(), "src/content/articles");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".md"))) {
    const [, head, ...rest] = readFileSync(path.join(dir, file), "utf8").split(/^---$/m);
    const m = Object.fromEntries(head.trim().split("\n").map((l) => { const i = l.indexOf(": "); return [l.slice(0, i), l.slice(i + 2)]; }));
    await db.insert(articles).values({
      locale: file.endsWith(".en.md") ? "en" : "pt", slug: m.slug, translationKey: m.key, title: m.title, metaTitle: m.metaTitle, description: m.description,
      body: rest.join("---").trim(), tags: m.tags.split(",").map((t) => t.trim()), serviceKey: m.service, productKey: m.product, assessmentKey: m.assessment,
      status: publishArticles ? "published" : "draft", publishedAt: publishArticles ? new Date() : null,
    }).onConflictDoNothing();
  }
  if (publishArticles) await db.update(articles).set({ status: "published", publishedAt: new Date() }).where(eq(articles.status, "draft"));
  console.log("Seed complete.");
  await closeDb();
}
main().catch((e) => { console.error(e); process.exit(1); });
