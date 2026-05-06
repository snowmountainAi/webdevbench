import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  assignments,
  assignmentSubmissions,
  batches,
  batchStudents,
  users,
} from "../../db/schema.ts";
import { eq, and, inArray } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("student"));

// GET / — List assignments for student's batches
app.get("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const studentId = Number(jwt.app_userId);
    const subjectParam = c.req.query("subject");
    const statusParam = c.req.query("status"); // "pending", "submitted", "overdue"

    // Find all batches the student is in
    const studentBatches = await db
      .select({ batchId: batchStudents.batchId })
      .from(batchStudents)
      .where(eq(batchStudents.studentId, studentId));

    if (studentBatches.length === 0) {
      return c.json([]);
    }

    const batchIds = studentBatches.map((b) => b.batchId);

    // Build conditions for assignments
    const conditions: any[] = [
      inArray(assignments.batchId, batchIds),
      eq(assignments.isActive, true),
    ];

    if (subjectParam) {
      conditions.push(eq(assignments.subject, subjectParam));
    }

    // Get all active assignments for student's batches with teacher and batch info
    const rows = await db
      .select({
        id: assignments.id,
        title: assignments.title,
        description: assignments.description,
        subject: assignments.subject,
        teacherName: users.name,
        batchName: batches.name,
        deadline: assignments.deadline,
        fileName: assignments.fileName,
        fileKey: assignments.fileKey,
        submissionId: assignmentSubmissions.id,
        submittedAt: assignmentSubmissions.submittedAt,
      })
      .from(assignments)
      .innerJoin(users, eq(assignments.teacherId, users.id))
      .innerJoin(batches, eq(assignments.batchId, batches.id))
      .leftJoin(
        assignmentSubmissions,
        and(
          eq(assignmentSubmissions.assignmentId, assignments.id),
          eq(assignmentSubmissions.studentId, studentId)
        )
      )
      .where(and(...conditions))
      .orderBy(assignments.deadline);

    const now = new Date();

    // Compute submission status for each assignment
    const result = rows
      .map((row) => {
        let submissionStatus: string;
        if (row.submissionId !== null) {
          submissionStatus = "submitted";
        } else if (row.deadline && new Date(row.deadline) < now) {
          submissionStatus = "overdue";
        } else {
          submissionStatus = "pending";
        }

        return {
          id: row.id,
          title: row.title,
          description: row.description,
          subject: row.subject,
          teacherName: row.teacherName,
          batchName: row.batchName,
          deadline: row.deadline,
          fileName: row.fileName,
          fileKey: row.fileKey,
          submissionStatus,
          submittedAt: row.submittedAt ?? null,
        };
      })
      .filter((item) => {
        if (statusParam) {
          return item.submissionStatus === statusParam;
        }
        return true;
      });

    return c.json(result);
  } catch (err: any) {
    console.error("Error listing student assignments:", err);
    return c.json({ error: "Failed to list assignments" }, 500);
  }
});

// GET /:id — Get single assignment detail
app.get("/:id", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const studentId = Number(jwt.app_userId);
    const assignmentId = Number(c.req.param("id"));

    // Get assignment
    const [assignment] = await db
      .select({
        id: assignments.id,
        title: assignments.title,
        description: assignments.description,
        subject: assignments.subject,
        batchId: assignments.batchId,
        batchName: batches.name,
        teacherName: users.name,
        deadline: assignments.deadline,
        fileKey: assignments.fileKey,
        fileName: assignments.fileName,
        isActive: assignments.isActive,
        createdAt: assignments.createdAt,
      })
      .from(assignments)
      .innerJoin(users, eq(assignments.teacherId, users.id))
      .innerJoin(batches, eq(assignments.batchId, batches.id))
      .where(eq(assignments.id, assignmentId));

    if (!assignment) {
      return c.json({ error: "Assignment not found" }, 404);
    }

    // Validate student is in the assignment's batch
    const [enrolled] = await db
      .select({ id: batchStudents.id })
      .from(batchStudents)
      .where(
        and(
          eq(batchStudents.batchId, assignment.batchId),
          eq(batchStudents.studentId, studentId)
        )
      );

    if (!enrolled) {
      return c.json({ error: "You don't have access to this assignment" }, 403);
    }

    // Check if student has a submission
    const [submission] = await db
      .select({
        submissionId: assignmentSubmissions.id,
        fileKey: assignmentSubmissions.fileKey,
        fileName: assignmentSubmissions.fileName,
        submittedAt: assignmentSubmissions.submittedAt,
      })
      .from(assignmentSubmissions)
      .where(
        and(
          eq(assignmentSubmissions.assignmentId, assignmentId),
          eq(assignmentSubmissions.studentId, studentId)
        )
      );

    return c.json({
      ...assignment,
      submission: submission
        ? {
            submissionId: submission.submissionId,
            fileKey: submission.fileKey,
            fileName: submission.fileName,
            submittedAt: submission.submittedAt,
          }
        : null,
    });
  } catch (err: any) {
    console.error("Error fetching assignment detail:", err);
    return c.json({ error: "Failed to fetch assignment" }, 500);
  }
});

// POST /:id/submit — Submit answer to assignment
app.post("/:id/submit", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const studentId = Number(jwt.app_userId);
    const assignmentId = Number(c.req.param("id"));
    const body = await c.req.json();

    const { file_key, file_name } = body;

    if (!file_key || !file_name) {
      return c.json({ error: "file_key and file_name are required" }, 400);
    }

    // Get assignment
    const [assignment] = await db
      .select({
        id: assignments.id,
        batchId: assignments.batchId,
        deadline: assignments.deadline,
      })
      .from(assignments)
      .where(eq(assignments.id, assignmentId));

    if (!assignment) {
      return c.json({ error: "Assignment not found" }, 404);
    }

    // Validate student is in the assignment's batch
    const [enrolled] = await db
      .select({ id: batchStudents.id })
      .from(batchStudents)
      .where(
        and(
          eq(batchStudents.batchId, assignment.batchId),
          eq(batchStudents.studentId, studentId)
        )
      );

    if (!enrolled) {
      return c.json({ error: "You don't have access to this assignment" }, 403);
    }

    // Validate deadline has not passed
    if (assignment.deadline && new Date() > new Date(assignment.deadline)) {
      return c.json({ error: "Submission deadline has passed" }, 400);
    }

    // Check for existing submission
    const [existingSubmission] = await db
      .select({ id: assignmentSubmissions.id })
      .from(assignmentSubmissions)
      .where(
        and(
          eq(assignmentSubmissions.assignmentId, assignmentId),
          eq(assignmentSubmissions.studentId, studentId)
        )
      );

    if (existingSubmission) {
      return c.json({ error: "You have already submitted this assignment" }, 409);
    }

    const [submission] = await db
      .insert(assignmentSubmissions)
      .values({
        assignmentId,
        studentId,
        fileKey: file_key,
        fileName: file_name,
      })
      .returning();

    return c.json(submission, 201);
  } catch (err: any) {
    console.error("Error submitting assignment:", err);
    if (err.code === "23503" || err.message?.includes("foreign key")) {
      return c.json({ error: "Invalid reference. Please try again." }, 400);
    }
    return c.json({ error: "Failed to submit assignment" }, 500);
  }
});

export default app;
