import { Hono } from "hono";
import { db } from "../db/index.ts";
import { notifications } from "../db/schema.ts";
import { eq, and, sql, desc, count } from "drizzle-orm";
import { requireAuth } from "../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);

// GET / - List notifications for the authenticated user
app.get("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const userId = jwt.app_userId;
    const page = Number(c.req.query("page") || "1");
    const limit = Number(c.req.query("limit") || "20");
    const unreadOnly = c.req.query("unread_only") === "true";
    const typeFilter = c.req.query("type");
    const offset = (page - 1) * limit;

    const conditions = [eq(notifications.userId, userId)];
    if (unreadOnly) {
      conditions.push(eq(notifications.isRead, false));
    }
    if (typeFilter && ["announcement", "fee_reminder", "fee_overdue", "weekly_report", "absence_alert"].includes(typeFilter)) {
      conditions.push(eq(notifications.type, typeFilter));
    }

    const whereClause = conditions.length === 1 ? conditions[0] : and(...conditions);

    const [totalResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(whereClause);

    const data = await db
      .select()
      .from(notifications)
      .where(whereClause)
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);

    return c.json({
      data,
      total: totalResult?.count ?? 0,
      page,
      limit,
    });
  } catch (err: any) {
    console.error("Error fetching notifications:", err);
    return c.json({ error: "Failed to fetch notifications" }, 500);
  }
});

// GET /unread-count - Get unread notification count
app.get("/unread-count", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const userId = jwt.app_userId;

    const [result] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false)
        )
      );

    return c.json({ count: result?.count ?? 0 });
  } catch (err: any) {
    console.error("Error fetching unread count:", err);
    return c.json({ error: "Failed to fetch unread count" }, 500);
  }
});

// PUT /read-all - Mark all notifications as read (MUST be before /:id/read to avoid route conflict)
app.put("/read-all", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const userId = jwt.app_userId;

    const result = await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false)
        )
      )
      .returning({ id: notifications.id });

    return c.json({ success: true, updated: result.length });
  } catch (err: any) {
    console.error("Error marking all as read:", err);
    return c.json({ error: "Failed to mark all as read" }, 500);
  }
});

// PUT /:id/read - Mark a single notification as read
app.put("/:id/read", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const userId = jwt.app_userId;
    const id = Number(c.req.param("id"));

    if (isNaN(id)) {
      return c.json({ error: "Invalid notification ID" }, 400);
    }

    // Validate notification belongs to user
    const [notif] = await db
      .select({ id: notifications.id, userId: notifications.userId })
      .from(notifications)
      .where(eq(notifications.id, id));

    if (!notif) {
      return c.json({ error: "Notification not found" }, 404);
    }

    if (Number(notif.userId) !== Number(userId)) {
      return c.json({ error: "Not authorized to modify this notification" }, 403);
    }

    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, id));

    return c.json({ success: true });
  } catch (err: any) {
    console.error("Error marking notification as read:", err);
    return c.json({ error: "Failed to mark as read" }, 500);
  }
});

export default app;
