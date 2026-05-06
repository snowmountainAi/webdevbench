import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import { rooms, branches } from "../db/schema.ts";
import { eq, and } from "drizzle-orm";
import { requireRole, getAuthUser } from "../middleware/auth.ts";

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// GET / - List rooms (role-based filtering)
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
	try {
		const { role, branchId: userBranchId } = getAuthUser(c);
		let branchIdFilter = c.req.query("branch_id") ?? null;

		// Non-admin/superadmin users can only see rooms in their branch
		if (role !== "admin" && role !== "superadmin") {
			branchIdFilter = userBranchId;
		}

		const conditions: any[] = [eq(rooms.isActive, true)];
		if (branchIdFilter) {
			conditions.push(eq(rooms.branchId, branchIdFilter));
		}

		const result = await db.query.rooms.findMany({
			where: and(...conditions),
			with: {
				branch: true,
			},
		});

		return c.json({ data: result });
	} catch (error) {
		console.error("Error listing rooms:", error);
		return c.json({ error: "Failed to list rooms" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// POST / - Create room (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const body = await c.req.json();

		if (!body.name) {
			return c.json({ error: "Name is required" }, 400);
		}
		if (!body.branch_id) {
			return c.json({ error: "branch_id is required" }, 400);
		}

		// Verify branch exists
		const branch = await db.query.branches.findFirst({
			where: eq(branches.id, body.branch_id),
		});
		if (!branch) {
			return c.json({ error: "Branch not found" }, 404);
		}

		const [created] = await db
			.insert(rooms)
			.values({
				name: body.name,
				branchId: body.branch_id,
				capacity: body.capacity ?? null,
			})
			.returning();

		return c.json(created, 201);
	} catch (error) {
		console.error("Error creating room:", error);
		return c.json({ error: "Failed to create room" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// PUT /:id - Update room (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const { id } = c.req.param();
		const body = await c.req.json();

		const existing = await db.query.rooms.findFirst({
			where: eq(rooms.id, id),
		});
		if (!existing) {
			return c.json({ error: "Room not found" }, 404);
		}

		const updateData: Record<string, any> = {};
		if (body.name !== undefined) updateData.name = body.name;
		if (body.branch_id !== undefined) updateData.branchId = body.branch_id;
		if (body.capacity !== undefined) updateData.capacity = body.capacity;
		if (body.is_active !== undefined) updateData.isActive = body.is_active;

		const [updated] = await db
			.update(rooms)
			.set(updateData)
			.where(eq(rooms.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error updating room:", error);
		return c.json({ error: "Failed to update room" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// DELETE /:id - Soft-delete room (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.delete("/:id", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const { id } = c.req.param();

		const existing = await db.query.rooms.findFirst({
			where: eq(rooms.id, id),
		});
		if (!existing) {
			return c.json({ error: "Room not found" }, 404);
		}

		await db
			.update(rooms)
			.set({ isActive: false })
			.where(eq(rooms.id, id));

		return c.json({ success: true });
	} catch (error) {
		console.error("Error deleting room:", error);
		return c.json({ error: "Failed to delete room" }, 500);
	}
});

export default app;
