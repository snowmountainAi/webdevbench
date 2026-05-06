import { db } from "../db/index.ts";
import { notifications } from "../db/schema.ts";

/**
 * Create a notification for a user.
 */
export async function createNotification(
  dbInstance: typeof db,
  params: {
    workspaceId: string;
    userId: string;
    type: string;
    title: string;
    message: string;
    relatedEntityType?: string | null;
    relatedEntityId?: string | null;
  }
) {
  try {
    const [entry] = await dbInstance
      .insert(notifications)
      .values({
        workspaceId: params.workspaceId,
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        relatedEntityType: params.relatedEntityType ?? null,
        relatedEntityId: params.relatedEntityId ?? null,
      })
      .returning();
    return entry;
  } catch (err) {
    console.error("Failed to create notification:", err);
    return null;
  }
}
