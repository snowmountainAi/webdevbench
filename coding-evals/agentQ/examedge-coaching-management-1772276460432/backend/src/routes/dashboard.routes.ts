import { Hono } from "hono";
import { db } from "../db/index.ts";
import { requireAuth, requireRole } from "../middleware/requireAuth.ts";
import {
  users,
  branches,
  batches,
  batchStudents,
  batchTeachers,
  parentStudents,
  attendance,
  assignments,
  assignmentSubmissions,
  tests,
  testScores,
  studentFees as studentFeesTable,
  doubts,
  announcements,
} from "../db/schema.ts";
import { eq, and, sql, desc, inArray, count, gte, lte } from "drizzle-orm";

const app = new Hono();

// ============================================================
// Helper: Top 10 Leaderboard (shared across all 3 endpoints)
// ============================================================
async function getTop10Leaderboard() {
  try {
    const rows = await db.execute(sql`
      SELECT
        u.id AS student_id,
        u.name AS student_name,
        COALESCE(b.name, 'N/A') AS branch_name,
        ROUND(AVG(ts.score::float / t.total_marks * 100)::numeric, 1) AS average_percentage,
        COUNT(ts.id)::int AS tests_taken
      FROM test_scores ts
      INNER JOIN tests t ON ts.test_id = t.id
      INNER JOIN users u ON ts.student_id = u.id
      LEFT JOIN branches b ON u.branch_id = b.id
      WHERE t.total_marks > 0
      GROUP BY u.id, u.name, b.name
      ORDER BY average_percentage DESC
      LIMIT 10
    `);

    return (rows.rows || rows).map((row: any, index: number) => ({
      rank: index + 1,
      studentName: row.student_name,
      branchName: row.branch_name,
      averagePercentage: Number(row.average_percentage),
      testsTaken: Number(row.tests_taken),
    }));
  } catch (err) {
    console.error("Leaderboard query error:", err);
    return [];
  }
}

