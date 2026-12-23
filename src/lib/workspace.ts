import { and, desc, eq } from "drizzle-orm";
import { db, assessmentSessions, assessmentVersions, assessments, entitlements, files, generatedDocuments, generationJobs, orderItems, orders, products } from "@/db";

/** Every query here is scoped by the owner's id (RN-003). */
export async function findDraft(userId: string, entitlementId: string) {
  const [row] = await db.select().from(assessmentSessions).where(and(eq(assessmentSessions.userId, userId), eq(assessmentSessions.draftForEntitlement, entitlementId), eq(assessmentSessions.status, "in_progress")));
  return row ?? null;
}
export async function library(userId: string) {
  return db.select({ ent: entitlements, product: products, order: orders, job: generationJobs, doc: { id: generatedDocuments.id, fileId: generatedDocuments.fileId, version: generatedDocuments.productVersion, methodology: generatedDocuments.methodologyVersion, size: files.size, createdAt: generatedDocuments.createdAt } })
    .from(entitlements).innerJoin(products, eq(products.id, entitlements.productId)).innerJoin(orderItems, eq(orderItems.id, entitlements.orderItemId)).innerJoin(orders, eq(orders.id, orderItems.orderId))
    .leftJoin(generationJobs, eq(generationJobs.entitlementId, entitlements.id)).leftJoin(generatedDocuments, eq(generatedDocuments.jobId, generationJobs.id)).leftJoin(files, eq(files.id, generatedDocuments.fileId))
    .where(eq(entitlements.userId, userId)).orderBy(desc(entitlements.createdAt));
}
export const ordersOf = (userId: string) =>
  db.select({ order: orders, item: orderItems }).from(orders).innerJoin(orderItems, eq(orderItems.orderId, orders.id)).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt));
export const assessmentsOf = (userId: string) =>
  db.select({ s: assessmentSessions, def: assessmentVersions.definition, version: assessmentVersions.version, kind: assessments.kind }).from(assessmentSessions)
    .innerJoin(assessmentVersions, eq(assessmentVersions.id, assessmentSessions.versionId)).innerJoin(assessments, eq(assessments.id, assessmentVersions.assessmentId))
    .where(eq(assessmentSessions.userId, userId)).orderBy(desc(assessmentSessions.createdAt));
