import { Hono } from "hono";
import { db } from "../../db/index.ts";
import { attendance, batches } from "../../db/schema.ts";
import { eq, and, sql, count } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("student"));

// GET / - Get own attendance records
app.get("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const studentId = jwt.app_userId;
    const month = c.req.query("month");
    const year = c.req.query("year");

    if (!month || !year) {
      return c.json({ error: "month (1-12) and year (YYYY) query parameters are required" }, 400);
    }

    const monthNum = Number(month);
    const yearNum = Number(year);

    if (isNaN(monthNum) || monthNum < 1 || monthNum > 12 || isNaN(yearNum)) {
      return c.json({ error: "Invalid month or year" }, 400);
    }

    // Get attendance records for this student in the given month/year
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
    console.error("Error fetching student attendance:", err);
    return c.json({ error: "Failed to fetch attendance" }, 500);
  }
});

export default app;
