import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  assignments,
  assignmentSubmissions,
  batches,
  batchTeachers,
  batchStudents,
  users,
} from "../../db/schema.ts";
import { eq, and, sql, count } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("teacher"));

// POST / — Create assignment
app.post("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const body = await c.req.json();

    const { title, description, batch_id, subject, file_key, file_name, deadline } = body;

    if (!title || !deadline) {
      return c.json({ error: "title and deadline are required" }, 400);
    }

    if (!batch_id || !subject) {
      return c.json({ error: "batch_id and subject are required" }, 400);
    }

    // Validate teacher is assigned to this batch+subject
    const [teacherAssignment] = await db
      .select({ id: batchTeachers.id })
      .from(batchTeachers)
      .where(
        and(
          eq(batchTeachers.batchId, Number(batch_id)),
          eq(batchTeachers.teacherId, teacherId),
          eq(batchTeachers.subject, subject)
        )
      );

    if (!teacherAssignment) {
      return c.json({ error: "You are not assigned to this batch/subject" }, 403);
    }

    const [created] = await db
      .insert(assignments)
      .values({
        title,
        description: description ?? null,
        batchId: Number(batch_id),
        subject,
        teacherId,
        fileKey: file_key ?? null,
        fileName: file_name ?? null,
        deadline: new Date(deadline).toISOString(),
      })
      .returning();

    return c.json(created, 201);
  } catch (err: any) {
    console.error("Error creating assignment:", err);
    return c.json({ error: "Failed to create assignment" }, 500);
  }
});

// GET / — List teacher's assignments
app.get("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const batchIdParam = c.req.query("batch_id");
    const subjectParam = c.req.query("subject");

    // Build conditions
    const conditions = [eq(assignments.teacherId, teacherId)];
    if (batchIdParam) {
      conditions.push(eq(assignments.batchId, Number(batchIdParam)));
    }
    if (subjectParam) {
      conditions.push(eq(assignments.subject, subjectParam));
    }

    // Get assignments with batch name
    const rows = await db
      .select({
        id: assignments.id,
        title: assignments.title,
        subject: assignments.subject,
        batchId: assignments.batchId,
        batchName: batches.name,
        deadline: assignments.deadline,
        fileName: assignments.fileName,
        isActive: assignments.isActive,
        createdAt: assignments.createdAt,
      })
      .from(assignments)
      .innerJoin(batches, eq(assignments.batchId, batches.id))
      .where(and(...conditions))
      .orderBy(sql`${assignments.deadline} DESC`);

    // For each assignment, get submission count and total students
    const result = await Promise.all(
      rows.map(async (row) => {
        const [subCount] = await db
          .select({ value: count() })
          .from(assignmentSubmissions)
          .where(eq(assignmentSubmissions.assignmentId, row.id));

        const [studentCount] = await db
          .select({ value: count() })
          .from(batchStudents)
          .where(eq(batchStudents.batchId, row.batchId));

        return {
          ...row,
          submissionCount: Number(subCount?.value ?? 0),
          totalStudents: Number(studentCount?.value ?? 0),
        };
      })
    );

    return c.json(result);
  } catch (err: any) {
    console.error("Error listing assignments:", err);
    return c.json({ error: "Failed to list assignments" }, 500);
  }
});

// GET /:id — Get assignment detail with submission tracker
app.get("/:id", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const assignmentId = Number(c.req.param("id"));

    // Get assignment with batch name
    const [assignment] = await db
      .select({
        id: assignments.id,
        title: assignments.title,
        description: assignments.description,
        subject: assignments.subject,
        batchId: assignments.batchId,
        batchName: batches.name,
        deadline: assignments.deadline,
        fileKey: assignments.fileKey,
        fileName: assignments.fileName,
        isActive: assignments.isActive,
        createdAt: assignments.createdAt,
        updatedAt: assignments.updatedAt,
        teacherId: assignments.teacherId,
      })
      .from(assignments)
      .innerJoin(batches, eq(assignments.batchId, batches.id))
      .where(
        and(
          eq(assignments.id, assignmentId),
          eq(assignments.teacherId, teacherId)
        )
      );

    if (!assignment) {
      return c.json({ error: "Assignment not found" }, 404);
    }

    // Get all students in the batch with submission status
    const students = await db
      .select({
        studentId: batchStudents.studentId,
        studentName: users.name,
        studentEmail: users.email,
        submissionId: assignmentSubmissions.id,
        submittedAt: assignmentSubmissions.submittedAt,
        submissionFileKey: assignmentSubmissions.fileKey,
        submissionFileName: assignmentSubmissions.fileName,
      })
      .from(batchStudents)
      .innerJoin(users, eq(batchStudents.studentId, users.id))
      .leftJoin(
        assignmentSubmissions,
        and(
          eq(assignmentSubmissions.assignmentId, assignmentId),
          eq(assignmentSubmissions.studentId, batchStudents.studentId)
        )
      )
      .where(eq(batchStudents.batchId, assignment.batchId));

    const { teacherId: _tid, ...assignmentData } = assignment;

    return c.json({
      assignment: assignmentData,
      students: students.map((s) => ({
        studentId: s.studentId,
        studentName: s.studentName,
        studentEmail: s.studentEmail,
        submitted: s.submissionId !== null,
        submittedAt: s.submittedAt ?? null,
        submissionFileKey: s.submissionFileKey ?? null,
        submissionFileName: s.submissionFileName ?? null,
      })),
    });
  } catch (err: any) {
    console.error("Error fetching assignment detail:", err);
    return c.json({ error: "Failed to fetch assignment" }, 500);
  }
});

// PUT /:id — Update assignment
app.put("/:id", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const assignmentId = Number(c.req.param("id"));
    const body = await c.req.json();

    // Validate assignment exists and belongs to this teacher
    const [existing] = await db
      .select({ id: assignments.id })
      .from(assignments)
      .where(
        and(
          eq(assignments.id, assignmentId),
          eq(assignments.teacherId, teacherId)
        )
      );

    if (!existing) {
      return c.json({ error: "Assignment not found" }, 404);
    }

    // Build update object with only provided fields
    const updateObj: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };

    if (body.title !== undefined) updateObj.title = body.title;
    if (body.description !== undefined) updateObj.description = body.description;
    if (body.deadline !== undefined) updateObj.deadline = new Date(body.deadline).toISOString();
    if (body.file_key !== undefined) updateObj.fileKey = body.file_key;
    if (body.file_name !== undefined) updateObj.fileName = body.file_name;

    const [updated] = await db
      .update(assignments)
      .set(updateObj)
      .where(eq(assignments.id, assignmentId))
      .returning();

    return c.json(updated);
  } catch (err: any) {
    console.error("Error updating assignment:", err);
    return c.json({ error: "Failed to update assignment" }, 500);
  }
});

// DELETE /:id — Delete assignment
app.delete("/:id", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const assignmentId = Number(c.req.param("id"));

    // Validate assignment exists and belongs to this teacher
    const [existing] = await db
      .select({ id: assignments.id })
      .from(assignments)
      .where(
        and(
          eq(assignments.id, assignmentId),
          eq(assignments.teacherId, teacherId)
        )
      );

    if (!existing) {
      return c.json({ error: "Assignment not found" }, 404);
    }

    await db.delete(assignments).where(eq(assignments.id, assignmentId));

    return c.json({ success: true, message: "Assignment deleted" });
  } catch (err: any) {
    console.error("Error deleting assignment:", err);
    return c.json({ error: "Failed to delete assignment" }, 500);
  }
});

export default app;
