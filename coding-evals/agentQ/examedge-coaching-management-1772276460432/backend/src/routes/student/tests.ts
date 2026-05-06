import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  tests,
  testScores,
  batches,
  batchStudents,
  users,
} from "../../db/schema.ts";
import { eq, and, inArray, desc, sql } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("student"));

// GET / — List all tests for student's enrolled batches with their scores
app.get("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const studentId = Number(jwt.app_userId);

    // Find all batches the student is enrolled in
    const studentBatches = await db
      .select({ batchId: batchStudents.batchId })
      .from(batchStudents)
      .where(eq(batchStudents.studentId, studentId));

    if (studentBatches.length === 0) {
      return c.json([]);
    }

    const batchIds = studentBatches.map((b) => b.batchId);

    // Get all tests for those batches, left join with scores for this student
    const rows = await db
      .select({
        id: tests.id,
        name: tests.name,
        subject: tests.subject,
        testDate: tests.testDate,
        batchName: batches.name,
        totalMarks: tests.totalMarks,
        score: testScores.score,
      })
      .from(tests)
      .innerJoin(batches, eq(tests.batchId, batches.id))
      .leftJoin(
        testScores,
        and(
          eq(testScores.testId, tests.id),
          eq(testScores.studentId, studentId)
        )
      )
      .where(inArray(tests.batchId, batchIds))
      .orderBy(desc(tests.testDate));

    return c.json(
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        subject: r.subject,
        testDate: r.testDate,
        batchName: r.batchName,
        score: r.score ?? null,
        totalMarks: r.totalMarks,
        percentage:
          r.score !== null
            ? Math.round((r.score / r.totalMarks) * 1000) / 10
            : null,
      }))
    );
  } catch (err: any) {
    console.error("Error listing student tests:", err);
    return c.json({ error: "Failed to list tests" }, 500);
  }
});

// GET /:id — Single test detail with student's own score
app.get("/:id", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const studentId = Number(jwt.app_userId);
    const testId = Number(c.req.param("id"));

    // Get the test
    const [test] = await db
      .select({
        id: tests.id,
        name: tests.name,
        subject: tests.subject,
        batchId: tests.batchId,
        batchName: batches.name,
        totalMarks: tests.totalMarks,
        testDate: tests.testDate,
        isActive: tests.isActive,
        createdAt: tests.createdAt,
      })
      .from(tests)
      .innerJoin(batches, eq(tests.batchId, batches.id))
      .where(eq(tests.id, testId));

    if (!test) {
      return c.json({ error: "Test not found" }, 404);
    }

    // Validate student is in the test's batch
    const [enrollment] = await db
      .select({ id: batchStudents.id })
      .from(batchStudents)
      .where(
        and(
          eq(batchStudents.batchId, test.batchId),
          eq(batchStudents.studentId, studentId)
        )
      );

    if (!enrollment) {
      return c.json({ error: "You are not enrolled in this batch" }, 403);
    }

    // Get student's score
    const [scoreRow] = await db
      .select({ score: testScores.score })
      .from(testScores)
      .where(
        and(
          eq(testScores.testId, testId),
          eq(testScores.studentId, studentId)
        )
      );

    const score = scoreRow?.score ?? null;

    return c.json({
      ...test,
      score,
      percentage:
        score !== null
          ? Math.round((score / test.totalMarks) * 1000) / 10
          : null,
    });
  } catch (err: any) {
    console.error("Error fetching student test detail:", err);
    return c.json({ error: "Failed to fetch test" }, 500);
  }
});

export default app;
