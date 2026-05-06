import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import {
  tests,
  testScores,
  batches,
  batchStudents,
  subjects,
  users,
  parentStudent,
  notifications,
} from "../db/schema.ts";
import { eq, and, sql, inArray, desc, gte, lte, asc, count } from "drizzle-orm";
import { requireRole, getAuthUser } from "../middleware/auth.ts";

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════
//  GET /recent-scores — Recent test scores for current user
//  (Defined FIRST to avoid /:id param matching conflicts)
// ═══════════════════════════════════════════════════════════════════
app.get("/recent-scores", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);

    // Base query: testScores joined with tests, subjects, users
    // We'll build different queries per role
    let results: any[] = [];

    if (role === "student") {
      results = await db
        .select({
          testId: tests.id,
          testName: tests.name,
          subjectName: subjects.name,
          testDate: tests.testDate,
          studentId: testScores.studentId,
          studentName: users.fullName,
          marksObtained: testScores.marksObtained,
          maxMarks: tests.maxMarks,
        })
        .from(testScores)
        .innerJoin(tests, eq(testScores.testId, tests.id))
        .innerJoin(subjects, eq(tests.subjectId, subjects.id))
        .innerJoin(users, eq(testScores.studentId, users.id))
        .where(
          and(
            eq(testScores.studentId, userId),
            eq(tests.status, "finalized")
          )
        )
        .orderBy(desc(tests.testDate))
        .limit(10);
    } else if (role === "parent") {
      const children = await db
        .select({ studentId: parentStudent.studentId })
        .from(parentStudent)
        .where(eq(parentStudent.parentId, userId));
      const childIds = children.map((ch) => ch.studentId);
      if (childIds.length > 0) {
        results = await db
          .select({
            testId: tests.id,
            testName: tests.name,
            subjectName: subjects.name,
            testDate: tests.testDate,
            studentId: testScores.studentId,
            studentName: users.fullName,
            marksObtained: testScores.marksObtained,
            maxMarks: tests.maxMarks,
          })
          .from(testScores)
          .innerJoin(tests, eq(testScores.testId, tests.id))
          .innerJoin(subjects, eq(tests.subjectId, subjects.id))
          .innerJoin(users, eq(testScores.studentId, users.id))
          .where(
            and(
              inArray(testScores.studentId, childIds),
              eq(tests.status, "finalized")
            )
          )
          .orderBy(desc(tests.testDate))
          .limit(10);
      }
    } else if (role === "teacher") {
      results = await db
        .select({
          testId: tests.id,
          testName: tests.name,
          subjectName: subjects.name,
          testDate: tests.testDate,
          studentId: testScores.studentId,
          studentName: users.fullName,
          marksObtained: testScores.marksObtained,
          maxMarks: tests.maxMarks,
        })
        .from(testScores)
        .innerJoin(tests, eq(testScores.testId, tests.id))
        .innerJoin(subjects, eq(tests.subjectId, subjects.id))
        .innerJoin(users, eq(testScores.studentId, users.id))
        .where(
          and(
            eq(tests.teacherId, userId),
            eq(tests.status, "finalized")
          )
        )
        .orderBy(desc(tests.testDate))
        .limit(20);
    } else if (role === "admin" || role === "superadmin") {
      // Admin sees all finalized tests in their branch; superadmin sees all
      const conditions: any[] = [eq(tests.status, "finalized")];
      if (role === "admin" && branchId) {
        conditions.push(eq(batches.branchId, branchId));
      }
      results = await db
        .select({
          testId: tests.id,
          testName: tests.name,
          subjectName: subjects.name,
          testDate: tests.testDate,
          studentId: testScores.studentId,
          studentName: users.fullName,
          marksObtained: testScores.marksObtained,
          maxMarks: tests.maxMarks,
        })
        .from(testScores)
        .innerJoin(tests, eq(testScores.testId, tests.id))
        .innerJoin(subjects, eq(tests.subjectId, subjects.id))
        .innerJoin(users, eq(testScores.studentId, users.id))
        .innerJoin(batches, eq(tests.batchId, batches.id))
        .where(and(...conditions))
        .orderBy(desc(tests.testDate))
        .limit(20);
    }

    // Enrich with percentage
    const enriched = results.map((r) => {
      const maxMarks = parseFloat(String(r.maxMarks));
      const obtained = parseFloat(String(r.marksObtained));
      const percentage =
        maxMarks > 0 ? Math.round((obtained / maxMarks) * 1000) / 10 : 0;
      return { ...r, percentage };
    });

    return c.json({ data: enriched });
  } catch (error) {
    console.error("Error fetching recent scores:", error);
    return c.json({ error: "Failed to fetch recent scores" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  GET / — List tests with pagination & role-based access
// ═══════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const page = parseInt(c.req.query("page") ?? "1", 10);
    const limit = Math.min(parseInt(c.req.query("limit") ?? "20", 10), 100);
    const offset = (page - 1) * limit;
    const batchIdFilter = c.req.query("batch_id") ?? null;
    const statusFilter = c.req.query("status") ?? null;
    const subjectIdFilter = c.req.query("subject_id") ?? null;

    const conditions: any[] = [];

    if (batchIdFilter) {
      conditions.push(eq(tests.batchId, batchIdFilter));
    }
    if (statusFilter === "draft" || statusFilter === "finalized") {
      conditions.push(eq(tests.status, statusFilter));
    }
    if (subjectIdFilter) {
      conditions.push(eq(tests.subjectId, subjectIdFilter));
    }

    // Role-based access
    if (role === "teacher") {
      conditions.push(eq(tests.teacherId, userId));
    } else if (role === "student") {
      // Student can only see finalized tests in their batches
      const enrollments = await db
        .select({ batchId: batchStudents.batchId })
        .from(batchStudents)
        .where(eq(batchStudents.studentId, userId));
      const batchIds = enrollments.map((e) => e.batchId);
      if (batchIds.length === 0) {
        return c.json({ data: [], total: 0, page, limit });
      }
      conditions.push(inArray(tests.batchId, batchIds));
      conditions.push(eq(tests.status, "finalized"));
    } else if (role === "parent") {
      const children = await db
        .select({ studentId: parentStudent.studentId })
        .from(parentStudent)
        .where(eq(parentStudent.parentId, userId));
      const childIds = children.map((ch) => ch.studentId);
      if (childIds.length === 0) {
        return c.json({ data: [], total: 0, page, limit });
      }
      const enrollments = await db
        .select({ batchId: batchStudents.batchId })
        .from(batchStudents)
        .where(inArray(batchStudents.studentId, childIds));
      const batchIds = enrollments.map((e) => e.batchId);
      if (batchIds.length === 0) {
        return c.json({ data: [], total: 0, page, limit });
      }
      conditions.push(inArray(tests.batchId, batchIds));
      conditions.push(eq(tests.status, "finalized"));
    } else if (role === "admin" && branchId) {
      // Admin sees tests in their branch
      const branchBatches = await db
        .select({ id: batches.id })
        .from(batches)
        .where(eq(batches.branchId, branchId));
      const batchIds = branchBatches.map((b) => b.id);
      if (batchIds.length === 0) {
        return c.json({ data: [], total: 0, page, limit });
      }
      conditions.push(inArray(tests.batchId, batchIds));
    }
    // superadmin sees all tests — no additional conditions

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalResult, rows] = await Promise.all([
      db.select({ count: count() }).from(tests).where(whereClause),
      db
        .select({
          id: tests.id,
          name: tests.name,
          batchId: tests.batchId,
          batchName: batches.name,
          subjectId: tests.subjectId,
          subjectName: subjects.name,
          teacherId: tests.teacherId,
          teacherName: users.fullName,
          maxMarks: tests.maxMarks,
          testDate: tests.testDate,
          status: tests.status,
          questionPaperKey: tests.questionPaperKey,
          createdAt: tests.createdAt,
          updatedAt: tests.updatedAt,
        })
        .from(tests)
        .innerJoin(batches, eq(tests.batchId, batches.id))
        .innerJoin(subjects, eq(tests.subjectId, subjects.id))
        .innerJoin(users, eq(tests.teacherId, users.id))
        .where(whereClause)
        .orderBy(desc(tests.testDate))
        .limit(limit)
        .offset(offset),
    ]);

    return c.json({
      data: rows,
      total: totalResult[0].count,
      page,
      limit,
    });
  } catch (error) {
    console.error("Error listing tests:", error);
    return c.json({ error: "Failed to list tests" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  POST / — Create a new test (teacher or admin)
// ═══════════════════════════════════════════════════════════════════
app.post("/", requireRole("teacher", "admin"), async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const body = await c.req.json();

    const { batch_id, subject_id, name, max_marks, test_date, question_paper_key } = body;

    if (!batch_id || !subject_id || !name || !max_marks || !test_date) {
      return c.json({ error: "batch_id, subject_id, name, max_marks, and test_date are required" }, 400);
    }

    // Verify batch exists and teacher has access
    const batch = await db.query.batches.findFirst({
      where: eq(batches.id, batch_id),
    });

    if (!batch) {
      return c.json({ error: "Batch not found" }, 404);
    }

    if (role === "teacher" && batch.teacherId !== userId) {
      return c.json({ error: "Forbidden: Not your batch" }, 403);
    }

    if (role === "admin" && branchId && batch.branchId !== branchId) {
      return c.json({ error: "Forbidden: Batch not in your branch" }, 403);
    }

    const teacherId = role === "teacher" ? userId : batch.teacherId;

    const [newTest] = await db
      .insert(tests)
      .values({
        batchId: batch_id,
        subjectId: subject_id,
        teacherId,
        name,
        maxMarks: parseInt(String(max_marks), 10),
        testDate: test_date,
        questionPaperKey: question_paper_key ?? null,
        status: "draft",
      })
      .returning();

    return c.json(newTest, 201);
  } catch (error) {
    console.error("Error creating test:", error);
    return c.json({ error: "Failed to create test" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  GET /:id — Get test details with scores
// ═══════════════════════════════════════════════════════════════════
app.get("/:id", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const testId = c.req.param("id");

    // Fetch test with joins
    const testRows = await db
      .select({
        id: tests.id,
        name: tests.name,
        batchId: tests.batchId,
        batchName: batches.name,
        subjectId: tests.subjectId,
        subjectName: subjects.name,
        teacherId: tests.teacherId,
        teacherName: users.fullName,
        maxMarks: tests.maxMarks,
        testDate: tests.testDate,
        status: tests.status,
        questionPaperKey: tests.questionPaperKey,
        branchId: batches.branchId,
        createdAt: tests.createdAt,
        updatedAt: tests.updatedAt,
      })
      .from(tests)
      .innerJoin(batches, eq(tests.batchId, batches.id))
      .innerJoin(subjects, eq(tests.subjectId, subjects.id))
      .innerJoin(users, eq(tests.teacherId, users.id))
      .where(eq(tests.id, testId))
      .limit(1);

    if (testRows.length === 0) {
      return c.json({ error: "Test not found" }, 404);
    }

    const test = testRows[0];

    // Access control
    if (role === "teacher") {
      if (test.teacherId !== userId) {
        return c.json({ error: "Forbidden" }, 403);
      }
    } else if (role === "student") {
      const enrollment = await db.query.batchStudents.findFirst({
        where: and(
          eq(batchStudents.batchId, test.batchId),
          eq(batchStudents.studentId, userId)
        ),
      });
      if (!enrollment) {
        return c.json({ error: "Forbidden" }, 403);
      }
    } else if (role === "parent") {
      const children = await db
        .select({ studentId: parentStudent.studentId })
        .from(parentStudent)
        .where(eq(parentStudent.parentId, userId));
      const childIds = children.map((ch) => ch.studentId);
      if (childIds.length === 0) {
        return c.json({ error: "Forbidden" }, 403);
      }
      const childEnrollment = await db.query.batchStudents.findFirst({
        where: and(
          eq(batchStudents.batchId, test.batchId),
          inArray(batchStudents.studentId, childIds)
        ),
      });
      if (!childEnrollment) {
        return c.json({ error: "Forbidden" }, 403);
      }
    } else {
      // admin/superadmin
      if (role === "admin" && branchId && test.branchId !== branchId) {
        return c.json({ error: "Forbidden" }, 403);
      }
      // superadmin can access all tests regardless of branch
    }

    // Fetch scores based on role
    let scores: any[] = [];

    if (role === "teacher" || role === "admin" || role === "superadmin") {
      // All scores
      scores = await db
        .select({
          id: testScores.id,
          studentId: testScores.studentId,
          studentName: users.fullName,
          marksObtained: testScores.marksObtained,
          createdAt: testScores.createdAt,
          updatedAt: testScores.updatedAt,
        })
        .from(testScores)
        .innerJoin(users, eq(testScores.studentId, users.id))
        .where(eq(testScores.testId, testId))
        .orderBy(asc(users.fullName));
    } else if (role === "student") {
      scores = await db
        .select({
          id: testScores.id,
          studentId: testScores.studentId,
          studentName: users.fullName,
          marksObtained: testScores.marksObtained,
          createdAt: testScores.createdAt,
          updatedAt: testScores.updatedAt,
        })
        .from(testScores)
        .innerJoin(users, eq(testScores.studentId, users.id))
        .where(
          and(eq(testScores.testId, testId), eq(testScores.studentId, userId))
        );
    } else if (role === "parent") {
      const children = await db
        .select({ studentId: parentStudent.studentId })
        .from(parentStudent)
        .where(eq(parentStudent.parentId, userId));
      const childIds = children.map((ch) => ch.studentId);
      if (childIds.length > 0) {
        scores = await db
          .select({
            id: testScores.id,
            studentId: testScores.studentId,
            studentName: users.fullName,
            marksObtained: testScores.marksObtained,
            createdAt: testScores.createdAt,
            updatedAt: testScores.updatedAt,
          })
          .from(testScores)
          .innerJoin(users, eq(testScores.studentId, users.id))
          .where(
            and(
              eq(testScores.testId, testId),
              inArray(testScores.studentId, childIds)
            )
          );
      }
    }

    // Add percentage to scores
    const maxMarks = parseFloat(String(test.maxMarks));
    const enrichedScores = scores.map((s) => {
      const obtained = parseFloat(String(s.marksObtained));
      const percentage =
        maxMarks > 0 ? Math.round((obtained / maxMarks) * 1000) / 10 : 0;
      return { ...s, maxMarks: test.maxMarks, percentage };
    });

    // Build response (remove branchId from public response)
    const { branchId: _bId, ...testData } = test;

    return c.json({ ...testData, scores: enrichedScores });
  } catch (error) {
    console.error("Error fetching test details:", error);
    return c.json({ error: "Failed to fetch test details" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  PUT /:id — Update a test (draft only)
// ═══════════════════════════════════════════════════════════════════
app.put("/:id", requireRole("teacher", "admin"), async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const testId = c.req.param("id");
    const body = await c.req.json();

    // Fetch existing test
    const testRows = await db
      .select({
        id: tests.id,
        teacherId: tests.teacherId,
        status: tests.status,
        batchId: tests.batchId,
      })
      .from(tests)
      .where(eq(tests.id, testId))
      .limit(1);

    if (testRows.length === 0) {
      return c.json({ error: "Test not found" }, 404);
    }

    const test = testRows[0];

    if (test.status !== "draft") {
      return c.json({ error: "Only draft tests can be updated" }, 400);
    }

    // Access check
    if (role === "teacher" && test.teacherId !== userId) {
      return c.json({ error: "Forbidden" }, 403);
    }

    if (role === "admin" && branchId) {
      const batch = await db.query.batches.findFirst({
        where: eq(batches.id, test.batchId),
      });
      if (!batch || batch.branchId !== branchId) {
        return c.json({ error: "Forbidden" }, 403);
      }
    }

    const updateData: any = { updatedAt: new Date() };
    if (body.name) updateData.name = body.name;
    if (body.max_marks) updateData.maxMarks = parseInt(String(body.max_marks), 10);
    if (body.test_date) updateData.testDate = body.test_date;
    if (body.subject_id) updateData.subjectId = body.subject_id;
    if (body.question_paper_key !== undefined) updateData.questionPaperKey = body.question_paper_key;

    const [updated] = await db
      .update(tests)
      .set(updateData)
      .where(eq(tests.id, testId))
      .returning();

    return c.json(updated);
  } catch (error) {
    console.error("Error updating test:", error);
    return c.json({ error: "Failed to update test" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  DELETE /:id — Delete a test (draft only)
// ═══════════════════════════════════════════════════════════════════
app.delete("/:id", requireRole("teacher", "admin"), async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const testId = c.req.param("id");

    const testRows = await db
      .select({
        id: tests.id,
        teacherId: tests.teacherId,
        status: tests.status,
        batchId: tests.batchId,
      })
      .from(tests)
      .where(eq(tests.id, testId))
      .limit(1);

    if (testRows.length === 0) {
      return c.json({ error: "Test not found" }, 404);
    }

    const test = testRows[0];

    if (test.status !== "draft") {
      return c.json({ error: "Only draft tests can be deleted" }, 400);
    }

    if (role === "teacher" && test.teacherId !== userId) {
      return c.json({ error: "Forbidden" }, 403);
    }

    if (role === "admin" && branchId) {
      const batch = await db.query.batches.findFirst({
        where: eq(batches.id, test.batchId),
      });
      if (!batch || batch.branchId !== branchId) {
        return c.json({ error: "Forbidden" }, 403);
      }
    }

    // Delete related scores first, then the test
    await db.delete(testScores).where(eq(testScores.testId, testId));
    await db.delete(tests).where(eq(tests.id, testId));

    return c.json({ success: true });
  } catch (error) {
    console.error("Error deleting test:", error);
    return c.json({ error: "Failed to delete test" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  POST /:id/scores — Enter / update scores (bulk upsert)
// ═══════════════════════════════════════════════════════════════════
app.post("/:id/scores", requireRole("teacher", "admin"), async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const testId = c.req.param("id");
    const body = await c.req.json();

    if (!body.scores || !Array.isArray(body.scores) || body.scores.length === 0) {
      return c.json({ error: "scores array is required" }, 400);
    }

    // Fetch the test
    const testRows = await db
      .select({
        id: tests.id,
        teacherId: tests.teacherId,
        status: tests.status,
        batchId: tests.batchId,
        maxMarks: tests.maxMarks,
      })
      .from(tests)
      .where(eq(tests.id, testId))
      .limit(1);

    if (testRows.length === 0) {
      return c.json({ error: "Test not found" }, 404);
    }

    const test = testRows[0];

    // Access check
    if (role === "teacher" && test.teacherId !== userId) {
      return c.json({ error: "Forbidden" }, 403);
    }

    if (role === "admin" && branchId) {
      const batch = await db.query.batches.findFirst({
        where: eq(batches.id, test.batchId),
      });
      if (!batch || batch.branchId !== branchId) {
        return c.json({ error: "Forbidden" }, 403);
      }
    }

    // Validate scores
    const maxMarks = parseInt(String(test.maxMarks), 10);
    for (const s of body.scores) {
      if (!s.student_id || s.marks_obtained === undefined) {
        return c.json({ error: "Each score must have student_id and marks_obtained" }, 400);
      }
      const marks = parseFloat(String(s.marks_obtained));
      if (isNaN(marks) || marks < 0 || marks > maxMarks) {
        return c.json({ error: `marks_obtained must be between 0 and ${maxMarks}` }, 400);
      }
    }

    // Upsert scores
    const upserted: any[] = [];
    for (const s of body.scores) {
      const existing = await db.query.testScores.findFirst({
        where: and(
          eq(testScores.testId, testId),
          eq(testScores.studentId, s.student_id)
        ),
      });

      if (existing) {
        const [updated] = await db
          .update(testScores)
          .set({
            marksObtained: String(s.marks_obtained),
            updatedAt: new Date(),
          })
          .where(eq(testScores.id, existing.id))
          .returning();
        upserted.push(updated);
      } else {
        const [created] = await db
          .insert(testScores)
          .values({
            testId,
            studentId: s.student_id,
            marksObtained: String(s.marks_obtained),
          })
          .returning();
        upserted.push(created);
      }
    }

    return c.json({ success: true, count: upserted.length, data: upserted });
  } catch (error) {
    console.error("Error entering scores:", error);
    return c.json({ error: "Failed to enter scores" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  GET /:id/scores — Get scores for a test
// ═══════════════════════════════════════════════════════════════════
app.get("/:id/scores", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const testId = c.req.param("id");

    // Fetch the test
    const testRows = await db
      .select({
        id: tests.id,
        teacherId: tests.teacherId,
        status: tests.status,
        batchId: tests.batchId,
        maxMarks: tests.maxMarks,
      })
      .from(tests)
      .innerJoin(batches, eq(tests.batchId, batches.id))
      .where(eq(tests.id, testId))
      .limit(1);

    if (testRows.length === 0) {
      return c.json({ error: "Test not found" }, 404);
    }

    const test = testRows[0];
    const maxMarks = parseFloat(String(test.maxMarks));

    let scoreRows: any[] = [];

    if (role === "teacher") {
      if (test.teacherId !== userId) {
        return c.json({ error: "Forbidden" }, 403);
      }
      scoreRows = await db
        .select({
          id: testScores.id,
          studentId: testScores.studentId,
          studentName: users.fullName,
          marksObtained: testScores.marksObtained,
        })
        .from(testScores)
        .innerJoin(users, eq(testScores.studentId, users.id))
        .where(eq(testScores.testId, testId))
        .orderBy(asc(users.fullName));
    } else if (role === "student") {
      scoreRows = await db
        .select({
          id: testScores.id,
          studentId: testScores.studentId,
          studentName: users.fullName,
          marksObtained: testScores.marksObtained,
        })
        .from(testScores)
        .innerJoin(users, eq(testScores.studentId, users.id))
        .where(
          and(eq(testScores.testId, testId), eq(testScores.studentId, userId))
        );
    } else if (role === "parent") {
      const children = await db
        .select({ studentId: parentStudent.studentId })
        .from(parentStudent)
        .where(eq(parentStudent.parentId, userId));
      const childIds = children.map((ch) => ch.studentId);
      if (childIds.length > 0) {
        scoreRows = await db
          .select({
            id: testScores.id,
            studentId: testScores.studentId,
            studentName: users.fullName,
            marksObtained: testScores.marksObtained,
          })
          .from(testScores)
          .innerJoin(users, eq(testScores.studentId, users.id))
          .where(
            and(
              eq(testScores.testId, testId),
              inArray(testScores.studentId, childIds)
            )
          );
      }
    } else {
      // admin/superadmin — verify branch for admin only
      if (role === "admin") {
        const batch = await db.query.batches.findFirst({
          where: eq(batches.id, test.batchId),
        });
        if (!batch || batch.branchId !== branchId) {
          return c.json({ error: "Forbidden" }, 403);
        }
      }
      // superadmin can access all tests regardless of branch
      scoreRows = await db
        .select({
          id: testScores.id,
          studentId: testScores.studentId,
          studentName: users.fullName,
          marksObtained: testScores.marksObtained,
        })
        .from(testScores)
        .innerJoin(users, eq(testScores.studentId, users.id))
        .where(eq(testScores.testId, testId))
        .orderBy(asc(users.fullName));
    }

    const data = scoreRows.map((s) => {
      const obtained = parseFloat(String(s.marksObtained));
      const percentage =
        maxMarks > 0 ? Math.round((obtained / maxMarks) * 1000) / 10 : 0;
      return {
        id: s.id,
        studentId: s.studentId,
        studentName: s.studentName,
        marksObtained: s.marksObtained,
        maxMarks: test.maxMarks,
        percentage,
      };
    });

    return c.json({ data });
  } catch (error) {
    console.error("Error fetching scores:", error);
    return c.json({ error: "Failed to fetch scores" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  PUT /:id/finalize — Finalize a test & send low-score alerts
// ═══════════════════════════════════════════════════════════════════
app.put("/:id/finalize", requireRole("teacher", "admin"), async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const testId = c.req.param("id");

    // Fetch test
    const testRows = await db
      .select({
        id: tests.id,
        name: tests.name,
        teacherId: tests.teacherId,
        status: tests.status,
        batchId: tests.batchId,
        maxMarks: tests.maxMarks,
      })
      .from(tests)
      .where(eq(tests.id, testId))
      .limit(1);

    if (testRows.length === 0) {
      return c.json({ error: "Test not found" }, 404);
    }

    const test = testRows[0];

    if (test.status === "finalized") {
      return c.json({ error: "Test is already finalized" }, 400);
    }

    // Access check
    if (role === "teacher" && test.teacherId !== userId) {
      return c.json({ error: "Forbidden" }, 403);
    }

    if (role === "admin" && branchId) {
      const batch = await db.query.batches.findFirst({
        where: eq(batches.id, test.batchId),
      });
      if (!batch || batch.branchId !== branchId) {
        return c.json({ error: "Forbidden" }, 403);
      }
    }

    // Finalize
    const [finalized] = await db
      .update(tests)
      .set({ status: "finalized", updatedAt: new Date() })
      .where(eq(tests.id, testId))
      .returning();

    // Fetch all scores for this test
    const allScores = await db
      .select({
        studentId: testScores.studentId,
        marksObtained: testScores.marksObtained,
      })
      .from(testScores)
      .where(eq(testScores.testId, testId));

    // Send low-score alert notifications to parents
    const maxMarks = parseFloat(String(test.maxMarks));
    const LOW_SCORE_THRESHOLD = 0.4; // 40%

    for (const score of allScores) {
      const obtained = parseFloat(String(score.marksObtained));
      const percentage = maxMarks > 0 ? obtained / maxMarks : 0;

      if (percentage < LOW_SCORE_THRESHOLD) {
        // Find parents of this student
        const parents = await db
          .select({ parentId: parentStudent.parentId })
          .from(parentStudent)
          .where(eq(parentStudent.studentId, score.studentId));

        for (const parent of parents) {
          await db.insert(notifications).values({
            userId: parent.parentId,
            type: "score",
            title: "Low Test Score Alert",
            message: `Your child scored ${obtained}/${maxMarks} (${Math.round(percentage * 100)}%) on test "${test.name}".`,
            referenceId: testId,
            referenceType: "test",
          });
        }
      }
    }

    return c.json(finalized);
  } catch (error) {
    console.error("Error finalizing test:", error);
    return c.json({ error: "Failed to finalize test" }, 500);
  }
});

export default app;
