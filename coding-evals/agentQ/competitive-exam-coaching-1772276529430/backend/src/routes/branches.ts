import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import { branches } from "../db/schema.ts";
import { eq } from "drizzle-orm";
import { requireRole } from "../middleware/auth.ts";

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// GET / - List all branches
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
	try {
		const active = c.req.query("active");

		let branchList;
		if (active === "true") {
			branchList = await db.query.branches.findMany({
				where: eq(branches.isActive, true),
			});
		} else {
			branchList = await db.query.branches.findMany();
		}

		return c.json({ data: branchList });
	} catch (error) {
		console.error("Error listing branches:", error);
		return c.json({ error: "Failed to list branches" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// POST / - Create branch (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const body = await c.req.json();

		if (!body.name) {
			return c.json({ error: "Name is required" }, 400);
		}

		const [created] = await db
			.insert(branches)
			.values({
				name: body.name,
				address: body.address ?? null,
				city: body.city ?? null,
			})
			.returning();

		return c.json(created, 201);
	} catch (error) {
		console.error("Error creating branch:", error);
		return c.json({ error: "Failed to create branch" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// GET /:id - Get single branch details
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/:id", async (c: Context) => {
	try {
		const { id } = c.req.param();

		const branch = await db.query.branches.findFirst({
			where: eq(branches.id, id),
		});

		if (!branch) {
			return c.json({ error: "Branch not found" }, 404);
		}

		return c.json(branch);
	} catch (error) {
		console.error("Error fetching branch:", error);
		return c.json({ error: "Failed to fetch branch" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// PUT /:id - Update branch (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const { id } = c.req.param();
		const body = await c.req.json();

		const existing = await db.query.branches.findFirst({
			where: eq(branches.id, id),
		});
		if (!existing) {
			return c.json({ error: "Branch not found" }, 404);
		}

		const updateData: Record<string, any> = {};
		if (body.name !== undefined) updateData.name = body.name;
		if (body.address !== undefined) updateData.address = body.address;
		if (body.city !== undefined) updateData.city = body.city;
		if (body.is_active !== undefined) updateData.isActive = body.is_active;

		const [updated] = await db
			.update(branches)
			.set(updateData)
			.where(eq(branches.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error updating branch:", error);
		return c.json({ error: "Failed to update branch" }, 500);
	}
});

export default app;