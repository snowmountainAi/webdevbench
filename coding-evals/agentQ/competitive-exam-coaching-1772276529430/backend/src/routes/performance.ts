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
  branches,
} from "../db/schema.ts";
import { eq, and, sql, inArray, desc, asc, count, avg } from "drizzle-orm";
import { requireRole, getAuthUser } from "../middleware/auth.ts";

const app = new Hono();

// ╔═══════════════════════════════════════════════════════════════════╗
// ║  HELPER: Access Control for Student Performance                  ║
// ╚═══════════════════════════════════════════════════════════════════╝

async function canAccessStudentPerformance(
  userId: string,
  role: string,
  branchId: string | null,
  studentId: string
): Promise<boolean> {
  // Student can only see own data
  if (role === "student") {
    return userId === studentId;
  }

  // Parent can see linked children
  if (role === "parent") {
    const link = await db
      .select({ id: parentStudent.id })
      .from(parentStudent)
      .where(
        and(
          eq(parentStudent.parentId, userId),
          eq(parentStudent.studentId, studentId)
        )
      )
      .limit(1);
    return link.length > 0;
  }

  // Teacher can see students in their batches
  if (role === "teacher") {
    const studentInTeacherBatch = await db
      .select({ id: batchStudents.id })
      .from(batchStudents)
      .innerJoin(batches, eq(batches.id, batchStudents.batchId))
      .where(
        and(
          eq(batches.teacherId, userId),
          eq(batchStudents.studentId, studentId)
        )
      )
      .limit(1);
    return studentInTeacherBatch.length > 0;
  }

  // Admin/superadmin: student must be in a batch belonging to their branch
  if (role === "admin" || role === "superadmin") {
    if (!branchId && role === "admin") return false;
    const conditions = [eq(batchStudents.studentId, studentId)];
    if (role === "admin" && branchId) {
      conditions.push(eq(batches.branchId, branchId));
    }
    const studentInBranch = await db
      .select({ id: batchStudents.id })
      .from(batchStudents)
      .innerJoin(batches, eq(batches.id, batchStudents.batchId))
      .where(and(...conditions))
      .limit(1);
    return studentInBranch.length > 0;
  }

  return false;
}

// ╔═══════════════════════════════════════════════════════════════════╗
// ║  HELPER: Access Control for Batch Performance                    ║
// ╚═══════════════════════════════════════════════════════════════════╝

async function canAccessBatchPerformance(
  userId: string,
  role: string,
  branchId: string | null,
  batchId: string
): Promise<boolean> {
  const batch = await db
    .select({ id: batches.id, teacherId: batches.teacherId, branchId: batches.branchId })
    .from(batches)
    .where(eq(batches.id, batchId))
    .limit(1);

  if (batch.length === 0) return false;
  const b = batch[0];

  if (role === "teacher") {
    return b.teacherId === userId;
  }

  if (role === "admin") {
    return b.branchId === branchId;
  }

  if (role === "superadmin") {
    return true;
  }

  // Student: must be enrolled in the batch
  if (role === "student") {
    const enrolled = await db
      .select({ id: batchStudents.id })
      .from(batchStudents)
      .where(
        and(
          eq(batchStudents.batchId, batchId),
          eq(batchStudents.studentId, userId)
        )
      )
      .limit(1);
    return enrolled.length > 0;
  }

  // Parent: must have a child enrolled in the batch
  if (role === "parent") {
    const childIds = await db
      .select({ studentId: parentStudent.studentId })
      .from(parentStudent)
      .where(eq(parentStudent.parentId, userId));

    if (childIds.length === 0) return false;

    const enrolled = await db
      .select({ id: batchStudents.id })
      .from(batchStudents)
      .where(
        and(
          eq(batchStudents.batchId, batchId),
          inArray(
            batchStudents.studentId,
            childIds.map((c) => c.studentId)
          )
        )
      )
      .limit(1);
    return enrolled.length > 0;
  }

  return false;
}

// ╔═══════════════════════════════════════════════════════════════════╗
// ║  1. GET /student/:studentId — Performance across all subjects    ║
// ╚═══════════════════════════════════════════════════════════════════╝

