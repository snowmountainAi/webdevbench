import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import {
	messages,
	users,
	parentStudent,
	batchStudents,
	batches,
} from "../db/schema.ts";
import { eq, and, or, desc, sql, count, inArray } from "drizzle-orm";
import { requireRole, getAuthUser } from "../middleware/auth.ts";

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// 1. POST / — Send a message
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/", requireRole("parent", "teacher", "admin", "superadmin"), async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);
		const body = await c.req.json();

		const { receiverId, content } = body;
		if (!receiverId || !content || typeof content !== "string" || content.trim().length === 0) {
			return c.json({ error: "receiverId and content are required" }, 400);
		}

		// Verify receiver exists
		const receiver = await db.query.users.findFirst({
			where: eq(users.id, receiverId),
		});
		if (!receiver) {
			return c.json({ error: "Receiver not found" }, 404);
		}

		// Sender cannot message themselves
		if (receiverId === userId) {
			return c.json({ error: "Cannot send a message to yourself" }, 400);
		}

		// Validate parent-teacher relationship
		if (role === "parent") {
			// Receiver must be a teacher who teaches one of sender's children
			// 1. Get student IDs linked to this parent
			const childLinks = await db
				.select({ studentId: parentStudent.studentId })
				.from(parentStudent)
				.where(eq(parentStudent.parentId, userId));
			const childIds = childLinks.map((l) => l.studentId);

			if (childIds.length === 0) {
				return c.json({ error: "You have no linked students" }, 403);
			}

			// 2. Get batch IDs those students are enrolled in
			const studentBatches = await db
				.select({ batchId: batchStudents.batchId })
				.from(batchStudents)
				.where(inArray(batchStudents.studentId, childIds));
			const batchIds = [...new Set(studentBatches.map((b) => b.batchId))];

			if (batchIds.length === 0) {
				return c.json({ error: "Your children are not enrolled in any batches" }, 403);
			}

			// 3. Check if receiver is the teacher of any of those batches
			const teacherBatch = await db
				.select({ id: batches.id })
				.from(batches)
				.where(and(inArray(batches.id, batchIds), eq(batches.teacherId, receiverId)))
				.limit(1);

			if (teacherBatch.length === 0) {
				return c.json({ error: "You can only message teachers who teach your children" }, 403);
			}
		} else if (role === "teacher") {
			// Receiver must be a parent of a student in sender's batches
			// 1. Get batch IDs where this teacher teaches
			const teacherBatches = await db
				.select({ id: batches.id })
				.from(batches)
				.where(eq(batches.teacherId, userId));
			const batchIds = teacherBatches.map((b) => b.id);

			if (batchIds.length === 0) {
				return c.json({ error: "You are not assigned to any batches" }, 403);
			}

			// 2. Get student IDs in those batches
			const batchStudentRows = await db
				.select({ studentId: batchStudents.studentId })
				.from(batchStudents)
				.where(inArray(batchStudents.batchId, batchIds));
			const studentIds = [...new Set(batchStudentRows.map((bs) => bs.studentId))];

			if (studentIds.length === 0) {
				return c.json({ error: "No students found in your batches" }, 403);
			}

			// 3. Check if receiver is a parent of one of those students
			const parentLink = await db
				.select({ id: parentStudent.id })
				.from(parentStudent)
				.where(
					and(
						eq(parentStudent.parentId, receiverId),
						inArray(parentStudent.studentId, studentIds),
					),
				)
				.limit(1);

			if (parentLink.length === 0) {
				return c.json({ error: "You can only message parents of students in your batches" }, 403);
			}
		}
		// admin/superadmin can message anyone — no extra validation needed

		const [newMessage] = await db
			.insert(messages)
			.values({
				senderId: userId,
				receiverId,
				content: content.trim(),
			})
			.returning();

		return c.json(newMessage, 201);
	} catch (error) {
		console.error("Error sending message:", error);
		return c.json({ error: "Failed to send message" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 2. GET /conversations — List conversations for current user
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/conversations", async (c: Context) => {
	try {
		const { userId } = getAuthUser(c);

		// Use raw SQL for the complex aggregation query
		const result = await db.execute(sql`
			WITH conversation_partners AS (
				SELECT DISTINCT
					CASE
						WHEN sender_id = ${userId} THEN receiver_id
						ELSE sender_id
					END AS other_user_id
				FROM messages
				WHERE sender_id = ${userId} OR receiver_id = ${userId}
			),
			last_messages AS (
				SELECT DISTINCT ON (
					CASE
						WHEN sender_id = ${userId} THEN receiver_id
						ELSE sender_id
					END
				)
					CASE
						WHEN sender_id = ${userId} THEN receiver_id
						ELSE sender_id
					END AS other_user_id,
					content AS last_message,
					created_at AS last_message_at
				FROM messages
				WHERE sender_id = ${userId} OR receiver_id = ${userId}
				ORDER BY
					CASE
						WHEN sender_id = ${userId} THEN receiver_id
						ELSE sender_id
					END,
					created_at DESC
			),
			unread_counts AS (
				SELECT
					sender_id AS other_user_id,
					COUNT(*)::int AS unread_count
				FROM messages
				WHERE receiver_id = ${userId} AND is_read = false
				GROUP BY sender_id
			)
			SELECT
				lm.other_user_id,
				u.full_name AS other_user_name,
				u.role AS other_user_role,
				lm.last_message,
				lm.last_message_at,
				COALESCE(uc.unread_count, 0)::int AS unread_count
			FROM last_messages lm
			INNER JOIN users u ON u.id = lm.other_user_id
			LEFT JOIN unread_counts uc ON uc.other_user_id = lm.other_user_id
			ORDER BY lm.last_message_at DESC
		`);

		return c.json({ data: result.rows ?? result });
	} catch (error) {
		console.error("Error fetching conversations:", error);
		return c.json({ error: "Failed to fetch conversations" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 3. GET /conversation/:userId — Get message history with a specific user
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/conversation/:userId", async (c: Context) => {
	try {
		const { userId: currentUserId } = getAuthUser(c);
		const { userId: otherUserId } = c.req.param();
		const page = parseInt(c.req.query("page") ?? "1", 10);
		const limit = parseInt(c.req.query("limit") ?? "50", 10);
		const offset = (page - 1) * limit;

		// Mark unread messages from the other user as read
		await db
			.update(messages)
			.set({ isRead: true })
			.where(
				and(
					eq(messages.senderId, otherUserId),
					eq(messages.receiverId, currentUserId),
					eq(messages.isRead, false),
				),
			);

		// Get total count
		const [totalResult] = await db
			.select({ value: count() })
			.from(messages)
			.where(
				or(
					and(eq(messages.senderId, currentUserId), eq(messages.receiverId, otherUserId)),
					and(eq(messages.senderId, otherUserId), eq(messages.receiverId, currentUserId)),
				),
			);

		// Get paginated messages with sender info
		const messageRows = await db
			.select({
				id: messages.id,
				senderId: messages.senderId,
				receiverId: messages.receiverId,
				content: messages.content,
				isRead: messages.isRead,
				createdAt: messages.createdAt,
				senderName: users.fullName,
				senderRole: users.role,
			})
			.from(messages)
			.innerJoin(users, eq(messages.senderId, users.id))
			.where(
				or(
					and(eq(messages.senderId, currentUserId), eq(messages.receiverId, otherUserId)),
					and(eq(messages.senderId, otherUserId), eq(messages.receiverId, currentUserId)),
				),
			)
			.orderBy(desc(messages.createdAt))
			.limit(limit)
			.offset(offset);

		return c.json({
			data: messageRows,
			total: totalResult.value,
			page,
			limit,
		});
	} catch (error) {
		console.error("Error fetching conversation:", error);
		return c.json({ error: "Failed to fetch conversation" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 4. PUT /:id/read — Mark a single message as read
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id/read", async (c: Context) => {
	try {
		const { userId } = getAuthUser(c);
		const { id } = c.req.param();

		// Find the message
		const message = await db.query.messages.findFirst({
			where: eq(messages.id, id),
		});

		if (!message) {
			return c.json({ error: "Message not found" }, 404);
		}

		// Only receiver can mark as read
		if (message.receiverId !== userId) {
			return c.json({ error: "Only the receiver can mark a message as read" }, 403);
		}

		const [updated] = await db
			.update(messages)
			.set({ isRead: true })
			.where(eq(messages.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error marking message as read:", error);
		return c.json({ error: "Failed to mark message as read" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 5. GET /unread-count — Get total unread message count
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/unread-count", async (c: Context) => {
	try {
		const { userId } = getAuthUser(c);

		const [result] = await db
			.select({ unreadCount: count() })
			.from(messages)
			.where(
				and(
					eq(messages.receiverId, userId),
					eq(messages.isRead, false),
				),
			);

		return c.json({ unreadCount: result.unreadCount });
	} catch (error) {
		console.error("Error fetching unread count:", error);
		return c.json({ error: "Failed to fetch unread count" }, 500);
	}
});

export default app;
