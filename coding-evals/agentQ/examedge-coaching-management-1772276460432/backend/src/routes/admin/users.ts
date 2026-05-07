import { Hono } from "hono";
import { db } from "../../db/index.ts";
import { users, branches, batchStudents, batchTeachers, parentStudents, batches } from "../../db/schema.ts";
import { eq, and, or, ilike, sql, desc } from "drizzle-orm";
import { requireSuperadmin } from "../../middleware/requireSuperadmin.ts";

const app = new Hono();

app.use("*", requireSuperadmin);

// GET / - List users with pagination, search, filters
app.get("/", async (c) => {
  try {
    const {
      page = "1",
      limit = "20",
      search,
      role,
      status,
      branch_id,
      is_active,
    } = c.req.query();

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.max(1, Math.min(100, Number(limit)));
    const offset = (pageNum - 1) * limitNum;

    const conditions: any[] = [];

    if (search) {
      conditions.push(
        or(
          ilike(users.name, `%${search}%`),
          ilike(users.email, `%${search}%`)
        )
      );
    }
    if (role) conditions.push(eq(users.appRole, role));
    if (status) conditions.push(eq(users.status, status));
    if (branch_id) conditions.push(eq(users.branchId, Number(branch_id)));
    if (is_active !== undefined) conditions.push(eq(users.isActive, is_active === "true"));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get total count
    const [{ count: total }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(whereClause);

    // Get paginated users with branch name
    const data = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        phone: users.phone,
        appRole: users.appRole,
        status: users.status,
        isActive: users.isActive,
        branchId: users.branchId,
        preferredLanguage: users.preferredLanguage,
        profileImageUrl: users.profileImageUrl,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        branchName: branches.name,
      })
      .from(users)
      .leftJoin(branches, eq(users.branchId, branches.id))
      .where(whereClause)
      .orderBy(desc(users.createdAt))
      .limit(limitNum)
      .offset(offset);

    return c.json({ data, total, page: pageNum, limit: limitNum });
  } catch (error: any) {
    console.error("List users error:", error);
    return c.json({ error: "Failed to list users" }, 500);
  }
});

// POST / - Create user (admin-managed)
app.post("/", async (c) => {
  try {
    const body = await c.req.json();
    const { name, email, phone, app_role, branch_id, preferred_language } = body;

    if (!email || !name || !app_role) {
      return c.json({ error: "name, email, and app_role are required" }, 400);
    }

    const validRoles = ["teacher", "student", "parent"];
    if (!validRoles.includes(app_role)) {
      return c.json({ error: `app_role must be one of: ${validRoles.join(", ")}` }, 400);
    }

    // Validate branch_id if provided
    if (branch_id) {
      const branch = await db
        .select()
        .from(branches)
        .where(eq(branches.id, Number(branch_id)))
        .limit(1);
      if (branch.length === 0) {
        return c.json({ error: "Invalid branch_id: branch not found" }, 400);
      }
    }

    // Check email uniqueness
    const existingUser = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existingUser.length > 0) {
      return c.json({ error: "A user with this email already exists" }, 409);
    }

    const [newUser] = await db
      .insert(users)
      .values({
        email,
        name,
        phone: phone ?? null,
        appRole: app_role,
        status: "active",
        isActive: true,
        branchId: branch_id ? Number(branch_id) : null,
        preferredLanguage: preferred_language ?? "en",
      })
      .returning();

    return c.json(newUser, 201);
  } catch (error: any) {
    if (error.code === "23505") {
      return c.json({ error: "A user with this email already exists" }, 409);
    }
    console.error("Create user error:", error);
    return c.json({ error: "Failed to create user" }, 500);
  }
});