app.get("/student/:studentId", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const studentId = c.req.param("studentId");

    // Access control
    const allowed = await canAccessStudentPerformance(userId, role, branchId, studentId);
    if (!allowed) {
      return c.json({ error: "Access denied" }, 403);
    }

    // Fetch finalized test scores for this student with test + subject info
    const rows = await db
      .select({
        scoreId: testScores.id,
        testId: tests.id,
        testName: tests.name,
        testDate: tests.testDate,
        marksObtained: testScores.marksObtained,
        maxMarks: tests.maxMarks,
        subjectId: subjects.id,
        subjectName: subjects.name,
      })
      .from(testScores)
      .innerJoin(tests, eq(tests.id, testScores.testId))
      .innerJoin(batches, eq(batches.id, tests.batchId))
      .innerJoin(subjects, eq(subjects.id, batches.subjectId))
      .where(
        and(
          eq(testScores.studentId, studentId),
          eq(tests.status, "finalized")
        )
      )
      .orderBy(asc(tests.testDate));

    // Group by subject
    const subjectMap = new Map<
      string,
      {
        subject_id: string;
        subject_name: string;
        tests: Array<{
          test_id: string;
          test_name: string;
          date: string | null;
          marks_obtained: number;
          max_marks: number;
          percentage: number;
        }>;
      }
    >();

    for (const row of rows) {
      const marks = parseFloat(String(row.marksObtained));
      const maxMarks = Number(row.maxMarks);
      const percentage = maxMarks > 0 ? Math.round((marks / maxMarks) * 1000) / 10 : 0;

      if (!subjectMap.has(row.subjectId)) {
        subjectMap.set(row.subjectId, {
          subject_id: row.subjectId,
          subject_name: row.subjectName,
          tests: [],
        });
      }

      subjectMap.get(row.subjectId)!.tests.push({
        test_id: row.testId,
        test_name: row.testName,
        date: row.testDate,
        marks_obtained: marks,
        max_marks: maxMarks,
        percentage,
      });
    }

    // Calculate average percentage per subject
    const result = Array.from(subjectMap.values()).map((subj) => {
      const totalPercentage = subj.tests.reduce((sum, t) => sum + t.percentage, 0);
      const average_percentage =
        subj.tests.length > 0
          ? Math.round((totalPercentage / subj.tests.length) * 10) / 10
          : 0;
      return { ...subj, average_percentage };
    });

    return c.json({ data: result });
  } catch (err) {
    console.error("GET /student/:studentId performance error:", err);
    return c.json({ error: "Failed to fetch student performance" }, 500);
  }
});

// ╔═══════════════════════════════════════════════════════════════════╗
// ║  2. GET /student/:studentId/trends — Score trends over time      ║
// ╚═══════════════════════════════════════════════════════════════════╝

app.get("/student/:studentId/trends", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const studentId = c.req.param("studentId");

    // Access control
    const allowed = await canAccessStudentPerformance(userId, role, branchId, studentId);
    if (!allowed) {
      return c.json({ error: "Access denied" }, 403);
    }

    // Fetch finalized test scores ordered by date
    const rows = await db
      .select({
        testId: tests.id,
        testName: tests.name,
        testDate: tests.testDate,
        marksObtained: testScores.marksObtained,
        maxMarks: tests.maxMarks,
        subjectId: subjects.id,
        subjectName: subjects.name,
      })
      .from(testScores)
      .innerJoin(tests, eq(tests.id, testScores.testId))
      .innerJoin(batches, eq(batches.id, tests.batchId))
      .innerJoin(subjects, eq(subjects.id, batches.subjectId))
      .where(
        and(
          eq(testScores.studentId, studentId),
          eq(tests.status, "finalized")
        )
      )
      .orderBy(asc(tests.testDate));

    // Group by subject for time-series
    const subjectMap = new Map<
      string,
      {
        subject_id: string;
        subject_name: string;
        data_points: Array<{
          date: string | null;
          percentage: number;
          test_name: string;
        }>;
      }
    >();

    for (const row of rows) {
      const marks = parseFloat(String(row.marksObtained));
      const maxMarks = Number(row.maxMarks);
      const percentage = maxMarks > 0 ? Math.round((marks / maxMarks) * 1000) / 10 : 0;

      if (!subjectMap.has(row.subjectId)) {
        subjectMap.set(row.subjectId, {
          subject_id: row.subjectId,
          subject_name: row.subjectName,
          data_points: [],
        });
      }

      subjectMap.get(row.subjectId)!.data_points.push({
        date: row.testDate,
        percentage,
        test_name: row.testName,
      });
    }

    const result = Array.from(subjectMap.values());
    return c.json({ data: result });
  } catch (err) {
    console.error("GET /student/:studentId/trends error:", err);
    return c.json({ error: "Failed to fetch student trends" }, 500);
  }
});

// ╔═══════════════════════════════════════════════════════════════════╗
// ║  3. GET /batch/:batchId/average — Batch average per subject      ║
// ╚═══════════════════════════════════════════════════════════════════╝