// ============================================================
// ENDPOINT 1: GET /teacher — Teacher Dashboard
// ============================================================
app.get("/teacher", requireAuth, requireRole("teacher"), async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = jwt.app_userId;
    const today = new Date().toISOString().split("T")[0];

    // 1a. Teacher info
    const teacherRows = await db
      .select({
        name: users.name,
        branchName: branches.name,
      })
      .from(users)
      .leftJoin(branches, eq(users.branchId, branches.id))
      .where(eq(users.id, teacherId))
      .limit(1);

    const teacherInfo = teacherRows.length > 0
      ? { name: teacherRows[0].name, branchName: teacherRows[0].branchName ?? "N/A" }
      : { name: "Unknown", branchName: "N/A" };

    // 1b. Get teacher's batches
    const teacherBatchRows = await db
      .select({
        batchId: batchTeachers.batchId,
        batchName: batches.name,
      })
      .from(batchTeachers)
      .innerJoin(batches, eq(batchTeachers.batchId, batches.id))
      .where(eq(batchTeachers.teacherId, teacherId));

    const teacherBatchIds = teacherBatchRows.map((r) => r.batchId);

    // 1b. Today's attendance per batch
    let batchAttendance: { batchId: number; batchName: string; attendanceMarked: boolean }[] = [];
    if (teacherBatchIds.length > 0) {
      const attendanceCountRows = await db
        .select({
          batchId: attendance.batchId,
          cnt: count(attendance.id),
        })
        .from(attendance)
        .where(
          and(
            inArray(attendance.batchId, teacherBatchIds),
            eq(attendance.date, today)
          )
        )
        .groupBy(attendance.batchId);

      const attendanceMap = new Map<number, number>();
      for (const row of attendanceCountRows) {
        attendanceMap.set(row.batchId, Number(row.cnt));
      }

      batchAttendance = teacherBatchRows.map((b) => ({
        batchId: b.batchId,
        batchName: b.batchName,
        attendanceMarked: (attendanceMap.get(b.batchId) ?? 0) > 0,
      }));
    }

    // 1c. Recent assignments (last 5)
    let recentAssignments: any[] = [];
    if (teacherBatchIds.length > 0) {
      const assignmentRows = await db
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
        .where(eq(assignments.teacherId, teacherId))
        .orderBy(desc(assignments.createdAt))
        .limit(5);

      for (const a of assignmentRows) {
        // Count submissions
        const subRows = await db
          .select({ cnt: count(assignmentSubmissions.id) })
          .from(assignmentSubmissions)
          .where(eq(assignmentSubmissions.assignmentId, a.id));
        const submissionCount = Number(subRows[0]?.cnt ?? 0);

        // Count total students in that batch
        const stuRows = await db
          .select({ cnt: count(batchStudents.id) })
          .from(batchStudents)
          .where(eq(batchStudents.batchId, a.batchId));
        const totalStudents = Number(stuRows[0]?.cnt ?? 0);

        recentAssignments.push({
          id: a.id,
          title: a.title,
          subject: a.subject,
          batchName: a.batchName,
          deadline: a.deadline,
          submissionCount,
          totalStudents,
        });
      }
    }

    // 1d. Upcoming tests (next 5)
    const upcomingTestRows = await db
      .select({
        id: tests.id,
        name: tests.name,
        subject: tests.subject,
        testDate: tests.testDate,
        batchName: batches.name,
        totalMarks: tests.totalMarks,
      })
      .from(tests)
      .innerJoin(batches, eq(tests.batchId, batches.id))
      .where(and(eq(tests.teacherId, teacherId), gte(tests.testDate, today)))
      .orderBy(tests.testDate)
      .limit(5);

    const upcomingTests = upcomingTestRows.map((t) => ({
      id: t.id,
      name: t.name,
      subject: t.subject,
      testDate: t.testDate,
      batchName: t.batchName,
      totalMarks: t.totalMarks,
    }));

    // 1e. Unresolved doubts count
    let unresolvedDoubtsCount = 0;
    if (teacherBatchIds.length > 0) {
      const doubtCountRows = await db
        .select({ cnt: count(doubts.id) })
        .from(doubts)
        .where(
          and(
            eq(doubts.isResolved, false),
            inArray(doubts.batchId, teacherBatchIds)
          )
        );
      unresolvedDoubtsCount = Number(doubtCountRows[0]?.cnt ?? 0);
    }

    // 1f. Top 10 leaderboard
    const leaderboard = await getTop10Leaderboard();

    return c.json({
      teacher: teacherInfo,
      batchAttendance,
      recentAssignments,
      upcomingTests,
      unresolvedDoubtsCount,
      leaderboard,
    });
  } catch (err: any) {
    console.error("Teacher dashboard error:", err);
    return c.json({ error: "Failed to load teacher dashboard" }, 500);
  }
});

