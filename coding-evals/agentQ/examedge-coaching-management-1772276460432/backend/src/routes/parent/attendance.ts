import { Hono } from "hono";
import { db } from "../../db/index.ts";
import { attendance, batches, parentStudents, users, branches } from "../../db/schema.ts";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("parent"));

// GET /children - List linked children
app.get("/children", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const parentId = jwt.app_userId;

    const children = await db
      .select({
        student_id: parentStudents.studentId,
        student_name: users.name,
        branch_name: branches.name,
      })
      .from(parentStudents)
      .innerJoin(users, eq(parentStudents.studentId, users.id))
      .leftJoin(branches, eq(users.branchId, branches.id))
      .where(eq(parentStudents.parentId, parentId));

    return c.json(children);
  } catch (err: any) {
    console.error("Error fetching children:", err);
    return c.json({ error: "Failed to fetch children" }, 500);
  }
});

// GET /:studentId - Get a child's attendance
app.get("/:studentId", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const parentId = jwt.app_userId;
    const studentId = Number(c.req.param("studentId"));
    const month = c.req.query("month");
    const year = c.req.query("year");

    if (isNaN(studentId)) {
      return c.json({ error: "Invalid student ID" }, 400);
    }

    if (!month || !year) {
      return c.json({ error: "month (1-12) and year (YYYY) query parameters are required" }, 400);
    }

    const monthNum = Number(month);
    const yearNum = Number(year);

    if (isNaN(monthNum) || monthNum < 1 || monthNum > 12 || isNaN(yearNum)) {
      return c.json({ error: "Invalid month or year" }, 400);
    }

    // Validate parent-student link
    const [link] = await db
      .select({ id: parentStudents.id })
      .from(parentStudents)
      .where(
        and(
          eq(parentStudents.parentId, parentId),
          eq(parentStudents.studentId, studentId)
        )
      );

    if (!link) {
      return c.json({ error: "You do not have access to this student's data" }, 403);
    }

    // Get attendance records
    const records = await db
      .select({
        date: attendance.date,
        status: attendance.status,
        batch_name: batches.name,
      })
      .from(attendance)
      .innerJoin(batches, eq(attendance.batchId, batches.id))
      .where(
        and(
          eq(attendance.studentId, studentId),
          sql`EXTRACT(MONTH FROM ${attendance.date}) = ${monthNum}`,
          sql`EXTRACT(YEAR FROM ${attendance.date}) = ${yearNum}`
        )
      )
      .orderBy(attendance.date);

    // Calculate summary
    const totalDays = records.length;
    const present = records.filter((r) => r.status === "present").length;
    const absent = records.filter((r) => r.status === "absent").length;
    const percentage = totalDays > 0 ? Math.round((present / totalDays) * 1000) / 10 : 0;

    return c.json({
      records: records.map((r) => ({
        date: r.date,
        status: r.status,
        batch_name: r.batch_name,
      })),
      summary: {
        total_days: totalDays,
        present,
        absent,
        percentage,
      },
    });
  } catch (err: any) {
    console.error("Error fetching child attendance:", err);
    return c.json({ error: "Failed to fetch attendance" }, 500);
  }
});

export default app;