app.get("/batch/:batchId/average", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const batchId = c.req.param("batchId");

    // Access control
    const allowed = await canAccessBatchPerformance(userId, role, branchId, batchId);
    if (!allowed) {
      return c.json({ error: "Access denied" }, 403);
    }

    // Get batch details (for subject)
    const batchRow = await db
      .select({
        id: batches.id,
        subjectId: batches.subjectId,
      })
      .from(batches)
      .where(eq(batches.id, batchId))
      .limit(1);

    if (batchRow.length === 0) {
      return c.json({ error: "Batch not found" }, 404);
    }

    // Get average percentage and test count per subject for finalized tests in this batch
    // Since a batch has one subjectId, we aggregate all finalized test scores
    const avgRows = await db
      .select({
        subjectId: subjects.id,
        subjectName: subjects.name,
        avgPercentage: sql<number>`ROUND(AVG(CAST(${testScores.marksObtained} AS NUMERIC) / ${tests.maxMarks} * 100), 1)`,
        testCount: sql<number>`COUNT(DISTINCT ${tests.id})`,
      })
      .from(testScores)
      .innerJoin(tests, eq(tests.id, testScores.testId))
      .innerJoin(batches, eq(batches.id, tests.batchId))
      .innerJoin(subjects, eq(subjects.id, batches.subjectId))
      .where(
        and(
          eq(tests.batchId, batchId),
          eq(tests.status, "finalized")
        )
      )
      .groupBy(subjects.id, subjects.name);

    const result = avgRows.map((row) => ({
      subject_id: row.subjectId,
      subject_name: row.subjectName,
      average_percentage: Number(row.avgPercentage) || 0,
      test_count: Number(row.testCount) || 0,
    }));

    return c.json({ data: result });
  } catch (err) {
    console.error("GET /batch/:batchId/average error:", err);
    return c.json({ error: "Failed to fetch batch averages" }, 500);
  }
});

// ╔═══════════════════════════════════════════════════════════════════╗
// ║  4. GET /student/:studentId/comparison — Student vs batch avg    ║
// ╚═══════════════════════════════════════════════════════════════════╝

app.get("/student/:studentId/comparison", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const studentId = c.req.param("studentId");

    // Access control
    const allowed = await canAccessStudentPerformance(userId, role, branchId, studentId);
    if (!allowed) {
      return c.json({ error: "Access denied" }, 403);
    }

    // Find all batches the student is enrolled in
    const enrolledBatches = await db
      .select({
        batchId: batchStudents.batchId,
        subjectId: batches.subjectId,
        subjectName: subjects.name,
      })
      .from(batchStudents)
      .innerJoin(batches, eq(batches.id, batchStudents.batchId))
      .innerJoin(subjects, eq(subjects.id, batches.subjectId))
      .where(eq(batchStudents.studentId, studentId));

    if (enrolledBatches.length === 0) {
      return c.json({ data: [] });
    }

    const result: Array<{
      subject_id: string;
      subject_name: string;
      student_avg: number;
      batch_avg: number;
    }> = [];

    // For each batch/subject, calculate student avg and batch avg
    for (const enrollment of enrolledBatches) {
      // Student's average for finalized tests in this batch
      const studentAvgRow = await db
        .select({
          avgPercentage: sql<number>`ROUND(AVG(CAST(${testScores.marksObtained} AS NUMERIC) / ${tests.maxMarks} * 100), 1)`,
        })
        .from(testScores)
        .innerJoin(tests, eq(tests.id, testScores.testId))
        .where(
          and(
            eq(testScores.studentId, studentId),
            eq(tests.batchId, enrollment.batchId),
            eq(tests.status, "finalized")
          )
        );

      // Batch average (all students) for the same finalized tests
      const batchAvgRow = await db
        .select({
          avgPercentage: sql<number>`ROUND(AVG(CAST(${testScores.marksObtained} AS NUMERIC) / ${tests.maxMarks} * 100), 1)`,
        })
        .from(testScores)
        .innerJoin(tests, eq(tests.id, testScores.testId))
        .where(
          and(
            eq(tests.batchId, enrollment.batchId),
            eq(tests.status, "finalized")
          )
        );

      const studentAvg = Number(studentAvgRow[0]?.avgPercentage) || 0;
      const batchAvg = Number(batchAvgRow[0]?.avgPercentage) || 0;

      // Avoid duplicate subjects if student is in multiple batches for same subject
      const existing = result.find((r) => r.subject_id === enrollment.subjectId);
      if (existing) {
        // Average with existing values (weighted would be better but keep simple)
        existing.student_avg = Math.round(((existing.student_avg + studentAvg) / 2) * 10) / 10;
        existing.batch_avg = Math.round(((existing.batch_avg + batchAvg) / 2) * 10) / 10;
      } else {
        result.push({
          subject_id: enrollment.subjectId,
          subject_name: enrollment.subjectName,
          student_avg: studentAvg,
          batch_avg: batchAvg,
        });
      }
    }

    return c.json({ data: result });
  } catch (err) {
    console.error("GET /student/:studentId/comparison error:", err);
    return c.json({ error: "Failed to fetch comparison data" }, 500);
  }
});

