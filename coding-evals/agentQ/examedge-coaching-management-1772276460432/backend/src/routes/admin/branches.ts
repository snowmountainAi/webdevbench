import { Hono } from "hono";
import { db } from "../../db/index.ts";
import { branches, users } from "../../db/schema.ts";
import { eq, sql, and } from "drizzle-orm";
import { requireSuperadmin } from "../../middleware/requireSuperadmin.ts";

const app = new Hono();

app.use("*", requireSuperadmin);

// GET / - List all branches
app.get("/", async (c) => {
  try {
    const allBranches = await db.select().from(branches);
    return c.json(allBranches);
  } catch (err: any) {
    console.error("Error listing branches:", err);
    return c.json({ error: "Failed to fetch branches" }, 500);
  }
});

// GET /:id - Get branch details with user counts
app.get("/:id", async (c) => {
  const { id } = c.req.param();
  try {
    const [branch] = await db.select().from(branches).where(eq(branches.id, Number(id)));
    if (!branch) {
      return c.json({ error: "Branch not found" }, 404);
    }

    // Get user counts grouped by role
    const roleCounts = await db.execute(sql`
      SELECT app_role AS "appRole", count(*)::int AS count
      FROM users
      WHERE branch_id = ${Number(id)} AND is_active = true
      GROUP BY app_role
    `);

    const userCounts: Record<string, number> = {};
    const rows = roleCounts.rows || roleCounts;
    for (const row of rows as any[]) {
      userCounts[row.appRole + "s"] = row.count;
    }

    return c.json({ ...branch, userCounts });
  } catch (err: any) {
    console.error("Error fetching branch:", err);
    return c.json({ error: "Failed to fetch branch" }, 500);
  }
});

// POST / - Create a new branch
app.post("/", async (c) => {
  try {
    const body = await c.req.json();

    if (!body.name || typeof body.name !== "string" || body.name.trim() === "") {
      return c.json({ error: "Branch name is required" }, 400);
    }

    const [newBranch] = await db
      .insert(branches)
      .values({
        name: body.name.trim(),
        address: body.address ?? null,
        contactPhone: body.contactPhone ?? null,
      })
      .returning();

    return c.json(newBranch, 201);
  } catch (err: any) {
    console.error("Error creating branch:", err);
    return c.json({ error: "Failed to create branch" }, 500);
  }
});

// PUT /:id - Update a branch
app.put("/:id", async (c) => {
  const { id } = c.req.param();
  try {
    const body = await c.req.json();

    const updateData: Record<string, any> = {};
    if (body.name !== undefined) updateData.name = body.name;
    if (body.address !== undefined) updateData.address = body.address;
    if (body.contactPhone !== undefined) updateData.contactPhone = body.contactPhone;
    if (body.isActive !== undefined) updateData.isActive = body.isActive;
    updateData.updatedAt = new Date().toISOString();

    const [updated] = await db
      .update(branches)
      .set(updateData)
      .where(eq(branches.id, Number(id)))
      .returning();

    if (!updated) {
      return c.json({ error: "Branch not found" }, 404);
    }

    return c.json(updated);
  } catch (err: any) {
    console.error("Error updating branch:", err);
    return c.json({ error: "Failed to update branch" }, 500);
  }
});

// DELETE /:id - Soft delete a branch (set isActive = false)
app.delete("/:id", async (c) => {
  const { id } = c.req.param();
  try {
    const [updated] = await db
      .update(branches)
      .set({ isActive: false, updatedAt: new Date().toISOString() })
      .where(eq(branches.id, Number(id)))
      .returning();

    if (!updated) {
      return c.json({ error: "Branch not found" }, 404);
    }

    return c.json({ success: true, message: "Branch deactivated successfully" });
  } catch (err: any) {
    console.error("Error deleting branch:", err);
    return c.json({ error: "Failed to delete branch" }, 500);
  }
});

export default app;