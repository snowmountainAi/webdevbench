import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  tests,
  testScores,
  batches,
  batchTeachers,
  batchStudents,
  users,
} from "../../db/schema.ts";
import { eq, and, sql, desc } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("teacher"));

// POST / — Create a test
app.post("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const body = await c.req.json();

    const { name, batch_id, subject, total_marks, test_date } = body;

    if (!name || !batch_id || !subject || total_marks === undefined || total_marks === null || !test_date) {
      return c.json({ error: "name, batch_id, subject, total_marks, and test_date are all required" }, 400);
    }

    // Validate teacher is assigned to batch+subject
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
      .insert(tests)
      .values({
        name,
        batchId: Number(batch_id),
        subject,
        teacherId,
        totalMarks: Number(total_marks),
        testDate: test_date,
      })
      .returning();

    return c.json(created, 201);
  } catch (err: any) {
    console.error("Error creating test:", err);
    return c.json({ error: "Failed to create test" }, 500);
  }
});

// GET / — List tests created by this teacher
app.get("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const batchIdParam = c.req.query("batch_id");
    const subjectParam = c.req.query("subject");

    const conditions = [eq(tests.teacherId, teacherId)];
    if (batchIdParam) {
      conditions.push(eq(tests.batchId, Number(batchIdParam)));
    }
    if (subjectParam) {
      conditions.push(eq(tests.subject, subjectParam));
    }

    const rows = await db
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
      .where(and(...conditions))
      .orderBy(desc(tests.testDate));

    return c.json(rows);
  } catch (err: any) {
    console.error("Error listing tests:", err);
    return c.json({ error: "Failed to list tests" }, 500);
  }
});

// GET /:id — Get single test detail with all scores
app.get("/:id", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const testId = Number(c.req.param("id"));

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
        updatedAt: tests.updatedAt,
        teacherId: tests.teacherId,
      })
      .from(tests)
      .innerJoin(batches, eq(tests.batchId, batches.id))
      .where(and(eq(tests.id, testId), eq(tests.teacherId, teacherId)));

    if (!test) {
      return c.json({ error: "Test not found" }, 404);
    }

    const scores = await db
      .select({
        studentId: testScores.studentId,
        studentName: users.name,
        score: testScores.score,
      })
      .from(testScores)
      .innerJoin(users, eq(testScores.studentId, users.id))
      .where(eq(testScores.testId, testId));

    const totalMarks = test.totalMarks;
    const { teacherId: _tid, ...testData } = test;

    return c.json({
      test: testData,
      scores: scores.map((s) => ({
        studentId: s.studentId,
        studentName: s.studentName,
        score: s.score,
        totalMarks,
        percentage: Math.round((s.score / totalMarks) * 1000) / 10,
      })),
    });
  } catch (err: any) {
    console.error("Error fetching test detail:", err);
    return c.json({ error: "Failed to fetch test" }, 500);
  }
});

// PUT /:id — Update test details
app.put("/:id", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const testId = Number(c.req.param("id"));
    const body = await c.req.json();

    const [existing] = await db
      .select({ id: tests.id })
      .from(tests)
      .where(and(eq(tests.id, testId), eq(tests.teacherId, teacherId)));

    if (!existing) {
      return c.json({ error: "Test not found" }, 404);
    }

    const updateObj: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };

    if (body.name !== undefined) updateObj.name = body.name;
    if (body.total_marks !== undefined) updateObj.totalMarks = Number(body.total_marks);
    if (body.test_date !== undefined) updateObj.testDate = body.test_date;

    const [updated] = await db
      .update(tests)
      .set(updateObj)
      .where(eq(tests.id, testId))
      .returning();

    return c.json(updated);
  } catch (err: any) {
    console.error("Error updating test:", err);
    return c.json({ error: "Failed to update test" }, 500);
  }
});

