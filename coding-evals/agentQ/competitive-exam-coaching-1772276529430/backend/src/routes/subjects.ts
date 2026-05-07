import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import { subjects } from "../db/schema.ts";
import { eq } from "drizzle-orm";
import { requireRole } from "../middleware/auth.ts";

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// GET / - List subjects (all authenticated users)
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
	try {
		const examType = c.req.query("exam_type");

		const conditions: any[] = [];
		if (examType === "JEE" || examType === "NEET") {
			conditions.push(eq(subjects.examType, examType));
		}

		const result = await db
			.select()
			.from(subjects)
			.where(conditions.length > 0 ? conditions[0] : undefined);

		return c.json({ data: result });
	} catch (error) {
		console.error("Error listing subjects:", error);
		return c.json({ error: "Failed to list subjects" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// POST / - Create subject (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const body = await c.req.json();

		if (!body.name) {
			return c.json({ error: "Name is required" }, 400);
		}
		if (body.exam_type !== "JEE" && body.exam_type !== "NEET") {
			return c.json({ error: "exam_type must be 'JEE' or 'NEET'" }, 400);
		}

		const [created] = await db
			.insert(subjects)
			.values({
				name: body.name,
				examType: body.exam_type,
			})
			.returning();

		return c.json(created, 201);
	} catch (error) {
		console.error("Error creating subject:", error);
		return c.json({ error: "Failed to create subject" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// PUT /:id - Update subject (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const { id } = c.req.param();
		const body = await c.req.json();

		const existing = await db.query.subjects.findFirst({
			where: eq(subjects.id, id),
		});
		if (!existing) {
			return c.json({ error: "Subject not found" }, 404);
		}

		const updateData: Record<string, any> = {};
		if (body.name !== undefined) updateData.name = body.name;
		if (body.exam_type !== undefined) {
			if (body.exam_type !== "JEE" && body.exam_type !== "NEET") {
				return c.json({ error: "exam_type must be 'JEE' or 'NEET'" }, 400);
			}
			updateData.examType = body.exam_type;
		}

		const [updated] = await db
			.update(subjects)
			.set(updateData)
			.where(eq(subjects.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error updating subject:", error);
		return c.json({ error: "Failed to update subject" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// DELETE /:id - Delete subject (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.delete("/:id", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const { id } = c.req.param();

		const existing = await db.query.subjects.findFirst({
			where: eq(subjects.id, id),
		});
		if (!existing) {
			return c.json({ error: "Subject not found" }, 404);
		}

		await db.delete(subjects).where(eq(subjects.id, id));

		return c.json({ success: true });
	} catch (error: any) {
		if (error.code === "23503" || error.message?.includes("foreign key")) {
			return c.json(
				{ error: "Cannot delete subject that is referenced by batches" },
				409,
			);
		}
		console.error("Error deleting subject:", error);
		return c.json({ error: "Failed to delete subject" }, 500);
	}
});

export default app;