// GET /:id - Get user details with batch assignments and parent-student links
app.get("/:id", async (c) => {
  try {
    const { id } = c.req.param();

    const data = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        phone: users.phone,
        appRole: users.appRole,
        status: users.status,
        isActive: users.isActive,
        branchId: users.branchId,
        preferredLanguage: users.preferredLanguage,
        profileImageUrl: users.profileImageUrl,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        branchName: branches.name,
      })
      .from(users)
      .leftJoin(branches, eq(users.branchId, branches.id))
      .where(eq(users.id, Number(id)))
      .limit(1);

    if (data.length === 0) {
      return c.json({ error: "User not found" }, 404);
    }

    const userRecord = data[0];
    const result: any = { ...userRecord };

    // Include batch assignments based on role
    if (userRecord.appRole === "student") {
      const studentBatches = await db
        .select({
          id: batchStudents.id,
          batchId: batchStudents.batchId,
          batchName: batches.name,
          joinedAt: batchStudents.joinedAt,
        })
        .from(batchStudents)
        .innerJoin(batches, eq(batchStudents.batchId, batches.id))
        .where(eq(batchStudents.studentId, Number(id)));
      result.batchAssignments = studentBatches;
    }

    if (userRecord.appRole === "teacher") {
      const teacherBatches = await db
        .select({
          id: batchTeachers.id,
          batchId: batchTeachers.batchId,
          batchName: batches.name,
          subject: batchTeachers.subject,
          assignedAt: batchTeachers.assignedAt,
        })
        .from(batchTeachers)
        .innerJoin(batches, eq(batchTeachers.batchId, batches.id))
        .where(eq(batchTeachers.teacherId, Number(id)));
      result.batchAssignments = teacherBatches;
    }

    // Include parent-student links
    if (userRecord.appRole === "parent") {
      const linkedStudents = await db
        .select({
          linkId: parentStudents.id,
          studentId: parentStudents.studentId,
          studentName: users.name,
          studentEmail: users.email,
        })
        .from(parentStudents)
        .innerJoin(users, eq(parentStudents.studentId, users.id))
        .where(eq(parentStudents.parentId, Number(id)));
      result.linkedStudents = linkedStudents;
    }

    if (userRecord.appRole === "student") {
      const linkedParents = await db
        .select({
          linkId: parentStudents.id,
          parentId: parentStudents.parentId,
          parentName: users.name,
          parentEmail: users.email,
        })
        .from(parentStudents)
        .innerJoin(users, eq(parentStudents.parentId, users.id))
        .where(eq(parentStudents.studentId, Number(id)));
      result.linkedParents = linkedParents;
    }

    return c.json(result);
  } catch (error: any) {
    console.error("Get user error:", error);
    return c.json({ error: "Failed to get user" }, 500);
  }
});

// PUT /:id - Update user
app.put("/:id", async (c) => {
  try {
    const { id } = c.req.param();
    const body = await c.req.json();
    const { name, phone, branch_id, preferred_language, is_active } = body;

    const updateData: Record<string, any> = {};
    if (name !== undefined) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone;
    if (branch_id !== undefined) updateData.branchId = branch_id ? Number(branch_id) : null;
    if (preferred_language !== undefined) updateData.preferredLanguage = preferred_language;
    if (is_active !== undefined) updateData.isActive = is_active;
    updateData.updatedAt = new Date().toISOString();

    const [updated] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, Number(id)))
      .returning();

    if (!updated) {
      return c.json({ error: "User not found" }, 404);
    }

    return c.json(updated);
  } catch (error: any) {
    console.error("Update user error:", error);
    return c.json({ error: "Failed to update user" }, 500);
  }
});

// PUT /:id/deactivate - Deactivate user
app.put("/:id/deactivate", async (c) => {
  try {
    const { id } = c.req.param();

    const [updated] = await db
      .update(users)
      .set({
        isActive: false,
        status: "inactive",
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, Number(id)))
      .returning();

    if (!updated) {
      return c.json({ error: "User not found" }, 404);
    }

    return c.json(updated);
  } catch (error: any) {
    console.error("Deactivate user error:", error);
    return c.json({ error: "Failed to deactivate user" }, 500);
  }
});

// POST /:id/activate - Activate user
app.post("/:id/activate", async (c) => {
  try {
    const { id } = c.req.param();

    const [updated] = await db
      .update(users)
      .set({
        isActive: true,
        status: "active",
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, Number(id)))
      .returning();

    if (!updated) {
      return c.json({ error: "User not found" }, 404);
    }

    return c.json(updated);
  } catch (error: any) {
    console.error("Activate user error:", error);
    return c.json({ error: "Failed to activate user" }, 500);
  }
});

// PUT /:id/status - Change user status
app.put("/:id/status", async (c) => {
  try {
    const { id } = c.req.param();
    const jwtPayload = c.get("jwtPayload");
    const body = await c.req.json();
    const { status } = body;

    const validStatuses = ["active", "suspended", "rejected", "inactive", "pending"];
    if (!status || !validStatuses.includes(status)) {
      return c.json({ error: `Status must be one of: ${validStatuses.join(", ")}` }, 400);
    }

    if (jwtPayload.app_userId === Number(id)) {
      return c.json({ error: "Cannot change your own status" }, 400);
    }

    const [updated] = await db
      .update(users)
      .set({
        status,
        isActive: status === "active",
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, Number(id)))
      .returning();

    if (!updated) {
      return c.json({ error: "User not found" }, 404);
    }

    return c.json(updated);
  } catch (error: any) {
    console.error("Change user status error:", error);
    return c.json({ error: "Failed to change user status" }, 500);
  }
});

// DELETE /:id - Deactivate user (soft delete)
app.delete("/:id", async (c) => {
  try {
    const { id } = c.req.param();
    const jwtPayload = c.get("jwtPayload");

    if (jwtPayload.app_userId === Number(id)) {
      return c.json({ error: "Cannot deactivate your own account" }, 400);
    }

    const [updated] = await db
      .update(users)
      .set({
        isActive: false,
        status: "inactive",
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, Number(id)))
      .returning();

    if (!updated) {
      return c.json({ error: "User not found" }, 404);
    }

    return c.json({ success: true });
  } catch (error: any) {
    console.error("Delete user error:", error);
    return c.json({ error: "Failed to deactivate user" }, 500);
  }
});

export default app;