// DELETE /:id — Delete test (cascade deletes scores)
app.delete("/:id", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const testId = Number(c.req.param("id"));

    const [existing] = await db
      .select({ id: tests.id })
      .from(tests)
      .where(and(eq(tests.id, testId), eq(tests.teacherId, teacherId)));

    if (!existing) {
      return c.json({ error: "Test not found" }, 404);
    }

    await db.delete(tests).where(eq(tests.id, testId));

    return c.json({ success: true, message: "Test deleted" });
  } catch (err: any) {
    console.error("Error deleting test:", err);
    return c.json({ error: "Failed to delete test" }, 500);
  }
});

// POST /:id/scores — Bulk enter/update scores
app.post("/:id/scores", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const testId = Number(c.req.param("id"));
    const body = await c.req.json();

    if (!body.scores || !Array.isArray(body.scores) || body.scores.length === 0) {
      return c.json({ error: "scores array is required and must not be empty" }, 400);
    }

    // Validate test exists and belongs to teacher
    const [test] = await db
      .select({ id: tests.id, totalMarks: tests.totalMarks, batchId: tests.batchId })
      .from(tests)
      .where(and(eq(tests.id, testId), eq(tests.teacherId, teacherId)));

    if (!test) {
      return c.json({ error: "Test not found" }, 404);
    }

    // Validate each score value
    for (const entry of body.scores) {
      if (entry.score < 0 || entry.score > test.totalMarks) {
        return c.json(
          { error: `Score must be between 0 and ${test.totalMarks}. Invalid score: ${entry.score} for student ${entry.student_id}` },
          400
        );
      }
    }

    // Validate all students belong to the test's batch
    const studentIds = body.scores.map((s: any) => Number(s.student_id));
    const batchStudentRows = await db
      .select({ studentId: batchStudents.studentId })
      .from(batchStudents)
      .where(eq(batchStudents.batchId, test.batchId));

    const validStudentIds = new Set(batchStudentRows.map((r) => r.studentId));
    for (const sid of studentIds) {
      if (!validStudentIds.has(sid)) {
        return c.json({ error: `Student ${sid} is not enrolled in this batch` }, 400);
      }
    }

    // UPSERT each score
    const now = new Date().toISOString();
    for (const entry of body.scores) {
      await db
        .insert(testScores)
        .values({
          testId,
          studentId: Number(entry.student_id),
          score: Number(entry.score),
        })
        .onConflictDoUpdate({
          target: [testScores.testId, testScores.studentId],
          set: {
            score: Number(entry.score),
            updatedAt: now,
          },
        });
    }

    // Query back all scores for this test
    const savedScores = await db
      .select({
        studentId: testScores.studentId,
        studentName: users.name,
        score: testScores.score,
      })
      .from(testScores)
      .innerJoin(users, eq(testScores.studentId, users.id))
      .where(eq(testScores.testId, testId));

    return c.json(
      savedScores.map((s) => ({
        studentId: s.studentId,
        studentName: s.studentName,
        score: s.score,
        totalMarks: test.totalMarks,
        percentage: Math.round((s.score / test.totalMarks) * 1000) / 10,
      }))
    );
  } catch (err: any) {
    console.error("Error saving scores:", err);
    return c.json({ error: "Failed to save scores" }, 500);
  }
});

// GET /:id/scores — Get all scores for a test
app.get("/:id/scores", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const testId = Number(c.req.param("id"));

    const [test] = await db
      .select({ id: tests.id, totalMarks: tests.totalMarks })
      .from(tests)
      .where(and(eq(tests.id, testId), eq(tests.teacherId, teacherId)));

    if (!test) {
      return c.json({ error: "Test not found" }, 404);
    }

    const scores = await db
      .select({
        studentId: testScores.studentId,
        studentName: users.name,
        score: testScores.score,
      })
      .from(testScores)
      .innerJoin(users, eq(testScores.studentId, users.id))
      .where(eq(testScores.testId, testId));

    return c.json(
      scores.map((s) => ({
        studentId: s.studentId,
        studentName: s.studentName,
        score: s.score,
        totalMarks: test.totalMarks,
        percentage: Math.round((s.score / test.totalMarks) * 1000) / 10,
      }))
    );
  } catch (err: any) {
    console.error("Error fetching scores:", err);
    return c.json({ error: "Failed to fetch scores" }, 500);
  }
});

export default app;
