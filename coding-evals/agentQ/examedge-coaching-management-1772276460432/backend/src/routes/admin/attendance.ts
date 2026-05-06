import { Hono } from "hono";
import { db } from "../../db/index.ts";
import { attendance, batches, batchStudents, branches, users } from "../../db/schema.ts";
import { eq, and, sql, gte, lte } from "drizzle-orm";
import { requireSuperadmin } from "../../middleware/requireSuperadmin.ts";

const app = new Hono();

app.use("*", requireSuperadmin);

// GET /report - Branch-wise attendance report
app.get("/report", async (c) => {
  try {
    const branchIdParam = c.req.query("branch_id");
    const dateFrom = c.req.query("date_from");
    const dateTo = c.req.query("date_to");

    if (!dateFrom || !dateTo) {
      return c.json({ error: "date_from and date_to query parameters are required (YYYY-MM-DD)" }, 400);
    }

    const branchId = branchIdParam ? Number(branchIdParam) : null;

    // Get branches
    let branchFilter = sql`1=1`;
    if (branchId) {
      branchFilter = sql`${branches.id} = ${branchId}`;
    }

    const branchList = await db
      .select({ id: branches.id, name: branches.name })
      .from(branches)
      .where(branchId ? eq(branches.id, branchId) : undefined);

    const result = [];

    for (const branch of branchList) {
      // Get batches in this branch
      const batchList = await db
        .select({ id: batches.id, name: batches.name })
        .from(batches)
        .where(eq(batches.branchId, branch.id));

      let branchTotalStudents = 0;
      let branchTotalPresent = 0;
      let branchTotalRecords = 0;
      const batchResults = [];

      for (const batch of batchList) {
        // Count students in batch
        const [studentCount] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(batchStudents)
          .where(eq(batchStudents.batchId, batch.id));

        const totalStudents = studentCount?.count ?? 0;

        // Get attendance stats for this batch in date range
        const stats = await db
          .select({
            status: attendance.status,
            count: sql<number>`count(*)::int`,
          })
          .from(attendance)
          .where(
            and(
              eq(attendance.batchId, batch.id),
              gte(attendance.date, dateFrom),
              lte(attendance.date, dateTo)
            )
          )
          .groupBy(attendance.status);

        let presentCount = 0;
        let absentCount = 0;
        for (const s of stats) {
          if (s.status === "present") presentCount = s.count;
          if (s.status === "absent") absentCount = s.count;
        }

        const totalRecords = presentCount + absentCount;
        const percentage = totalRecords > 0
          ? Math.round((presentCount / totalRecords) * 1000) / 10
          : 0;

        batchResults.push({
          batch_id: batch.id,
          batch_name: batch.name,
          total_students: totalStudents,
          present_count: presentCount,
          absent_count: absentCount,
          percentage,
        });

        branchTotalStudents += totalStudents;
        branchTotalPresent += presentCount;
        branchTotalRecords += totalRecords;
      }

      const avgPercentage = branchTotalRecords > 0
        ? Math.round((branchTotalPresent / branchTotalRecords) * 1000) / 10
        : 0;

      result.push({
        branch_id: branch.id,
        branch_name: branch.name,
        total_students: branchTotalStudents,
        avg_attendance_percentage: avgPercentage,
        batches: batchResults,
      });
    }

    return c.json(result);
  } catch (err: any) {
    console.error("Error generating attendance report:", err);
    return c.json({ error: "Failed to generate report" }, 500);
  }
});

// GET /export - CSV export
app.get("/export", async (c) => {
  try {
    const branchIdParam = c.req.query("branch_id");
    const dateFrom = c.req.query("date_from");
    const dateTo = c.req.query("date_to");

    if (!dateFrom || !dateTo) {
      return c.json({ error: "date_from and date_to query parameters are required (YYYY-MM-DD)" }, 400);
    }

    const branchId = branchIdParam ? Number(branchIdParam) : null;

    // Build query with joins
    let query = db
      .select({
        branchName: branches.name,
        batchName: batches.name,
        studentName: users.name,
        date: attendance.date,
        status: attendance.status,
      })
      .from(attendance)
      .innerJoin(batches, eq(attendance.batchId, batches.id))
      .innerJoin(branches, eq(batches.branchId, branches.id))
      .innerJoin(users, eq(attendance.studentId, users.id))
      .where(
        and(
          gte(attendance.date, dateFrom),
          lte(attendance.date, dateTo),
          branchId ? eq(branches.id, branchId) : undefined
        )
      )
      .orderBy(branches.name, batches.name, users.name, attendance.date);

    const records = await query;

    // Build CSV
    const csvLines: string[] = ["Branch,Batch,Student Name,Date,Status"];
    for (const r of records) {
      // Escape fields that might contain commas
      const escapeCsv = (val: string) => {
        if (val.includes(",") || val.includes('"') || val.includes("\n")) {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      };
      csvLines.push(
        `${escapeCsv(r.branchName)},${escapeCsv(r.batchName)},${escapeCsv(r.studentName)},${r.date},${r.status}`
      );
    }

    const csv = csvLines.join("\n");

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": 'attachment; filename="attendance_export.csv"',
      },
    });
  } catch (err: any) {
    console.error("Error exporting attendance:", err);
    return c.json({ error: "Failed to export attendance" }, 500);
  }
});

export default app;