// ============================================================
// ENDPOINT 2: GET /student — Student Dashboard
// ============================================================
app.get("/student", requireAuth, requireRole("student"), async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const studentId = jwt.app_userId;
    const now = new Date();
    const today = now.toISOString().split("T")[0];
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    // 2a. Student info
    const studentRows = await db
      .select({
        name: users.name,
        branchId: users.branchId,
        branchName: branches.name,
      })
      .from(users)
      .leftJoin(branches, eq(users.branchId, branches.id))
      .where(eq(users.id, studentId))
      .limit(1);

    const studentInfo = studentRows[0] ?? { name: "Unknown", branchId: null, branchName: null };

    // Get student's batch(es)
    const studentBatchRows = await db
      .select({
        batchId: batchStudents.batchId,
        batchName: batches.name,
      })
      .from(batchStudents)
      .innerJoin(batches, eq(batchStudents.batchId, batches.id))
      .where(eq(batchStudents.studentId, studentId));

    const studentBatchIds = studentBatchRows.map((r) => r.batchId);
    const primaryBatchName = studentBatchRows.length > 0 ? studentBatchRows[0].batchName : "N/A";

    const studentData = {
      name: studentInfo.name,
      batchName: primaryBatchName,
      branchName: studentInfo.branchName ?? "N/A",
    };

    // 2b. Fee due status
    let feeStatus: { hasDueFee: boolean; amount: number | null; dueDate: string | null; status: string | null } = {
      hasDueFee: false,
      amount: null,
      dueDate: null,
      status: null,
    };

    const feeRows = await db
      .select()
      .from(studentFeesTable)
      .where(
        and(
          eq(studentFeesTable.studentId, studentId),
          eq(studentFeesTable.month, currentMonth),
          eq(studentFeesTable.year, currentYear)
        )
      )
      .limit(1);

    if (feeRows.length > 0) {
      const fee = feeRows[0];
      if (fee.status === "pending" || fee.status === "overdue") {
        feeStatus = {
          hasDueFee: true,
          amount: fee.amountDue,
          dueDate: fee.dueDate,
          status: fee.status,
        };
      }
    }

    // 2c. Attendance summary (this month)
    let attendanceSummary = { present: 0, total: 0, percentage: 0 };
    if (studentBatchIds.length > 0) {
      const attendanceRows = await db.execute(sql`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'present')::int AS present
        FROM attendance
        WHERE student_id = ${studentId}
          AND batch_id = ANY(${studentBatchIds})
          AND EXTRACT(MONTH FROM date) = ${currentMonth}
          AND EXTRACT(YEAR FROM date) = ${currentYear}
      `);
      const row = (attendanceRows.rows || attendanceRows)[0] as any;
      if (row) {
        const total = Number(row.total);
        const present = Number(row.present);
        attendanceSummary = {
          present,
          total,
          percentage: total > 0 ? Math.round((present / total) * 1000) / 10 : 0,
        };
      }
    }

    // 2d. Recent test scores (last 3)
    const testScoreRows = await db
      .select({
        testName: tests.name,
        subject: tests.subject,
        score: testScores.score,
        totalMarks: tests.totalMarks,
        testDate: tests.testDate,
      })
      .from(testScores)
      .innerJoin(tests, eq(testScores.testId, tests.id))
      .where(eq(testScores.studentId, studentId))
      .orderBy(desc(tests.testDate))
      .limit(3);

    const recentTestScores = testScoreRows.map((r) => ({
      testName: r.testName,
      subject: r.subject,
      score: r.score,
      totalMarks: r.totalMarks,
      percentage: r.totalMarks > 0 ? Math.round((r.score / r.totalMarks) * 1000) / 10 : 0,
      testDate: r.testDate,
    }));

    // 2e. Pending assignments
    let pendingAssignments: any[] = [];
    if (studentBatchIds.length > 0) {
      const pendingRows = await db.execute(sql`
        SELECT
          a.id,
          a.title,
          a.subject,
          a.deadline,
          b.name AS batch_name
        FROM assignments a
        INNER JOIN batches b ON a.batch_id = b.id
        LEFT JOIN assignment_submissions asub
          ON asub.assignment_id = a.id AND asub.student_id = ${studentId}
        WHERE a.batch_id = ANY(${studentBatchIds})
          AND a.deadline >= ${now.toISOString()}
          AND asub.id IS NULL
          AND a.is_active = true
        ORDER BY a.deadline ASC
      `);

      pendingAssignments = ((pendingRows.rows || pendingRows) as any[]).map((r: any) => {
        const deadlineDate = new Date(r.deadline);
        const daysRemaining = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return {
          id: r.id,
          title: r.title,
          subject: r.subject,
          batchName: r.batch_name,
          deadline: r.deadline,
          daysRemaining: daysRemaining > 0 ? daysRemaining : 0,
        };
      });
    }

    // 2f. Recent announcements (last 3)
    let recentAnnouncements: any[] = [];
    const studentBranchId = studentInfo.branchId;
    if (studentBranchId) {
      const annRows = await db.execute(sql`
        SELECT id, title, body, created_at
        FROM announcements
        WHERE is_active = true
          AND (target_type = 'all' OR (target_type = 'branch' AND target_id = ${studentBranchId}))
        ORDER BY created_at DESC
        LIMIT 3
      `);
      recentAnnouncements = ((annRows.rows || annRows) as any[]).map((r: any) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        createdAt: r.created_at,
      }));
    } else {
      // No branch — only show 'all' announcements
      const annRows = await db.execute(sql`
        SELECT id, title, body, created_at
        FROM announcements
        WHERE is_active = true AND target_type = 'all'
        ORDER BY created_at DESC
        LIMIT 3
      `);
      recentAnnouncements = ((annRows.rows || annRows) as any[]).map((r: any) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        createdAt: r.created_at,
      }));
    }

    // 2g. Top 10 leaderboard
    const leaderboard = await getTop10Leaderboard();

    return c.json({
      student: studentData,
      feeStatus,
      attendanceSummary,
      recentTestScores,
      pendingAssignments,
      recentAnnouncements,
      leaderboard,
    });
  } catch (err: any) {
    console.error("Student dashboard error:", err);
    return c.json({ error: "Failed to load student dashboard" }, 500);
  }
});

