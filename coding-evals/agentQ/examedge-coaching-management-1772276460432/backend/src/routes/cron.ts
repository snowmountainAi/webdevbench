import { Hono } from "hono";
import { db } from "../db/index.ts";
import {
  studentFees,
  notifications,
  feeReports,
  users,
  branches,
  batches,
  batchStudents,
  parentStudents,
  attendance,
  tests,
  testScores,
} from "../db/schema.ts";
import { eq, and, sql, desc } from "drizzle-orm";

const app = new Hono();

// Month names for notification messages
const MONTH_NAMES = [
  "", "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// POST /fee-overdue-check - Daily cron to check overdue fees and send reminders
app.post("/fee-overdue-check", async (c) => {
  try {
    const now = new Date();
    const currentDay = now.getDate();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    // Get all pending fees for current month/year
    const pendingFees = await db
      .select({
        id: studentFees.id,
        studentId: studentFees.studentId,
        month: studentFees.month,
        year: studentFees.year,
        amountDue: studentFees.amountDue,
        status: studentFees.status,
      })
      .from(studentFees)
      .where(
        and(
          eq(studentFees.status, "pending"),
          eq(studentFees.month, currentMonth),
          eq(studentFees.year, currentYear)
        )
      );

    let processed = 0;
    let remindersSent = 0;
    let markedOverdue = 0;

    for (const fee of pendingFees) {
      processed++;
      const monthName = MONTH_NAMES[fee.month] || `Month ${fee.month}`;

      // Find parents of this student via parentStudents table
      const parentLinks = await db
        .select({ parentId: parentStudents.parentId })
        .from(parentStudents)
        .where(eq(parentStudents.studentId, fee.studentId));

      if (currentDay >= 20) {
        // Mark as overdue
        await db
          .update(studentFees)
          .set({ status: "overdue", updatedAt: new Date().toISOString() })
          .where(eq(studentFees.id, fee.id));
        markedOverdue++;

        // Send overdue notification to each parent
        for (const pl of parentLinks) {
          // Check for duplicate notification
          const [existingNotif] = await db
            .select({ id: notifications.id })
            .from(notifications)
            .where(
              and(
                eq(notifications.userId, pl.parentId),
                eq(notifications.type, "fee_overdue"),
                sql`${notifications.metadata}->>'related_id' = ${String(fee.id)}`
              )
            );

          if (!existingNotif) {
            await db.insert(notifications).values({
              userId: pl.parentId,
              type: "fee_overdue",
              title: "Fee Overdue",
              message: `Fee for ${monthName} ${fee.year} is overdue. Please contact administration.`,
              isRead: false,
              metadata: { related_id: fee.id, related_type: "fee" },
            });
            remindersSent++;
          }
        }
      } else if (currentDay >= 10) {
        // Send reminder notification to each parent
        for (const pl of parentLinks) {
          // Check for duplicate notification
          const [existingNotif] = await db
            .select({ id: notifications.id })
            .from(notifications)
            .where(
              and(
                eq(notifications.userId, pl.parentId),
                eq(notifications.type, "fee_reminder"),
                sql`${notifications.metadata}->>'related_id' = ${String(fee.id)}`
              )
            );

          if (!existingNotif) {
            await db.insert(notifications).values({
              userId: pl.parentId,
              type: "fee_reminder",
              title: "Fee Reminder",
              message: `Fee for ${monthName} ${fee.year} is due. Please pay by the 20th.`,
              isRead: false,
              metadata: { related_id: fee.id, related_type: "fee" },
            });
            remindersSent++;
          }
        }
      }
    }

    return c.json({
      processed,
      reminders_sent: remindersSent,
      marked_overdue: markedOverdue,
    });
  } catch (err: any) {
    console.error("Error in fee overdue check:", err);
    return c.json({ error: "Failed to run fee overdue check" }, 500);
  }
});

// POST /generate-monthly-fee-report - Runs on 1st of every month for previous month
app.post("/generate-monthly-fee-report", async (c) => {
  try {
    const now = new Date();
    let prevMonth = now.getMonth(); // getMonth() is 0-indexed, so current month - 1 in 0-indexed = previous month in 1-indexed
    let prevYear = now.getFullYear();

    // If current month is January (0), previous is December (12) of previous year
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear -= 1;
    }

    // Get all student fees for previous month/year
    const allFees = await db
      .select({
        id: studentFees.id,
        student_id: studentFees.studentId,
        student_name: users.name,
        branch_name: branches.name,
        batch_name: batches.name,
        amount_due: studentFees.amountDue,
        amount_paid: studentFees.amountPaid,
        status: studentFees.status,
      })
      .from(studentFees)
      .innerJoin(users, eq(studentFees.studentId, users.id))
      .leftJoin(branches, eq(users.branchId, branches.id))
      .leftJoin(batchStudents, eq(users.id, batchStudents.studentId))
      .leftJoin(batches, eq(batchStudents.batchId, batches.id))
      .where(
        and(
          eq(studentFees.month, prevMonth),
          eq(studentFees.year, prevYear)
        )
      );

    // Summary calculations
    let totalCollected = 0;
    let totalPending = 0;
    let totalOverdue = 0;
    const studentIds = new Set<number>();

    for (const f of allFees) {
      studentIds.add(f.student_id);
      if (f.status === "paid") totalCollected += f.amount_paid ?? 0;
      if (f.status === "pending") totalPending += f.amount_due;
      if (f.status === "overdue") totalOverdue += f.amount_due;
    }

    // Branch breakdown
    const branchMap = new Map<string, { collected: number; pending: number; overdue: number; studentIds: Set<number> }>();
    for (const f of allFees) {
      const branchName = f.branch_name ?? "Unknown";
      if (!branchMap.has(branchName)) {
        branchMap.set(branchName, { collected: 0, pending: 0, overdue: 0, studentIds: new Set() });
      }
      const b = branchMap.get(branchName)!;
      b.studentIds.add(f.student_id);
      if (f.status === "paid") b.collected += f.amount_paid ?? 0;
      if (f.status === "pending") b.pending += f.amount_due;
      if (f.status === "overdue") b.overdue += f.amount_due;
    }

    const branchBreakdown = Array.from(branchMap.entries()).map(([branch_name, data]) => ({
      branch_name,
      collected: data.collected,
      pending: data.pending,
      overdue: data.overdue,
      student_count: data.studentIds.size,
    }));

    // Student details
    const studentDetails = allFees.map((f) => ({
      student_name: f.student_name,
      branch: f.branch_name ?? "Unknown",
      batch: f.batch_name ?? "Unknown",
      amount_due: f.amount_due,
      amount_paid: f.amount_paid ?? 0,
      status: f.status,
    }));

    const reportData = {
      month: prevMonth,
      year: prevYear,
      summary: {
        total_collected: totalCollected,
        total_pending: totalPending,
        total_overdue: totalOverdue,
        total_students: studentIds.size,
      },
      branch_breakdown: branchBreakdown,
      students: studentDetails,
    };

    const reportDataStr = JSON.stringify(reportData);

    // Idempotent: check if report already exists
    const [existing] = await db
      .select({ id: feeReports.id })
      .from(feeReports)
      .where(
        and(
          eq(feeReports.month, prevMonth),
          eq(feeReports.year, prevYear)
        )
      );

    if (existing) {
      // Update existing report
      await db
        .update(feeReports)
        .set({
          reportData: reportDataStr,
          generatedAt: new Date().toISOString(),
        })
        .where(eq(feeReports.id, existing.id));
    } else {
      // Insert new report
      await db.insert(feeReports).values({
        month: prevMonth,
        year: prevYear,
        reportData: reportDataStr,
      });
    }

    return c.json({
      month: prevMonth,
      year: prevYear,
      status: "generated",
      summary: {
        total_collected: totalCollected,
        total_pending: totalPending,
        total_overdue: totalOverdue,
      },
    });
  } catch (err: any) {
    console.error("Error generating monthly fee report:", err);
    return c.json({ error: "Failed to generate monthly fee report" }, 500);
  }
});

