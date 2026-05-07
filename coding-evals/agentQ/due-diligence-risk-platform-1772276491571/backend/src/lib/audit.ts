import { auditTrail } from "../db/schema.ts";

/**
 * Create an audit log entry. Failures are logged but do not throw,
 * so audit logging never crashes the main operation.
 */
export async function createAuditLog(
  db: any,
  params: {
    workspaceId: string;
    userId: string;
    action: string;
    entityType: string;
    entityId: string;
    beforeState?: any;
    afterState?: any;
    ipAddress?: string;
    metadata?: any;
  }
): Promise<void> {
  try {
    await db.insert(auditTrail).values({
      workspaceId: params.workspaceId,
      userId: params.userId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      beforeState: params.beforeState ?? null,
      afterState: params.afterState ?? null,
      ipAddress: params.ipAddress ?? null,
      metadata: params.metadata ?? null,
    });
  } catch (err) {
    console.error("Failed to create audit log:", err);
  }
}