// ============================================================
// ENDPOINT 3: GET /parent — Parent Dashboard
// ============================================================
app.get("/parent", requireAuth, requireRole("parent"), async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const parentId = jwt.app_userId;
    const now = new Date();
    const today = now.toISOString().split("T")[0];
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];

    // 3a. Linked children
    const childLinks = await db
      .select({
        studentId: parentStudents.studentId,
      })
      .from(parentStudents)
      .where(eq(parentStudents.parentId, parentId));

    if (childLinks.length === 0) {
      return c.json({
        children: [],
        selectedChildId: null,
        absenceAlert: { hasAbsenceAlert: false, consecutiveAbsences: 0 },
        feeOverdueAlert: { hasFeeOverdue: false, overdueAmount: null, monthLabel: null },
        weeklyReport: { weeklyAttendance: { present: 0, total: 0, percentage: 0 }, lastTest: null },
        monthlyAttendance: { present: 0, total: 0, percentage: 0 },
        recentTestScores: [],
        feeStatus: { status: "none", amount: null, dueDate: null },
        recentAnnouncements: [],
        leaderboard: [],
      });
    }

    const childIds = childLinks.map((cl) => cl.studentId);

    // Get children details
    const childrenData: { childId: number; childName: string; batchName: string; branchName: string }[] = [];
    for (const childId of childIds) {
      const userRow = await db
        .select({
          name: users.name,
          branchName: branches.name,
        })
        .from(users)
        .leftJoin(branches, eq(users.branchId, branches.id))
        .where(eq(users.id, childId))
        .limit(1);

      const batchRow = await db
        .select({ batchName: batches.name })
        .from(batchStudents)
        .innerJoin(batches, eq(batchStudents.batchId, batches.id))
        .where(eq(batchStudents.studentId, childId))
        .limit(1);

      childrenData.push({
        childId,
        childName: userRow[0]?.name ?? "Unknown",
        batchName: batchRow[0]?.batchName ?? "N/A",
        branchName: userRow[0]?.branchName ?? "N/A",
      });
    }

    // Determine selectedChildId
    const queryChildId = c.req.query("childId");
    let selectedChildId: number;
    if (queryChildId && childIds.includes(Number(queryChildId))) {
      selectedChildId = Number(queryChildId);
    } else {
      selectedChildId = childIds[0];
    }

    // Get child's branchId for announcements
    const childUserRow = await db
      .select({ branchId: users.branchId })
      .from(users)
      .where(eq(users.id, selectedChildId))
      .limit(1);
    const childBranchId = childUserRow[0]?.branchId ?? null;

    // Get child's batch IDs
    const childBatchRows = await db
      .select({ batchId: batchStudents.batchId })
      .from(batchStudents)
      .where(eq(batchStudents.studentId, selectedChildId));
    const childBatchIds = childBatchRows.map((r) => r.batchId);

    // 3b. Absence alerts (for selected child) — last 7 days
    let absenceAlert = { hasAbsenceAlert: false, consecutiveAbsences: 0 };
    if (childBatchIds.length > 0) {
      const sevenDaysAgo = new Date(now);
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const sevenDaysAgoStr = sevenDaysAgo.toISOString().split("T")[0];

      const recentAttendance = await db.execute(sql`
        SELECT date, status
        FROM attendance
        WHERE student_id = ${selectedChildId}
          AND batch_id = ANY(${childBatchIds})
          AND date >= ${sevenDaysAgoStr}
          AND date <= ${today}
        ORDER BY date DESC
      `);

      const attRows = (recentAttendance.rows || recentAttendance) as any[];
      let consecutiveAbsences = 0;
      for (const row of attRows) {
        if (row.status === "absent") {
          consecutiveAbsences++;
        } else {
          break;
        }
      }

      absenceAlert = {
        hasAbsenceAlert: consecutiveAbsences >= 3,
        consecutiveAbsences,
      };
    }

    // 3c. Fee overdue alerts (for selected child)
    let feeOverdueAlert: { hasFeeOverdue: boolean; overdueAmount: number | null; monthLabel: string | null } = {
      hasFeeOverdue: false,
      overdueAmount: null,
      monthLabel: null,
    };

    const overdueRows = await db
      .select()
      .from(studentFeesTable)
      .where(
        and(
          eq(studentFeesTable.studentId, selectedChildId),
          eq(studentFeesTable.status, "overdue")
        )
      )
      .orderBy(desc(studentFeesTable.year), desc(studentFeesTable.month))
      .limit(1);

    if (overdueRows.length > 0) {
      const od = overdueRows[0];
      feeOverdueAlert = {
        hasFeeOverdue: true,
        overdueAmount: od.amountDue,
        monthLabel: `${monthNames[od.month - 1]} ${od.year}`,
      };
    }

    // 3d. Weekly report (for selected child)
    // Get Monday of current week
    const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon, ...
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const monday = new Date(now);
    monday.setDate(now.getDate() - diffToMonday);
    const mondayStr = monday.toISOString().split("T")[0];

    let weeklyAttendance = { present: 0, total: 0, percentage: 0 };
    if (childBatchIds.length > 0) {
      const weekAttRows = await db.execute(sql`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'present')::int AS present
        FROM attendance
        WHERE student_id = ${selectedChildId}
          AND batch_id = ANY(${childBatchIds})
          AND date >= ${mondayStr}
          AND date <= ${today}
      `);
      const wr = ((weekAttRows.rows || weekAttRows) as any[])[0];
      if (wr) {
        const total = Number(wr.total);
        const present = Number(wr.present);
        weeklyAttendance = {
          present,
          total,
          percentage: total > 0 ? Math.round((present / total) * 1000) / 10 : 0,
        };
      }
    }

    // Most recent test score for this child
    const lastTestRows = await db
      .select({
        testName: tests.name,
        score: testScores.score,
        totalMarks: tests.totalMarks,
        testDate: tests.testDate,
      })
      .from(testScores)
      .innerJoin(tests, eq(testScores.testId, tests.id))
      .where(eq(testScores.studentId, selectedChildId))
      .orderBy(desc(tests.testDate))
      .limit(1);

    const lastTest = lastTestRows.length > 0
      ? {
          testName: lastTestRows[0].testName,
          score: lastTestRows[0].score,
          totalMarks: lastTestRows[0].totalMarks,
          percentage: lastTestRows[0].totalMarks > 0
            ? Math.round((lastTestRows[0].score / lastTestRows[0].totalMarks) * 1000) / 10
            : 0,
        }
      : null;

    const weeklyReport = { weeklyAttendance, lastTest };

    // 3e. Monthly attendance (for selected child)
    let monthlyAttendance = { present: 0, total: 0, percentage: 0 };
    if (childBatchIds.length > 0) {
      const monthAttRows = await db.execute(sql`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'present')::int AS present
        FROM attendance
        WHERE student_id = ${selectedChildId}
          AND batch_id = ANY(${childBatchIds})
          AND EXTRACT(MONTH FROM date) = ${currentMonth}
          AND EXTRACT(YEAR FROM date) = ${currentYear}
      `);
      const mr = ((monthAttRows.rows || monthAttRows) as any[])[0];
      if (mr) {
        const total = Number(mr.total);
        const present = Number(mr.present);
        monthlyAttendance = {
          present,
          total,
          percentage: total > 0 ? Math.round((present / total) * 1000) / 10 : 0,
        };
      }
    }

    // 3f. Recent test scores (last 5, for selected child)
    const childTestScoreRows = await db
      .select({
        testName: tests.name,
        subject: tests.subject,
        score: testScores.score,
        totalMarks: tests.totalMarks,
        testDate: tests.testDate,
      })
      .from(testScores)
      .innerJoin(tests, eq(testScores.testId, tests.id))
      .where(eq(testScores.studentId, selectedChildId))
      .orderBy(desc(tests.testDate))
      .limit(5);

    const recentTestScores = childTestScoreRows.map((r) => {
      const percentage = r.totalMarks > 0 ? Math.round((r.score / r.totalMarks) * 1000) / 10 : 0;
      return {
        testName: r.testName,
        subject: r.subject,
        score: r.score,
        totalMarks: r.totalMarks,
        percentage,
        testDate: r.testDate,
        isBelowThreshold: percentage < 40,
      };
    });

    // 3g. Fee status (for selected child)
    let childFeeStatus: { status: string; amount: number | null; dueDate: string | null } = {
      status: "none",
      amount: null,
      dueDate: null,
    };

    const childFeeRows = await db
      .select()
      .from(studentFeesTable)
      .where(
        and(
          eq(studentFeesTable.studentId, selectedChildId),
          eq(studentFeesTable.month, currentMonth),
          eq(studentFeesTable.year, currentYear)
        )
      )
      .limit(1);

    if (childFeeRows.length > 0) {
      const f = childFeeRows[0];
      childFeeStatus = {
        status: f.status,
        amount: f.amountDue,
        dueDate: f.dueDate,
      };
    }

    // 3h. Recent announcements (last 3)
    let recentAnnouncements: any[] = [];
    if (childBranchId) {
      const annRows = await db.execute(sql`
        SELECT id, title, body, created_at
        FROM announcements
        WHERE is_active = true
          AND (target_type = 'all' OR (target_type = 'branch' AND target_id = ${childBranchId}))
        ORDER BY created_at DESC
        LIMIT 3
      `);
      recentAnnouncements = ((annRows.rows || annRows) as any[]).map((r: any) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        createdAt: r.created_at,
      }));
    } else {
      const annRows = await db.execute(sql`
        SELECT id, title, body, created_at
        FROM announcements
        WHERE is_active = true AND target_type = 'all'
        ORDER BY created_at DESC
        LIMIT 3
      `);
      recentAnnouncements = ((annRows.rows || annRows) as any[]).map((r: any) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        createdAt: r.created_at,
      }));
    }

    // 3i. Top 10 leaderboard
    const leaderboard = await getTop10Leaderboard();

    return c.json({
      children: childrenData,
      selectedChildId,
      absenceAlert,
      feeOverdueAlert,
      weeklyReport,
      monthlyAttendance,
      recentTestScores,
      feeStatus: childFeeStatus,
      recentAnnouncements,
      leaderboard,
    });
  } catch (err: any) {
    console.error("Parent dashboard error:", err);
    return c.json({ error: "Failed to load parent dashboard" }, 500);
  }
});

export default app;