// POST /weekly-parent-report - Weekly cron to send parent reports about student progress
app.post("/weekly-parent-report", async (c) => {
  try {
    // Find all active parents
    const activeParents = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(
        and(
          eq(users.appRole, "parent"),
          eq(users.isActive, true)
        )
      );

    let reportsGenerated = 0;
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const sevenDaysAgoStr = sevenDaysAgo.toISOString().split("T")[0]; // YYYY-MM-DD

    for (const parent of activeParents) {
      // Find linked students (active only)
      const linkedStudents = await db
        .select({
          studentId: parentStudents.studentId,
          studentName: users.name,
        })
        .from(parentStudents)
        .innerJoin(users, eq(parentStudents.studentId, users.id))
        .where(
          and(
            eq(parentStudents.parentId, parent.id),
            eq(users.isActive, true)
          )
        );

      for (const student of linkedStudents) {
        // a. Calculate attendance for past 7 days
        const attendanceRows = await db
          .select({
            status: attendance.status,
          })
          .from(attendance)
          .where(
            and(
              eq(attendance.studentId, student.studentId),
              sql`${attendance.date} >= ${sevenDaysAgoStr}`
            )
          );

        const totalAttendance = attendanceRows.length;
        const presentCount = attendanceRows.filter((r) => r.status === "present").length;
        const attendancePercentage =
          totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : null;

        // b. Get most recent test score
        const [latestScore] = await db
          .select({
            testName: tests.name,
            score: testScores.score,
            totalMarks: tests.totalMarks,
            testDate: tests.testDate,
          })
          .from(testScores)
          .innerJoin(tests, eq(testScores.testId, tests.id))
          .where(eq(testScores.studentId, student.studentId))
          .orderBy(desc(tests.testDate))
          .limit(1);

        let lastTest: { name: string; score: number; total: number; percentage: number } | null = null;
        if (latestScore) {
          lastTest = {
            name: latestScore.testName,
            score: latestScore.score,
            total: latestScore.totalMarks,
            percentage: latestScore.totalMarks > 0
              ? Math.round((latestScore.score / latestScore.totalMarks) * 100)
              : 0,
          };
        }

        // c. Build notification message
        let message = "";
        if (attendancePercentage !== null) {
          message += `Attendance: ${attendancePercentage}% this week.`;
        } else {
          message += "Attendance: No data this week.";
        }
        if (lastTest) {
          message += ` Last test: ${lastTest.name} - ${lastTest.score}/${lastTest.total} (${lastTest.percentage}%)`;
        } else {
          message += " No recent tests.";
        }

        // d. Create notification for the parent
        await db.insert(notifications).values({
          userId: parent.id,
          type: "weekly_report",
          title: `Weekly Report for ${student.studentName}`,
          message,
          isRead: false,
          metadata: {
            student_id: student.studentId,
            student_name: student.studentName,
            attendance_percentage: attendancePercentage,
            last_test: lastTest,
          },
        });

        reportsGenerated++;
      }
    }

    return c.json({
      success: true,
      reportsGenerated,
      message: "Weekly parent reports generated",
    });
  } catch (err: any) {
    console.error("Error generating weekly parent reports:", err);
    return c.json({ error: "Failed to generate weekly parent reports" }, 500);
  }
});

export default app;
