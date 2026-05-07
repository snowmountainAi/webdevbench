import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import { users } from "../db/schema.ts";
import { eq } from "drizzle-orm";
import { getAuthUser } from "../middleware/auth.ts";

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// GET / - Get current user's profile
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
	try {
		const { userId } = getAuthUser(c);

		if (!userId) {
			return c.json({ error: "Unauthorized" }, 401);
		}

		const user = await db.query.users.findFirst({
			where: eq(users.id, userId),
			with: {
				branch: true,
			},
		});

		if (!user) {
			return c.json({ error: "User not found" }, 404);
		}

		return c.json(user);
	} catch (error) {
		console.error("Error fetching profile:", error);
		return c.json({ error: "Failed to fetch profile" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// PUT / - Update own profile (limited fields)
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/", async (c: Context) => {
	try {
		const { userId } = getAuthUser(c);

		if (!userId) {
			return c.json({ error: "Unauthorized" }, 401);
		}

		const body = await c.req.json();

		// Only allow updating specific fields
		const updateData: Record<string, any> = {};
		if (body.fullName !== undefined) updateData.fullName = body.fullName;
		if (body.phone !== undefined) updateData.phone = body.phone;
		if (body.avatarUrl !== undefined) updateData.avatarUrl = body.avatarUrl;
		updateData.updatedAt = new Date();

		if (Object.keys(updateData).length <= 1) {
			// Only updatedAt, no actual changes
			return c.json(
				{ error: "No valid fields to update. Allowed: fullName, phone, avatarUrl" },
				400,
			);
		}

		const [updated] = await db
			.update(users)
			.set(updateData)
			.where(eq(users.id, userId))
			.returning();

		if (!updated) {
			return c.json({ error: "User not found" }, 404);
		}

		return c.json(updated);
	} catch (error) {
		console.error("Error updating profile:", error);
		return c.json({ error: "Failed to update profile" }, 500);
	}
});

export default app;