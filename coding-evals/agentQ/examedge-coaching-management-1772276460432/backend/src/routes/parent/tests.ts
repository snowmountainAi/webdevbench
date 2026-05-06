import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  tests,
  testScores,
  batches,
  batchStudents,
  parentStudents,
  users,
} from "../../db/schema.ts";
import { eq, and, inArray, desc } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("parent"));

// GET / — Get test scores for linked children
app.get("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const parentId = Number(jwt.app_userId);
    const studentIdParam = c.req.query("student_id");

    // Find linked students
    const linkedStudents = await db
      .select({
        studentId: parentStudents.studentId,
        studentName: users.name,
      })
      .from(parentStudents)
      .innerJoin(users, eq(parentStudents.studentId, users.id))
      .where(eq(parentStudents.parentId, parentId));

    if (linkedStudents.length === 0) {
      return c.json([]);
    }

    // If student_id filter provided, validate the link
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

    // Build student map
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

    const batchIds = [...new Set(studentBatchRows.map((r) => r.batchId))];

    // Build student-to-batches map
    const studentBatchMap = new Map<number, number[]>();
    for (const row of studentBatchRows) {
      const existing = studentBatchMap.get(row.studentId) || [];
      existing.push(row.batchId);
      studentBatchMap.set(row.studentId, existing);
    }

    // Get all tests for those batches
    const allTests = await db
      .select({
        id: tests.id,
        name: tests.name,
        subject: tests.subject,
        testDate: tests.testDate,
        batchId: tests.batchId,
        batchName: batches.name,
        totalMarks: tests.totalMarks,
      })
      .from(tests)
      .innerJoin(batches, eq(tests.batchId, batches.id))
      .where(inArray(tests.batchId, batchIds))
      .orderBy(desc(tests.testDate));

    if (allTests.length === 0) {
      return c.json([]);
    }

    const testIds = allTests.map((t) => t.id);

    // Get all scores for these students and tests
    const allScores = await db
      .select({
        testId: testScores.testId,
        studentId: testScores.studentId,
        score: testScores.score,
      })
      .from(testScores)
      .where(
        and(
          inArray(testScores.testId, testIds),
          inArray(testScores.studentId, studentIds)
        )
      );

    // Build score lookup: "testId-studentId" -> score
    const scoreLookup = new Map<string, number>();
    for (const s of allScores) {
      scoreLookup.set(`${s.testId}-${s.studentId}`, s.score);
    }

    const result: any[] = [];

    for (const [sId, sBatches] of studentBatchMap) {
      const sName = studentMap.get(sId) ?? "Unknown";

      for (const test of allTests) {
        if (!sBatches.includes(test.batchId)) continue;

        const key = `${test.id}-${sId}`;
        const score = scoreLookup.has(key) ? scoreLookup.get(key)! : null;
        const percentage =
          score !== null
            ? Math.round((score / test.totalMarks) * 1000) / 10
            : null;

        result.push({
          testId: test.id,
          testName: test.name,
          subject: test.subject,
          testDate: test.testDate,
          batchName: test.batchName,
          studentId: sId,
          studentName: sName,
          score,
          totalMarks: test.totalMarks,
          percentage,
          isBelow40: percentage !== null && percentage < 40,
        });
      }
    }

    // Sort by testDate descending
    result.sort((a, b) => {
      const da = a.testDate ? new Date(a.testDate).getTime() : 0;
      const db_ = b.testDate ? new Date(b.testDate).getTime() : 0;
      return db_ - da;
    });

    return c.json(result);
  } catch (err: any) {
    console.error("Error listing parent test scores:", err);
    return c.json({ error: "Failed to list test scores" }, 500);
  }
});

export default app;
