import { Hono } from "hono";
import { db } from "../db/index.ts";
import { users, branches, batchStudents, batchTeachers, batches, parentStudents } from "../db/schema.ts";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);

// GET /me - Current user profile with role-specific data
app.get("/me", async (c) => {
  try {
    const jwtPayload = c.get("jwtPayload");
    const userId = Number(jwtPayload.app_userId);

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
      .where(eq(users.id, userId))
      .limit(1);

    if (data.length === 0) {
      return c.json({ error: "User not found" }, 404);
    }

    const userRecord = data[0];
    const result: any = { ...userRecord };

    // If student, include batch names
    if (userRecord.appRole === "student") {
      const studentBatches = await db
        .select({
          batchId: batchStudents.batchId,
          batchName: batches.name,
          joinedAt: batchStudents.joinedAt,
        })
        .from(batchStudents)
        .innerJoin(batches, eq(batchStudents.batchId, batches.id))
        .where(eq(batchStudents.studentId, userId));
      result.batches = studentBatches;

      // Include linked parents
      const linkedParents = await db
        .select({
          parentId: parentStudents.parentId,
          parentName: users.name,
          parentEmail: users.email,
        })
        .from(parentStudents)
        .innerJoin(users, eq(parentStudents.parentId, users.id))
        .where(eq(parentStudents.studentId, userId));
      result.linkedParents = linkedParents;
    }

    // If teacher, include batch assignments with subjects
    if (userRecord.appRole === "teacher") {
      const teacherBatches = await db
        .select({
          batchId: batchTeachers.batchId,
          batchName: batches.name,
          subject: batchTeachers.subject,
          assignedAt: batchTeachers.assignedAt,
        })
        .from(batchTeachers)
        .innerJoin(batches, eq(batchTeachers.batchId, batches.id))
        .where(eq(batchTeachers.teacherId, userId));
      result.batches = teacherBatches;
    }

    // If parent, include linked students
    if (userRecord.appRole === "parent") {
      const linkedStudents = await db
        .select({
          studentId: parentStudents.studentId,
          studentName: users.name,
          studentEmail: users.email,
        })
        .from(parentStudents)
        .innerJoin(users, eq(parentStudents.studentId, users.id))
        .where(eq(parentStudents.parentId, userId));
      result.linkedStudents = linkedStudents;
      result.children = linkedStudents.map((s: any) => ({ id: s.studentId, name: s.studentName }));
    }

    // Add snake_case aliases for frontend compatibility
    const response = {
      ...result,
      full_name: result.name,
      branch_name: result.branchName ?? null,
    };

    return c.json(response);
  } catch (error: any) {
    console.error("Get profile error:", error);
    return c.json({ error: "Failed to get profile" }, 500);
  }
});

// PUT /me - Update own profile (only name, phone, preferred_language)
app.put("/me", async (c) => {
  try {
    const jwtPayload = c.get("jwtPayload");
    const userId = Number(jwtPayload.app_userId);
    const body = await c.req.json();
    const { name, phone, preferred_language } = body;

    const updateData: Record<string, any> = {};
    if (name !== undefined) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone;
    if (preferred_language !== undefined) updateData.preferredLanguage = preferred_language;
    updateData.updatedAt = new Date().toISOString();

    if (Object.keys(updateData).length <= 1) {
      // Only updatedAt, no real fields
      return c.json({ error: "No valid fields to update. Allowed: name, phone, preferred_language" }, 400);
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
  } catch (error: any) {
    console.error("Update profile error:", error);
    return c.json({ error: "Failed to update profile" }, 500);
  }
});

// PUT /me/language - Update preferred language (kept for backward compatibility)
app.put("/me/language", async (c) => {
  try {
    const jwtPayload = c.get("jwtPayload");
    const userId = Number(jwtPayload.app_userId);
    const body = await c.req.json();
    const { language } = body;

    if (!language || !["en", "hi"].includes(language)) {
      return c.json({ error: "language must be 'en' or 'hi'" }, 400);
    }

    const [updated] = await db
      .update(users)
      .set({
        preferredLanguage: language,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (!updated) {
      return c.json({ error: "User not found" }, 404);
    }

    return c.json(updated);
  } catch (error: any) {
    console.error("Update language error:", error);
    return c.json({ error: "Failed to update language" }, 500);
  }
});

export default app;