import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import { notifications, users } from "../db/schema.ts";
import { eq, and, desc, count } from "drizzle-orm";
import { requireRole, getAuthUser } from "../middleware/auth.ts";

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// 1. GET / — List notifications for current user
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
	try {
		const { userId } = getAuthUser(c);
		const page = parseInt(c.req.query("page") ?? "1", 10);
		const limit = parseInt(c.req.query("limit") ?? "20", 10);
		const offset = (page - 1) * limit;
		const typeFilter = c.req.query("type") ?? null;
		const isReadFilter = c.req.query("is_read") ?? null;

		const conditions: any[] = [eq(notifications.userId, userId)];

		if (typeFilter && ["attendance", "fee", "score", "general"].includes(typeFilter)) {
			conditions.push(eq(notifications.type, typeFilter as "attendance" | "fee" | "score" | "general"));
		}

		if (isReadFilter === "true") {
			conditions.push(eq(notifications.isRead, true));
		} else if (isReadFilter === "false") {
			conditions.push(eq(notifications.isRead, false));
		}

		const whereClause = and(...conditions);

		// Get total count
		const [totalResult] = await db
			.select({ value: count() })
			.from(notifications)
			.where(whereClause);

		// Get paginated notifications
		const notificationRows = await db
			.select()
			.from(notifications)
			.where(whereClause)
			.orderBy(desc(notifications.createdAt))
			.limit(limit)
			.offset(offset);

		return c.json({
			data: notificationRows,
			total: totalResult.value,
			page,
			limit,
		});
	} catch (error) {
		console.error("Error fetching notifications:", error);
		return c.json({ error: "Failed to fetch notifications" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 2. PUT /read-all — Mark ALL notifications as read for current user
//    (Must be before /:id/read to avoid route param matching)
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/read-all", async (c: Context) => {
	try {
		const { userId } = getAuthUser(c);

		const result = await db
			.update(notifications)
			.set({ isRead: true })
			.where(
				and(
					eq(notifications.userId, userId),
					eq(notifications.isRead, false),
				),
			)
			.returning();

		return c.json({ success: true, updatedCount: result.length });
	} catch (error) {
		console.error("Error marking all notifications as read:", error);
		return c.json({ error: "Failed to mark all notifications as read" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 3. PUT /:id/read — Mark a single notification as read
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id/read", async (c: Context) => {
	try {
		const { userId } = getAuthUser(c);
		const { id } = c.req.param();

		// Find the notification
		const notification = await db.query.notifications.findFirst({
			where: eq(notifications.id, id),
		});

		if (!notification) {
			return c.json({ error: "Notification not found" }, 404);
		}

		// Only the notification owner can mark it as read
		if (notification.userId !== userId) {
			return c.json({ error: "Forbidden: not your notification" }, 403);
		}

		const [updated] = await db
			.update(notifications)
			.set({ isRead: true })
			.where(eq(notifications.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error marking notification as read:", error);
		return c.json({ error: "Failed to mark notification as read" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 4. GET /unread-count — Get unread notification count
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/unread-count", async (c: Context) => {
	try {
		const { userId } = getAuthUser(c);

		const [result] = await db
			.select({ unreadCount: count() })
			.from(notifications)
			.where(
				and(
					eq(notifications.userId, userId),
					eq(notifications.isRead, false),
				),
			);

		return c.json({ unreadCount: result.unreadCount });
	} catch (error) {
		console.error("Error fetching unread notification count:", error);
		return c.json({ error: "Failed to fetch unread count" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 5. POST / — Create a notification (admin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const body = await c.req.json();

		const { userId, type, title, message, referenceId, referenceType } = body;

		// Validate required fields
		if (!userId || !type || !title || !message) {
			return c.json(
				{ error: "userId, type, title, and message are required" },
				400,
			);
		}

		// Validate notification type
		const validTypes = ["attendance", "fee", "score", "general"];
		if (!validTypes.includes(type)) {
			return c.json(
				{ error: `type must be one of: ${validTypes.join(", ")}` },
				400,
			);
		}

		// Verify user exists
		const targetUser = await db.query.users.findFirst({
			where: eq(users.id, userId),
		});
		if (!targetUser) {
			return c.json({ error: "Target user not found" }, 404);
		}

		const [newNotification] = await db
			.insert(notifications)
			.values({
				userId,
				type: type as "attendance" | "fee" | "score" | "general",
				title,
				message,
				referenceId: referenceId ?? null,
				referenceType: referenceType ?? null,
			})
			.returning();

		return c.json(newNotification, 201);
	} catch (error) {
		console.error("Error creating notification:", error);
		return c.json({ error: "Failed to create notification" }, 500);
	}
});

export default app;
