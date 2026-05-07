import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  tests,
  testScores,
  batches,
  branches,
  batchStudents,
  users,
} from "../../db/schema.ts";
import { eq, and, sql, desc, asc, gte, lte, count } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("superadmin"));

// GET /schedule — Upcoming tests (MUST be before /:id to avoid path conflicts)
app.get("/schedule", async (c) => {
  try {
    const rows = await db
      .select({
        id: tests.id,
        name: tests.name,
        subject: tests.subject,
        testDate: tests.testDate,
        batchName: batches.name,
        branchName: branches.name,
        teacherName: users.name,
        totalMarks: tests.totalMarks,
      })
      .from(tests)
      .innerJoin(batches, eq(tests.batchId, batches.id))
      .innerJoin(branches, eq(batches.branchId, branches.id))
      .innerJoin(users, eq(tests.teacherId, users.id))
      .where(gte(tests.testDate, sql`CURRENT_DATE`))
      .orderBy(asc(tests.testDate))
      .limit(20);

    return c.json(rows);
  } catch (err: any) {
    console.error("Error fetching test schedule:", err);
    return c.json({ error: "Failed to fetch test schedule" }, 500);
  }
});

// GET / — List all tests across all branches
app.get("/", async (c) => {
  try {
    const branchIdParam = c.req.query("branch_id");
    const batchIdParam = c.req.query("batch_id");
    const subjectParam = c.req.query("subject");
    const dateFrom = c.req.query("date_from");
    const dateTo = c.req.query("date_to");
    const page = Number(c.req.query("page") || "1");
    const limit = Number(c.req.query("limit") || "20");
    const offset = (page - 1) * limit;

    // Build conditions
    const conditions: any[] = [];
    if (branchIdParam) {
      conditions.push(eq(batches.branchId, Number(branchIdParam)));
    }
    if (batchIdParam) {
      conditions.push(eq(tests.batchId, Number(batchIdParam)));
    }
    if (subjectParam) {
      conditions.push(eq(tests.subject, subjectParam));
    }
    if (dateFrom) {
      conditions.push(gte(tests.testDate, dateFrom));
    }
    if (dateTo) {
      conditions.push(lte(tests.testDate, dateTo));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get tests with joins
    const rows = await db
      .select({
        id: tests.id,
        name: tests.name,
        subject: tests.subject,
        testDate: tests.testDate,
        batchId: tests.batchId,
        batchName: batches.name,
        branchName: branches.name,
        teacherName: users.name,
        totalMarks: tests.totalMarks,
        isActive: tests.isActive,
        createdAt: tests.createdAt,
      })
      .from(tests)
      .innerJoin(batches, eq(tests.batchId, batches.id))
      .innerJoin(branches, eq(batches.branchId, branches.id))
      .innerJoin(users, eq(tests.teacherId, users.id))
      .where(whereClause)
      .orderBy(desc(tests.testDate))
      .limit(limit)
      .offset(offset);

    // Get total count
    const [totalResult] = await db
      .select({ value: count() })
      .from(tests)
      .innerJoin(batches, eq(tests.batchId, batches.id))
      .innerJoin(branches, eq(batches.branchId, branches.id))
      .where(whereClause);

    // For each test, get scoresEntered and totalStudents
    const data = await Promise.all(
      rows.map(async (row) => {
        const [scoresCount] = await db
          .select({ value: count() })
          .from(testScores)
          .where(eq(testScores.testId, row.id));

        const [studentsCount] = await db
          .select({ value: count() })
          .from(batchStudents)
          .where(eq(batchStudents.batchId, row.batchId));

        return {
          id: row.id,
          name: row.name,
          subject: row.subject,
          testDate: row.testDate,
          batchName: row.batchName,
          branchName: row.branchName,
          teacherName: row.teacherName,
          totalMarks: row.totalMarks,
          scoresEntered: Number(scoresCount?.value ?? 0),
          totalStudents: Number(studentsCount?.value ?? 0),
          isActive: row.isActive,
          createdAt: row.createdAt,
        };
      })
    );

    return c.json({
      data,
      total: Number(totalResult?.value ?? 0),
      page,
      limit,
    });
  } catch (err: any) {
    console.error("Error listing admin tests:", err);
    return c.json({ error: "Failed to list tests" }, 500);
  }
});

// GET /:id — Get single test detail (admin view)
app.get("/:id", async (c) => {
  try {
    const testId = Number(c.req.param("id"));

    const [test] = await db
      .select({
        id: tests.id,
        name: tests.name,
        subject: tests.subject,
        batchId: tests.batchId,
        batchName: batches.name,
        branchName: branches.name,
        teacherName: users.name,
        totalMarks: tests.totalMarks,
        testDate: tests.testDate,
        isActive: tests.isActive,
        createdAt: tests.createdAt,
        updatedAt: tests.updatedAt,
      })
      .from(tests)
      .innerJoin(batches, eq(tests.batchId, batches.id))
      .innerJoin(branches, eq(batches.branchId, branches.id))
      .innerJoin(users, eq(tests.teacherId, users.id))
      .where(eq(tests.id, testId));

    if (!test) {
      return c.json({ error: "Test not found" }, 404);
    }

    // Get scores
    const scores = await db
      .select({
        studentId: testScores.studentId,
        studentName: users.name,
        score: testScores.score,
      })
      .from(testScores)
      .innerJoin(users, eq(testScores.studentId, users.id))
      .where(eq(testScores.testId, testId));

    return c.json({
      test,
      scores: scores.map((s) => ({
        studentId: s.studentId,
        studentName: s.studentName,
        score: s.score,
        totalMarks: test.totalMarks,
        percentage: Math.round((s.score / test.totalMarks) * 1000) / 10,
      })),
    });
  } catch (err: any) {
    console.error("Error fetching admin test detail:", err);
    return c.json({ error: "Failed to fetch test" }, 500);
  }
});

export default app;
