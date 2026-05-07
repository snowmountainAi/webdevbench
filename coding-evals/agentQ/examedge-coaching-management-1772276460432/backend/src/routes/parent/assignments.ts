import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  assignments,
  assignmentSubmissions,
  batches,
  batchStudents,
  parentStudents,
  users,
} from "../../db/schema.ts";
import { eq, and, inArray } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("parent"));

// GET / — List assignments for parent's linked children
app.get("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const parentId = Number(jwt.app_userId);
    const studentIdParam = c.req.query("student_id");

    // Find linked students
    let linkedStudentsQuery = db
      .select({
        studentId: parentStudents.studentId,
        studentName: users.name,
      })
      .from(parentStudents)
      .innerJoin(users, eq(parentStudents.studentId, users.id))
      .where(eq(parentStudents.parentId, parentId));

    const linkedStudents = await linkedStudentsQuery;

    if (linkedStudents.length === 0) {
      return c.json([]);
    }

    // If student_id filter is provided, validate the link
    let targetStudents = linkedStudents;
    if (studentIdParam) {
      const filteredStudent = linkedStudents.find(
        (s) => s.studentId === Number(studentIdParam)
      );
      if (!filteredStudent) {
        return c.json({ error: "You are not linked to this student" }, 403);
      }
      targetStudents = [filteredStudent];
    }

    // Build a map of studentId -> studentName
    const studentMap = new Map<number, string>();
    for (const s of targetStudents) {
      studentMap.set(s.studentId, s.studentName);
    }

    const studentIds = targetStudents.map((s) => s.studentId);

    // Get all batches for these students
    const studentBatchRows = await db
      .select({
        studentId: batchStudents.studentId,
        batchId: batchStudents.batchId,
      })
      .from(batchStudents)
      .where(inArray(batchStudents.studentId, studentIds));

    if (studentBatchRows.length === 0) {
      return c.json([]);
    }

    // Unique batch IDs
    const batchIds = [...new Set(studentBatchRows.map((r) => r.batchId))];

    // Build student-to-batches map
    const studentBatchMap = new Map<number, number[]>();
    for (const row of studentBatchRows) {
      const existing = studentBatchMap.get(row.studentId) || [];
      existing.push(row.batchId);
      studentBatchMap.set(row.studentId, existing);
    }

    // Get all active assignments for those batches
    const allAssignments = await db
      .select({
        id: assignments.id,
        title: assignments.title,
        subject: assignments.subject,
        batchId: assignments.batchId,
        batchName: batches.name,
        deadline: assignments.deadline,
      })
      .from(assignments)
      .innerJoin(batches, eq(assignments.batchId, batches.id))
      .where(
        and(
          inArray(assignments.batchId, batchIds),
          eq(assignments.isActive, true)
        )
      )
      .orderBy(assignments.deadline);

    if (allAssignments.length === 0) {
      return c.json([]);
    }

    const assignmentIds = allAssignments.map((a) => a.id);

    // Get all submissions for these students and assignments
    const allSubmissions = await db
      .select({
        assignmentId: assignmentSubmissions.assignmentId,
        studentId: assignmentSubmissions.studentId,
        submittedAt: assignmentSubmissions.submittedAt,
      })
      .from(assignmentSubmissions)
      .where(
        and(
          inArray(assignmentSubmissions.assignmentId, assignmentIds),
          inArray(assignmentSubmissions.studentId, studentIds)
        )
      );

    // Build submission lookup: "assignmentId-studentId" -> submittedAt
    const submissionLookup = new Map<string, string | null>();
    for (const sub of allSubmissions) {
      submissionLookup.set(
        `${sub.assignmentId}-${sub.studentId}`,
        sub.submittedAt ?? null
      );
    }

    const now = new Date();
    const result: any[] = [];

    // For each student, check each assignment
    for (const [sId, sBatches] of studentBatchMap) {
      const sName = studentMap.get(sId) ?? "Unknown";

      for (const assignment of allAssignments) {
        // Only include if the student is in the assignment's batch
        if (!sBatches.includes(assignment.batchId)) continue;

        const key = `${assignment.id}-${sId}`;
        const submittedAt = submissionLookup.get(key);
        const hasSubmission = submissionLookup.has(key);

        let submissionStatus: string;
        if (hasSubmission) {
          submissionStatus = "submitted";
        } else if (assignment.deadline && new Date(assignment.deadline) < now) {
          submissionStatus = "overdue";
        } else {
          submissionStatus = "pending";
        }

        result.push({
          assignmentId: assignment.id,
          title: assignment.title,
          subject: assignment.subject,
          batchName: assignment.batchName,
          deadline: assignment.deadline,
          studentId: sId,
          studentName: sName,
          submissionStatus,
          submittedAt: submittedAt ?? null,
        });
      }
    }

    // Sort by deadline ascending
    result.sort((a, b) => {
      const da = a.deadline ? new Date(a.deadline).getTime() : Infinity;
      const db_ = b.deadline ? new Date(b.deadline).getTime() : Infinity;
      return da - db_;
    });

    return c.json(result);
  } catch (err: any) {
    console.error("Error listing parent assignments:", err);
    return c.json({ error: "Failed to list assignments" }, 500);
  }
});

export default app;
