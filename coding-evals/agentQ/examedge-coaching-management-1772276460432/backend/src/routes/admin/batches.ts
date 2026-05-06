import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  batches,
  branches,
  batchStudents,
  batchTeachers,
  users,
} from "../../db/schema.ts";
import { eq, and, sql } from "drizzle-orm";
import { requireSuperadmin } from "../../middleware/requireSuperadmin.ts";

const app = new Hono();

app.use("*", requireSuperadmin);

// POST / - Create batch
app.post("/", async (c) => {
  try {
    const body = await c.req.json();
    const { name, branch_id, description } = body;

    if (!name || !branch_id) {
      return c.json({ error: "name and branch_id are required" }, 400);
    }

    // Validate branch
    const branch = await db
      .select()
      .from(branches)
      .where(eq(branches.id, Number(branch_id)))
      .limit(1);

    if (branch.length === 0) {
      return c.json({ error: "Invalid branch_id" }, 400);
    }

    const [newBatch] = await db
      .insert(batches)
      .values({
        name,
        branchId: Number(branch_id),
        description: description ?? null,
      })
      .returning();

    return c.json(newBatch, 201);
  } catch (error: any) {
    console.error("Create batch error:", error);
    return c.json({ error: "Failed to create batch" }, 500);
  }
});

// GET / - List batches with student/teacher counts
app.get("/", async (c) => {
  try {
    const {
      branch_id,
      is_active,
      page = "1",
      limit = "20",
    } = c.req.query();

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.max(1, Math.min(100, Number(limit)));
    const offset = (pageNum - 1) * limitNum;

    const conditions: any[] = [];
    if (branch_id) conditions.push(eq(batches.branchId, Number(branch_id)));
    if (is_active !== undefined) conditions.push(eq(batches.isActive, is_active === "true"));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get total count
    const [{ count: total }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(batches)
      .where(whereClause);

    // Get batches with branch name using drizzle query
    const batchList = await db
      .select({
        id: batches.id,
        name: batches.name,
        branchId: batches.branchId,
        description: batches.description,
        isActive: batches.isActive,
        createdAt: batches.createdAt,
        updatedAt: batches.updatedAt,
        branchName: branches.name,
      })
      .from(batches)
      .leftJoin(branches, eq(batches.branchId, branches.id))
      .where(whereClause)
      .orderBy(sql`${batches.createdAt} DESC`)
      .limit(limitNum)
      .offset(offset);

    // Add student/teacher counts for each batch
    const data = await Promise.all(
      batchList.map(async (batch) => {
        const [studentCountResult] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(batchStudents)
          .where(eq(batchStudents.batchId, batch.id));
        const [teacherCountResult] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(batchTeachers)
          .where(eq(batchTeachers.batchId, batch.id));
        return {
          ...batch,
          studentCount: studentCountResult.count,
          teacherCount: teacherCountResult.count,
        };
      })
    );

    return c.json({ data, total, page: pageNum, limit: limitNum });
  } catch (error: any) {
    console.error("List batches error:", error);
    return c.json({ error: "Failed to list batches" }, 500);
  }
});

// GET /:id - Get batch details with assigned students and teachers
app.get("/:id", async (c) => {
  try {
    const { id } = c.req.param();

    const batchData = await db
      .select({
        id: batches.id,
        name: batches.name,
        branchId: batches.branchId,
        description: batches.description,
        isActive: batches.isActive,
        createdAt: batches.createdAt,
        updatedAt: batches.updatedAt,
        branchName: branches.name,
      })
      .from(batches)
      .leftJoin(branches, eq(batches.branchId, branches.id))
      .where(eq(batches.id, Number(id)))
      .limit(1);

    if (batchData.length === 0) {
      return c.json({ error: "Batch not found" }, 404);
    }

    // Get assigned students
    const studentList = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
      })
      .from(batchStudents)
      .innerJoin(users, eq(batchStudents.studentId, users.id))
      .where(eq(batchStudents.batchId, Number(id)));

    // Get assigned teachers
    const teacherList = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        subject: batchTeachers.subject,
      })
      .from(batchTeachers)
      .innerJoin(users, eq(batchTeachers.teacherId, users.id))
      .where(eq(batchTeachers.batchId, Number(id)));

    return c.json({
      ...batchData[0],
      students: studentList,
      teachers: teacherList,
    });
  } catch (error: any) {
    console.error("Get batch error:", error);
    return c.json({ error: "Failed to get batch" }, 500);
  }
});

// PUT /:id - Update batch
app.put("/:id", async (c) => {
  try {
    const { id } = c.req.param();
    const body = await c.req.json();
    const { name, description, is_active } = body;

    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (is_active !== undefined) updateData.isActive = is_active;
    updateData.updatedAt = new Date().toISOString();

    const [updated] = await db
      .update(batches)
      .set(updateData)
      .where(eq(batches.id, Number(id)))
      .returning();

    if (!updated) {
      return c.json({ error: "Batch not found" }, 404);
    }

    return c.json(updated);
  } catch (error: any) {
    console.error("Update batch error:", error);
    return c.json({ error: "Failed to update batch" }, 500);
  }
});

