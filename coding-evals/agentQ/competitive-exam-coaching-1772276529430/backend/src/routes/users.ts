import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import { users, parentStudent } from "../db/schema.ts";
import { eq, and, or, like, sql, desc } from "drizzle-orm";
import { requireRole, getAuthUser } from "../middleware/auth.ts";

const app = new Hono();

// All user management endpoints require admin or superadmin
app.use("*", requireRole("admin", "superadmin"));

// ═══════════════════════════════════════════════════════════════════════════════
// GET / - List all users with pagination, search, and filters
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
	try {
		const {
			role,
			branch_id,
			status,
			search,
			page = "1",
			limit = "20",
		} = c.req.query();

		const pageNum = Math.max(1, Number(page));
		const limitNum = Math.min(100, Math.max(1, Number(limit)));
		const offset = (pageNum - 1) * limitNum;

		// Build where conditions
		const conditions: ReturnType<typeof eq>[] = [];

		if (role) {
			conditions.push(eq(users.role, role as any));
		}
		if (branch_id) {
			conditions.push(eq(users.branchId, branch_id));
		}
		if (status) {
			conditions.push(eq(users.status, status as any));
		}
		if (search) {
			const searchPattern = `%${search.toLowerCase()}%`;
			conditions.push(
				or(
					sql`lower(${users.fullName}) like ${searchPattern}`,
					sql`lower(${users.email}) like ${searchPattern}`,
				)!,
			);
		}

		const whereClause =
			conditions.length > 0 ? and(...conditions) : undefined;

		// Get users
		const userList = await db
			.select()
			.from(users)
			.where(whereClause)
			.orderBy(desc(users.createdAt))
			.limit(limitNum)
			.offset(offset);

		// Get total count
		const countResult = await db
			.select({ value: sql<number>`count(*)` })
			.from(users)
			.where(whereClause);

		const total = Number(countResult[0]?.value ?? 0);

		return c.json({
			data: userList,
			total,
			page: pageNum,
			limit: limitNum,
		});
	} catch (error) {
		console.error("Error listing users:", error);
		return c.json({ error: "Failed to list users" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// POST / - Admin creates a user (teacher/student/parent)
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/", async (c: Context) => {
	try {
		const body = await c.req.json();
		const { email, fullName, phone, role, branchId, studentId } = body;

		// Validation
		if (!email) {
			return c.json({ error: "Email is required" }, 400);
		}
		if (!role) {
			return c.json({ error: "Role is required" }, 400);
		}

		const allowedRoles = ["teacher", "student", "parent"];
		if (!allowedRoles.includes(role)) {
			return c.json(
				{
					error: `Invalid role: ${role}. Must be one of: ${allowedRoles.join(", ")}`,
				},
				400,
			);
		}

		// Check if user with email already exists
		const existingUser = await db.query.users.findFirst({
			where: eq(users.email, email),
		});
		if (existingUser) {
			return c.json({ error: "A user with this email already exists" }, 409);
		}

		// Admin-created users are automatically active (pre-approved)
		const [newUser] = await db
			.insert(users)
			.values({
				email,
				fullName: fullName ?? null,
				phone: phone ?? null,
				role: role as "teacher" | "student" | "parent",
				status: "active",
				branchId: branchId ?? null,
			})
			.returning();

		// If role is parent and studentId is provided, create parentStudent record
		if (role === "parent" && studentId) {
			try {
				await db.insert(parentStudent).values({
					parentId: newUser.id,
					studentId: studentId,
				});
			} catch (err) {
				console.error("Error creating parent-student link:", err);
				// Don't fail the user creation, just log
			}
		}

		return c.json(newUser, 201);
	} catch (error: any) {
		if (
			error?.message?.includes("unique") ||
			error?.message?.includes("duplicate")
		) {
			return c.json({ error: "A user with this email already exists" }, 409);
		}
		console.error("Error creating user:", error);
		return c.json({ error: "Failed to create user" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// GET /:id - Get single user details
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/:id", async (c: Context) => {
	try {
		const { id } = c.req.param();

		const user = await db.query.users.findFirst({
			where: eq(users.id, id),
			with: {
				branch: true,
			},
		});

		if (!user) {
			return c.json({ error: "User not found" }, 404);
		}

		return c.json(user);
	} catch (error) {
		console.error("Error fetching user:", error);
		return c.json({ error: "Failed to fetch user" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// PUT /:id - Admin updates user details
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id", async (c: Context) => {
	try {
		const { id } = c.req.param();
		const body = await c.req.json();

		// Check user exists
		const existingUser = await db.query.users.findFirst({
			where: eq(users.id, id),
		});
		if (!existingUser) {
			return c.json({ error: "User not found" }, 404);
		}

		// Cannot modify superadmin users
		if (existingUser.role === "superadmin") {
			return c.json({ error: "Cannot modify superadmin users" }, 403);
		}

		// Only allow updating specific fields
		const updateData: Record<string, any> = {};
		if (body.fullName !== undefined) updateData.fullName = body.fullName;
		if (body.phone !== undefined) updateData.phone = body.phone;
		if (body.branchId !== undefined) updateData.branchId = body.branchId;
		if (body.status !== undefined) updateData.status = body.status;
		updateData.updatedAt = new Date();

		const [updated] = await db
			.update(users)
			.set(updateData)
			.where(eq(users.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error updating user:", error);
		return c.json({ error: "Failed to update user" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// DELETE /:id - Soft delete (set status to suspended)
// ═══════════════════════════════════════════════════════════════════════════════
app.delete("/:id", async (c: Context) => {
	try {
		const { id } = c.req.param();

		const existingUser = await db.query.users.findFirst({
			where: eq(users.id, id),
		});
		if (!existingUser) {
			return c.json({ error: "User not found" }, 404);
		}

		// Cannot delete superadmin
		if (existingUser.role === "superadmin") {
			return c.json({ error: "Cannot delete superadmin users" }, 403);
		}

		await db
			.update(users)
			.set({ status: "suspended", updatedAt: new Date() })
			.where(eq(users.id, id));

		return c.json({ success: true });
	} catch (error) {
		console.error("Error deleting user:", error);
		return c.json({ error: "Failed to delete user" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// PUT /:id/status - Admin approves/rejects/suspends users
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id/status", async (c: Context) => {
	try {
		const { id } = c.req.param();
		const body = await c.req.json();
		const { status } = body;

		const validStatuses = ["active", "suspended", "rejected"];
		if (!status || !validStatuses.includes(status)) {
			return c.json(
				{
					error: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
				},
				400,
			);
		}

		const existingUser = await db.query.users.findFirst({
			where: eq(users.id, id),
		});
		if (!existingUser) {
			return c.json({ error: "User not found" }, 404);
		}

		// Cannot change superadmin status
		if (existingUser.role === "superadmin") {
			return c.json({ error: "Cannot change superadmin status" }, 403);
		}

		const [updated] = await db
			.update(users)
			.set({
				status: status as "active" | "suspended" | "rejected",
				updatedAt: new Date(),
			})
			.where(eq(users.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error updating user status:", error);
		return c.json({ error: "Failed to update user status" }, 500);
	}
});

export default app;