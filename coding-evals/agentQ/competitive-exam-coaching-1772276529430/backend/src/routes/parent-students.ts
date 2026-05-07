import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import { parentStudent, users } from "../db/schema.ts";
import { eq, and } from "drizzle-orm";
import { requireRole } from "../middleware/auth.ts";

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// POST / - Link parent to student (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const body = await c.req.json();

		if (!body.parent_id || !body.student_id) {
			return c.json({ error: "parent_id and student_id are required" }, 400);
		}

		// Validate parent exists with role 'parent'
		const parent = await db.query.users.findFirst({
			where: eq(users.id, body.parent_id),
		});
		if (!parent) {
			return c.json({ error: "Parent not found" }, 404);
		}
		if (parent.role !== "parent") {
			return c.json({ error: "Specified user is not a parent" }, 400);
		}

		// Validate student exists with role 'student'
		const student = await db.query.users.findFirst({
			where: eq(users.id, body.student_id),
		});
		if (!student) {
			return c.json({ error: "Student not found" }, 404);
		}
		if (student.role !== "student") {
			return c.json({ error: "Specified user is not a student" }, 400);
		}

		// Check for duplicate
		const existing = await db.query.parentStudent.findFirst({
			where: and(
				eq(parentStudent.parentId, body.parent_id),
				eq(parentStudent.studentId, body.student_id),
			),
		});
		if (existing) {
			return c.json({ error: "This parent-student link already exists" }, 409);
		}

		const [created] = await db
			.insert(parentStudent)
			.values({
				parentId: body.parent_id,
				studentId: body.student_id,
			})
			.returning();

		return c.json(created, 201);
	} catch (error) {
		console.error("Error linking parent to student:", error);
		return c.json({ error: "Failed to link parent to student" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// GET /:parentId - Get children linked to a parent
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/:parentId", async (c: Context) => {
	try {
		const { parentId } = c.req.param();

		const result = await db
			.select({
				id: users.id,
				fullName: users.fullName,
				email: users.email,
				phone: users.phone,
				branchId: users.branchId,
			})
			.from(parentStudent)
			.innerJoin(users, eq(parentStudent.studentId, users.id))
			.where(eq(parentStudent.parentId, parentId));

		return c.json({ data: result });
	} catch (error) {
		console.error("Error fetching parent's children:", error);
		return c.json({ error: "Failed to fetch children" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// DELETE /:id - Delete parent-student link (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.delete("/:id", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const { id } = c.req.param();

		const [deleted] = await db
			.delete(parentStudent)
			.where(eq(parentStudent.id, id))
			.returning();

		if (!deleted) {
			return c.json({ error: "Parent-student link not found" }, 404);
		}

		return c.json({ success: true });
	} catch (error) {
		console.error("Error deleting parent-student link:", error);
		return c.json({ error: "Failed to delete link" }, 500);
	}
});

export default app;
