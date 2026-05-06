import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  attendance,
  batches,
  batchTeachers,
  batchStudents,
  users,
  parentStudents,
  notifications,
} from "../../db/schema.ts";
import { eq, and, sql, inArray } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("teacher"));

// === Helper: Check consecutive absences and notify parents ===
async function checkConsecutiveAbsences(
  studentId: number,
  batchId: number,
  dateStr: string
) {
  try {
    // Parse the given date
    const d = new Date(dateStr);
    const d1 = new Date(d);
    d1.setDate(d1.getDate() - 2);
    const d2 = new Date(d);
    d2.setDate(d2.getDate() - 1);

    const fmt = (dt: Date) => dt.toISOString().split("T")[0];
    const date0 = fmt(d1); // date - 2
    const date1 = fmt(d2); // date - 1
    const date2 = dateStr; // date

    // Query how many of these 3 dates the student was absent
    const absentRecords = await db
      .select({ id: attendance.id })
      .from(attendance)
      .where(
        and(
          eq(attendance.studentId, studentId),
          eq(attendance.batchId, batchId),
          eq(attendance.status, "absent"),
          inArray(attendance.date, [date0, date1, date2])
        )
      );

    if (absentRecords.length !== 3) return;

    // 3 consecutive absences detected - notify parent(s)
    const parentLinks = await db
      .select({ parentId: parentStudents.parentId })
      .from(parentStudents)
      .where(eq(parentStudents.studentId, studentId));

    if (parentLinks.length === 0) return;

    // Get student name
    const [student] = await db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, studentId));

    const studentName = student?.name ?? "Student";

    // Format dates as DD/MM/YYYY
    const fmtDisplay = (ds: string) => {
      const parts = ds.split("-");
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    };

    const message = `${studentName} has been absent for 3 consecutive days (${fmtDisplay(date0)} - ${fmtDisplay(date2)})`;

    for (const { parentId } of parentLinks) {
      // Check if notification already exists
      const existing = await db
        .select({ id: notifications.id })
        .from(notifications)
        .where(
          and(
            eq(notifications.userId, parentId),
            eq(notifications.type, "absence_alert"),
            sql`${notifications.metadata}->>'student_id' = ${String(studentId)}`,
            sql`${notifications.metadata}->>'end_date' = ${date2}`
          )
        );

      if (existing.length > 0) continue;

      // Insert notification
      await db.insert(notifications).values({
        userId: parentId,
        type: "absence_alert",
        title: "Absence Alert",
        message,
        isRead: false,
        metadata: {
          student_id: studentId,
          start_date: date0,
          end_date: date2,
          batch_id: batchId,
        },
      });
    }
  } catch (err) {
    console.error("Error checking consecutive absences:", err);
  }
}

// GET /batches - List batches assigned to this teacher
app.get("/batches", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = jwt.app_userId;
    const branchId = jwt.app_branchId;

    const results = await db
      .select({
        id: batches.id,
        name: batches.name,
        branchId: batches.branchId,
        description: batches.description,
        isActive: batches.isActive,
        createdAt: batches.createdAt,
      })
      .from(batchTeachers)
      .innerJoin(batches, eq(batchTeachers.batchId, batches.id))
      .where(
        and(
          eq(batchTeachers.teacherId, teacherId),
          branchId ? eq(batches.branchId, branchId) : undefined
        )
      );

    return c.json(results);
  } catch (err: any) {
    console.error("Error fetching teacher batches:", err);
    return c.json({ error: "Failed to fetch batches" }, 500);
  }
});

// GET /:batchId - Get attendance for a specific batch on a date
app.get("/:batchId", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = jwt.app_userId;
    const batchId = Number(c.req.param("batchId"));
    const date = c.req.query("date");

    if (!date) {
      return c.json({ error: "date query parameter is required (YYYY-MM-DD)" }, 400);
    }

    if (isNaN(batchId)) {
      return c.json({ error: "Invalid batch ID" }, 400);
    }

    // Validate teacher is assigned to this batch
    const [assignment] = await db
      .select({ id: batchTeachers.id })
      .from(batchTeachers)
      .where(
        and(
          eq(batchTeachers.batchId, batchId),
          eq(batchTeachers.teacherId, teacherId)
        )
      );

    if (!assignment) {
      return c.json({ error: "You are not assigned to this batch" }, 403);
    }

    // Get all students in this batch, left join attendance for the date
    const results = await db
      .select({
        student_id: batchStudents.studentId,
        student_name: users.name,
        status: attendance.status,
      })
      .from(batchStudents)
      .innerJoin(users, eq(batchStudents.studentId, users.id))
      .leftJoin(
        attendance,
        and(
          eq(attendance.studentId, batchStudents.studentId),
          eq(attendance.batchId, batchId),
          eq(attendance.date, date)
        )
      )
      .where(eq(batchStudents.batchId, batchId));

    return c.json(
      results.map((r) => ({
        student_id: r.student_id,
        student_name: r.student_name,
        status: r.status ?? null,
      }))
    );
  } catch (err: any) {
    console.error("Error fetching batch attendance:", err);
    return c.json({ error: "Failed to fetch attendance" }, 500);
  }
});

// POST /mark - Mark/update attendance for a batch
app.post("/mark", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = jwt.app_userId;
    const branchId = jwt.app_branchId;
    const body = await c.req.json();

    const { batch_id, date, records } = body;

    if (!batch_id || !date || !records || !Array.isArray(records)) {
      return c.json(
        { error: "batch_id, date (YYYY-MM-DD), and records array are required" },
        400
      );
    }

    // Validate teacher is assigned to this batch
    const [assignment] = await db
      .select({ id: batchTeachers.id })
      .from(batchTeachers)
      .where(
        and(
          eq(batchTeachers.batchId, batch_id),
          eq(batchTeachers.teacherId, teacherId)
        )
      );

    if (!assignment) {
      return c.json({ error: "You are not assigned to this batch" }, 403);
    }

    // Validate batch is in teacher's branch
    if (branchId) {
      const [batch] = await db
        .select({ branchId: batches.branchId })
        .from(batches)
        .where(eq(batches.id, batch_id));

      if (!batch || batch.branchId !== branchId) {
        return c.json({ error: "Batch is not in your branch" }, 403);
      }
    }

    // Upsert each record
    let markedCount = 0;
    const absentStudents: { studentId: number; date: string }[] = [];

    for (const record of records) {
      const { student_id, status } = record;
      if (!student_id || !["present", "absent"].includes(status)) continue;

      await db
        .insert(attendance)
        .values({
          batchId: batch_id,
          studentId: student_id,
          date,
          status,
          markedBy: teacherId,
        })
        .onConflictDoUpdate({
          target: [attendance.batchId, attendance.studentId, attendance.date],
          set: {
            status,
            markedBy: teacherId,
            updatedAt: new Date().toISOString(),
          },
        });

      markedCount++;

      if (status === "absent") {
        absentStudents.push({ studentId: student_id, date });
      }
    }

    // Check consecutive absences for absent students (async, non-blocking)
    for (const { studentId, date: d } of absentStudents) {
      await checkConsecutiveAbsences(studentId, batch_id, d);
    }

    return c.json({ success: true, marked: markedCount });
  } catch (err: any) {
    console.error("Error marking attendance:", err);
    return c.json({ error: "Failed to mark attendance" }, 500);
  }
});

export default app;
