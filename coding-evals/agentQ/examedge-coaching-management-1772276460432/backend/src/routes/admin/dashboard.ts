import { Hono } from "hono";
import { db } from "../../db/index.ts";
import { users, branches, batches, batchStudents, batchTeachers, tests, studentFees } from "../../db/schema.ts";
import { eq, and, sql, desc, gte } from "drizzle-orm";
import { requireSuperadmin } from "../../middleware/requireSuperadmin.ts";

const app = new Hono();

app.use("*", requireSuperadmin);

// GET / - Admin dashboard aggregated statistics
app.get("/", async (c) => {
  try {
    // 1. Total active students
    const [{ count: totalStudents }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.appRole, "student"), eq(users.isActive, true)));

    // 2. Total active teachers
    const [{ count: totalTeachers }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.appRole, "teacher"), eq(users.isActive, true)));

    // 3. Total active parents
    const [{ count: totalParents }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.appRole, "parent"), eq(users.isActive, true)));

    // 4. Total active branches
    const [{ count: totalBranches }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(branches)
      .where(eq(branches.isActive, true));

    // 5. Branch-wise students: active branches -> batches -> batchStudents -> users (active students)
    const branchWiseStudentsResult = await db.execute(sql`
      SELECT
        b.id AS "branchId",
        b.name AS "branchName",
        COUNT(DISTINCT bs.student_id)::int AS "count"
      FROM branches b
      LEFT JOIN batches bt ON bt.branch_id = b.id
      LEFT JOIN batch_students bs ON bs.batch_id = bt.id
      LEFT JOIN users u ON u.id = bs.student_id AND u.is_active = true AND u.app_role = 'student'
      WHERE b.is_active = true
      GROUP BY b.id, b.name
      ORDER BY b.name
    `);
    const branchWiseStudents = (branchWiseStudentsResult.rows || branchWiseStudentsResult) as any[];

    // 6. Branch-wise teachers: active branches -> batches -> batchTeachers -> users (active teachers)
    const branchWiseTeachersResult = await db.execute(sql`
      SELECT
        b.id AS "branchId",
        b.name AS "branchName",
        COUNT(DISTINCT bte.teacher_id)::int AS "count"
      FROM branches b
      LEFT JOIN batches bt ON bt.branch_id = b.id
      LEFT JOIN batch_teachers bte ON bte.batch_id = bt.id
      LEFT JOIN users u ON u.id = bte.teacher_id AND u.is_active = true AND u.app_role = 'teacher'
      WHERE b.is_active = true
      GROUP BY b.id, b.name
      ORDER BY b.name
    `);
    const branchWiseTeachers = (branchWiseTeachersResult.rows || branchWiseTeachersResult) as any[];

    // 10. Recent users - last 5 created
    const recentUsersData = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        appRole: users.appRole,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(5);

    // 11. Upcoming tests - next 5 tests from today
    const upcomingTestsResult = await db.execute(sql`
      SELECT
        t.id,
        t.name,
        t.test_date AS "date",
        t.subject,
        b.name AS "batch"
      FROM tests t
      INNER JOIN batches b ON t.batch_id = b.id
      WHERE t.test_date >= CURRENT_DATE
        AND t.is_active = true
      ORDER BY t.test_date ASC
      LIMIT 5
    `);
    const upcomingTests = (upcomingTestsResult.rows || upcomingTestsResult) as any[];

    // 12. Fee collection summary from student_fees
    const feeCollectionResult = await db.execute(sql`
      SELECT
        COALESCE(SUM(CASE WHEN status = 'paid' THEN amount_paid ELSE 0 END), 0)::int AS "totalCollected",
        COALESCE(SUM(CASE WHEN status = 'pending' THEN (amount_due - COALESCE(amount_paid, 0)) ELSE 0 END), 0)::int AS "totalPending",
        COALESCE(SUM(CASE WHEN status = 'overdue' THEN (amount_due - COALESCE(amount_paid, 0)) ELSE 0 END), 0)::int AS "totalOverdue"
      FROM student_fees
    `);
    const feeRow = ((feeCollectionResult.rows || feeCollectionResult) as any[])[0] || {
      totalCollected: 0,
      totalPending: 0,
      totalOverdue: 0,
    };

    // 13. Branch-wise fee collection
    const branchWiseFeeResult = await db.execute(sql`
      SELECT
        br.id AS "branchId",
        br.name AS "branchName",
        COALESCE(SUM(CASE WHEN sf.status = 'paid' THEN sf.amount_paid ELSE 0 END), 0)::int AS "collected",
        COALESCE(SUM(CASE WHEN sf.status IN ('pending', 'overdue') THEN (sf.amount_due - COALESCE(sf.amount_paid, 0)) ELSE 0 END), 0)::int AS "pending"
      FROM branches br
      LEFT JOIN batches bt ON bt.branch_id = br.id
      LEFT JOIN batch_students bs ON bs.batch_id = bt.id
      LEFT JOIN student_fees sf ON sf.student_id = bs.student_id
      WHERE br.is_active = true
      GROUP BY br.id, br.name
      ORDER BY br.name
    `);
    const branchWiseFees = (branchWiseFeeResult.rows || branchWiseFeeResult) as any[];

    return c.json({
      totalStudents,
      totalTeachers,
      totalParents,
      totalBranches,
      branchWiseStudents,
      branchWiseTeachers,
      branchAttendance: [],
      feeCollection: {
        totalCollected: feeRow.totalCollected ?? 0,
        totalPending: feeRow.totalPending ?? 0,
        totalOverdue: feeRow.totalOverdue ?? 0,
        branchWise: branchWiseFees,
      },
      upcomingTests,
      recentUsers: recentUsersData,
    });
  } catch (error: any) {
    console.error("Dashboard stats error:", error);
    return c.json({ error: "Failed to fetch dashboard statistics" }, 500);
  }
});

export default app;
