import { db } from "../db/index.ts";
import { auditTrail } from "../db/schema.ts";
import type { Context } from "hono";

/**
 * Extract IP address from Hono context headers.
 */
export function extractIpAddress(c: Context): string {
  const forwarded = c.req.header("X-Forwarded-For");
  if (forwarded) {
    // Take the first IP if comma-separated
    return forwarded.split(",")[0].trim();
  }
  const realIp = c.req.header("X-Real-Ip");
  if (realIp) {
    return realIp.trim();
  }
  return "unknown";
}

/**
 * Create an audit log entry.
 */
export async function createAuditLog(
  dbInstance: typeof db,
  params: {
    workspaceId: string;
    userId: string;
    userEmail?: string;
    action: string;
    entityType: string;
    entityId: string;
    ipAddress?: string;
    before?: Record<string, any> | null;
    after?: Record<string, any> | null;
    aiModelUsed?: string | null;
    creditCost?: number | null;
  }
) {
  try {
    const [entry] = await dbInstance
      .insert(auditTrail)
      .values({
        workspaceId: params.workspaceId,
        userId: params.userId,
        userEmail: params.userEmail ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        ipAddress: params.ipAddress ?? "unknown",
        beforeState: params.before ?? null,
        afterState: params.after ?? null,
        aiModelUsed: params.aiModelUsed ?? null,
        creditCost: params.creditCost ?? null,
      })
      .returning();
    return entry;
  } catch (err) {
    console.error("Failed to create audit log:", err);
    return null;
  }
}
