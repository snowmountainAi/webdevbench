import { Hono } from "hono";
import { eq, and, desc, sql, count, isNull } from "drizzle-orm";
import { db } from "../db/index.ts";
import { notifications } from "../db/schema.ts";
import { verifyToken, requireWorkspace } from "../middleware/auth.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const notificationsApp = new Hono<AppEnv>();

// Apply auth to all routes
notificationsApp.use("*", verifyToken());
notificationsApp.use("*", requireWorkspace());

// ============================================================
// GET /notifications — List notifications for current user
// ============================================================
notificationsApp.get("/notifications", async (c) => {
  try {
    const userId = c.get("userId") as string;
    const { page: pageStr = "1", limit: limitStr = "20" } = c.req.query();

    const page = Math.max(1, Number(pageStr) || 1);
    const limit = Math.min(100, Math.max(1, Number(limitStr) || 20));
    const offset = (page - 1) * limit;

    const whereUser = eq(notifications.userId, userId);

    const items = await db
      .select()
      .from(notifications)
      .where(whereUser)
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);

    const [totalResult] = await db
      .select({ count: count() })
      .from(notifications)
      .where(whereUser);

    const [unreadResult] = await db
      .select({ count: count() })
      .from(notifications)
      .where(and(whereUser, isNull(notifications.readAt)));

    return c.json({
      data: items,
      total: totalResult.count,
      page,
      limit,
      unreadCount: unreadResult.count,
    });
  } catch (err: any) {
    console.error("list-notifications error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// GET /notifications/unread-count — Return count of unread notifications
// NOTE: Must be defined BEFORE /:id/read to avoid `:id` matching issues
// ============================================================
notificationsApp.get("/notifications/unread-count", async (c) => {
  try {
    const userId = c.get("userId") as string;

    const [result] = await db
      .select({ count: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));

    return c.json({ unread_count: result.count });
  } catch (err: any) {
    console.error("unread-count error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// PUT /notifications/read-all — Mark all unread notifications as read
// NOTE: Must be defined BEFORE /:id/read to avoid `:id` matching "read-all"
// ============================================================
notificationsApp.put("/notifications/read-all", async (c) => {
  try {
    const userId = c.get("userId") as string;

    const result = await db
      .update(notifications)
      .set({ readAt: sql`now()` })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
      .returning();

    return c.json({ updated: result.length });
  } catch (err: any) {
    console.error("mark-all-read error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// PUT /notifications/:id/read — Mark single notification as read
// ============================================================
notificationsApp.put("/notifications/:id/read", async (c) => {
  try {
    const userId = c.get("userId") as string;
    const notificationId = c.req.param("id");

    const [notification] = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
      .limit(1);

    if (!notification) {
      return c.json({ error: "Notification not found" }, 404);
    }

    const [updated] = await db
      .update(notifications)
      .set({ readAt: sql`now()` })
      .where(eq(notifications.id, notificationId))
      .returning();

    return c.json(updated);
  } catch (err: any) {
    console.error("mark-read error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

export default notificationsApp;