// ╔═══════════════════════════════════════════════════════════════════╗
// ║  5. GET /summary — Admin consolidated performance summary        ║
// ╚═══════════════════════════════════════════════════════════════════╝

app.get("/summary", requireRole("admin", "superadmin"), async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);

    // Branch filter condition for tests (through batches)
    const branchCondition =
      role === "admin" && branchId
        ? eq(batches.branchId, branchId)
        : undefined;

    // Total tests (all statuses)
    const totalTestsRows = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${tests.id})` })
      .from(tests)
      .innerJoin(batches, eq(batches.id, tests.batchId))
      .where(branchCondition);

    const totalTests = Number(totalTestsRows[0]?.count) || 0;

    // Total finalized tests
    const finalizedConditions = branchCondition
      ? and(eq(tests.status, "finalized"), branchCondition)
      : eq(tests.status, "finalized");

    const totalFinalizedRows = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${tests.id})` })
      .from(tests)
      .innerJoin(batches, eq(batches.id, tests.batchId))
      .where(finalizedConditions);

    const totalFinalized = Number(totalFinalizedRows[0]?.count) || 0;

    // Average score percentage across all finalized test scores
    const avgScoreRows = await db
      .select({
        avgPercentage: sql<number>`ROUND(AVG(CAST(${testScores.marksObtained} AS NUMERIC) / ${tests.maxMarks} * 100), 1)`,
      })
      .from(testScores)
      .innerJoin(tests, eq(tests.id, testScores.testId))
      .innerJoin(batches, eq(batches.id, tests.batchId))
      .where(finalizedConditions);

    const averageScorePercentage = Number(avgScoreRows[0]?.avgPercentage) || 0;

    // Low performers: students with overall average below 40%
    const studentAvgSubquery = db
      .select({
        studentId: testScores.studentId,
        avgPct: sql<number>`AVG(CAST(${testScores.marksObtained} AS NUMERIC) / ${tests.maxMarks} * 100)`.as("avg_pct"),
      })
      .from(testScores)
      .innerJoin(tests, eq(tests.id, testScores.testId))
      .innerJoin(batches, eq(batches.id, tests.batchId))
      .where(finalizedConditions)
      .groupBy(testScores.studentId)
      .as("student_avgs");

    const lowPerformersRows = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(studentAvgSubquery)
      .where(sql`${studentAvgSubquery.avgPct} < 40`);

    const lowPerformersCount = Number(lowPerformersRows[0]?.count) || 0;

    // By branch breakdown
    let byBranch: Array<{
      branch_id: string;
      branch_name: string;
      avg_percentage: number;
      test_count: number;
    }> = [];

    const branchBreakdownCondition =
      role === "admin" && branchId
        ? and(eq(tests.status, "finalized"), eq(batches.branchId, branchId))
        : eq(tests.status, "finalized");

    const branchRows = await db
      .select({
        branchId: branches.id,
        branchName: branches.name,
        avgPercentage: sql<number>`ROUND(AVG(CAST(${testScores.marksObtained} AS NUMERIC) / ${tests.maxMarks} * 100), 1)`,
        testCount: sql<number>`COUNT(DISTINCT ${tests.id})`,
      })
      .from(testScores)
      .innerJoin(tests, eq(tests.id, testScores.testId))
      .innerJoin(batches, eq(batches.id, tests.batchId))
      .innerJoin(branches, eq(branches.id, batches.branchId))
      .where(branchBreakdownCondition)
      .groupBy(branches.id, branches.name);

    byBranch = branchRows.map((row) => ({
      branch_id: row.branchId,
      branch_name: row.branchName,
      avg_percentage: Number(row.avgPercentage) || 0,
      test_count: Number(row.testCount) || 0,
    }));

    return c.json({
      data: {
        total_tests: totalTests,
        total_finalized: totalFinalized,
        average_score_percentage: averageScorePercentage,
        low_performers_count: lowPerformersCount,
        by_branch: byBranch,
      },
    });
  } catch (err) {
    console.error("GET /summary performance error:", err);
    return c.json({ error: "Failed to fetch performance summary" }, 500);
  }
});

export default app;