// POST /:id/students - Assign student to batch
app.post("/:id/students", async (c) => {
  try {
    const { id } = c.req.param();
    const body = await c.req.json();
    const { student_id } = body;

    if (!student_id) {
      return c.json({ error: "student_id is required" }, 400);
    }

    // Validate batch exists
    const batch = await db.select().from(batches).where(eq(batches.id, Number(id))).limit(1);
    if (batch.length === 0) {
      return c.json({ error: "Batch not found" }, 404);
    }

    // Validate student exists and has role='student'
    const student = await db
      .select()
      .from(users)
      .where(and(eq(users.id, Number(student_id)), eq(users.appRole, "student")))
      .limit(1);
    if (student.length === 0) {
      return c.json({ error: "Student not found or user is not a student" }, 400);
    }

    const [record] = await db
      .insert(batchStudents)
      .values({
        batchId: Number(id),
        studentId: Number(student_id),
      })
      .returning();

    return c.json(record, 201);
  } catch (error: any) {
    if (error.code === "23505") {
      return c.json({ error: "Student already assigned to this batch" }, 409);
    }
    console.error("Assign student error:", error);
    return c.json({ error: "Failed to assign student" }, 500);
  }
});

// DELETE /:id/students/:studentId - Remove student from batch
app.delete("/:id/students/:studentId", async (c) => {
  try {
    const { id, studentId } = c.req.param();

    const deleted = await db
      .delete(batchStudents)
      .where(
        and(
          eq(batchStudents.batchId, Number(id)),
          eq(batchStudents.studentId, Number(studentId))
        )
      )
      .returning();

    if (deleted.length === 0) {
      return c.json({ error: "Student not found in this batch" }, 404);
    }

    return c.json({ success: true });
  } catch (error: any) {
    console.error("Remove student error:", error);
    return c.json({ error: "Failed to remove student" }, 500);
  }
});

// POST /:id/teachers - Assign teacher to batch
app.post("/:id/teachers", async (c) => {
  try {
    const { id } = c.req.param();
    const body = await c.req.json();
    const { teacher_id, subject } = body;

    if (!teacher_id || !subject) {
      return c.json({ error: "teacher_id and subject are required" }, 400);
    }

    // Validate batch exists
    const batch = await db.select().from(batches).where(eq(batches.id, Number(id))).limit(1);
    if (batch.length === 0) {
      return c.json({ error: "Batch not found" }, 404);
    }

    // Validate teacher exists and has role='teacher'
    const teacher = await db
      .select()
      .from(users)
      .where(and(eq(users.id, Number(teacher_id)), eq(users.appRole, "teacher")))
      .limit(1);
    if (teacher.length === 0) {
      return c.json({ error: "Teacher not found or user is not a teacher" }, 400);
    }

    const [record] = await db
      .insert(batchTeachers)
      .values({
        batchId: Number(id),
        teacherId: Number(teacher_id),
        subject,
      })
      .returning();

    return c.json(record, 201);
  } catch (error: any) {
    if (error.code === "23505") {
      return c.json({ error: "Teacher already assigned to this batch with this subject" }, 409);
    }
    console.error("Assign teacher error:", error);
    return c.json({ error: "Failed to assign teacher" }, 500);
  }
});

// DELETE /:id/teachers/:teacherId - Remove teacher from batch
app.delete("/:id/teachers/:teacherId", async (c) => {
  try {
    const { id, teacherId } = c.req.param();

    const deleted = await db
      .delete(batchTeachers)
      .where(
        and(
          eq(batchTeachers.batchId, Number(id)),
          eq(batchTeachers.teacherId, Number(teacherId))
        )
      )
      .returning();

    if (deleted.length === 0) {
      return c.json({ error: "Teacher not found in this batch" }, 404);
    }

    return c.json({ success: true });
  } catch (error: any) {
    console.error("Remove teacher error:", error);
    return c.json({ error: "Failed to remove teacher" }, 500);
  }
});

// DELETE /:id - Soft delete batch
app.delete("/:id", async (c) => {
  try {
    const { id } = c.req.param();

    const [updated] = await db
      .update(batches)
      .set({ isActive: false, updatedAt: new Date().toISOString() })
      .where(eq(batches.id, Number(id)))
      .returning();

    if (!updated) {
      return c.json({ error: "Batch not found" }, 404);
    }

    return c.json({ success: true });
  } catch (error: any) {
    console.error("Delete batch error:", error);
    return c.json({ error: "Failed to delete batch" }, 500);
  }
});

export default app;