import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  feePlans,
  studentFees,
  users,
  branches,
  batches,
  batchStudents,
} from "../../db/schema.ts";
import { eq, and, sql, desc, ilike } from "drizzle-orm";
import { requireSuperadmin } from "../../middleware/requireSuperadmin.ts";

const app = new Hono();

app.use("*", requireSuperadmin);

// Helper: format date as DD/MM/YYYY
function formatDate(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

// ===================== FEE PLAN CRUD =====================

// GET /fee-plans - List all fee plans
app.get("/fee-plans", async (c) => {
  try {
    const isActiveParam = c.req.query("is_active");

    let whereClause;
    if (isActiveParam === "true") {
      whereClause = eq(feePlans.isActive, true);
    } else if (isActiveParam === "false") {
      whereClause = eq(feePlans.isActive, false);
    }

    const plans = await db
      .select()
      .from(feePlans)
      .where(whereClause)
      .orderBy(desc(feePlans.createdAt));

    const formatted = plans.map((p) => ({
      ...p,
      created_at: formatDate(p.createdAt),
      updated_at: formatDate(p.updatedAt),
    }));

    return c.json(formatted);
  } catch (err: any) {
    console.error("Error fetching fee plans:", err);
    return c.json({ error: "Failed to fetch fee plans" }, 500);
  }
});

// POST /fee-plans - Create a new fee plan
app.post("/fee-plans", async (c) => {
  try {
    const body = await c.req.json();
    const { name, course_type, plan_type, amount, discount_percentage } = body;

    // Validation
    if (!name || !plan_type) {
      return c.json({ error: "name and plan_type are required" }, 400);
    }
    if (plan_type !== "monthly" && plan_type !== "yearly") {
      return c.json({ error: "plan_type must be 'monthly' or 'yearly'" }, 400);
    }
    if (!amount || !Number.isInteger(amount) || amount <= 0) {
      return c.json({ error: "amount must be a positive integer" }, 400);
    }

    const [created] = await db
      .insert(feePlans)
      .values({
        name,
        courseType: course_type ?? null,
        planType: plan_type,
        amount,
        discountPercentage: discount_percentage ?? 0,
      })
      .returning();

    return c.json(created, 201);
  } catch (err: any) {
    console.error("Error creating fee plan:", err);
    return c.json({ error: "Failed to create fee plan" }, 500);
  }
});

// PUT /fee-plans/:id - Update fee plan
app.put("/fee-plans/:id", async (c) => {
  try {
    const id = Number(c.req.param("id"));
    if (isNaN(id)) return c.json({ error: "Invalid fee plan ID" }, 400);

    const body = await c.req.json();
    const updateData: Record<string, any> = {};

    if (body.name !== undefined) updateData.name = body.name;
    if (body.course_type !== undefined) updateData.courseType = body.course_type;
    if (body.plan_type !== undefined) {
      if (body.plan_type !== "monthly" && body.plan_type !== "yearly") {
        return c.json({ error: "plan_type must be 'monthly' or 'yearly'" }, 400);
      }
      updateData.planType = body.plan_type;
    }
    if (body.amount !== undefined) updateData.amount = body.amount;
    if (body.discount_percentage !== undefined) updateData.discountPercentage = body.discount_percentage;
    if (body.is_active !== undefined) updateData.isActive = body.is_active;

    updateData.updatedAt = new Date().toISOString();

    const [updated] = await db
      .update(feePlans)
      .set(updateData)
      .where(eq(feePlans.id, id))
      .returning();

    if (!updated) return c.json({ error: "Fee plan not found" }, 404);

    return c.json(updated);
  } catch (err: any) {
    console.error("Error updating fee plan:", err);
    return c.json({ error: "Failed to update fee plan" }, 500);
  }
});

// ===================== STUDENT FEE PLAN ASSIGNMENT =====================

// POST /students/:id/assign-fee-plan - Assign a fee plan to a student
app.post("/students/:id/assign-fee-plan", async (c) => {
  try {
    const studentId = Number(c.req.param("id"));
    if (isNaN(studentId)) return c.json({ error: "Invalid student ID" }, 400);

    const body = await c.req.json();
    const { fee_plan_id, start_month, start_year } = body;

    if (!fee_plan_id || !start_month || !start_year) {
      return c.json({ error: "fee_plan_id, start_month, and start_year are required" }, 400);
    }

    // Validate student exists
    const [student] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, studentId));
    if (!student) return c.json({ error: "Student not found" }, 404);

    // Validate fee plan exists and is active
    const [plan] = await db
      .select()
      .from(feePlans)
      .where(and(eq(feePlans.id, fee_plan_id), eq(feePlans.isActive, true)));
    if (!plan) return c.json({ error: "Fee plan not found or inactive" }, 404);

    // Calculate amount after discount
    const amountDue = Math.round(plan.amount * (100 - (plan.discountPercentage ?? 0)) / 100);

    const monthsToGenerate = plan.planType === "yearly" ? 1 : 12;
    const createdRecords: any[] = [];
    let skippedCount = 0;

    for (let i = 0; i < monthsToGenerate; i++) {
      let m = start_month + i;
      let y = start_year;

      // Wrap months
      while (m > 12) {
        m -= 12;
        y += 1;
      }

      // Check for existing record to avoid duplicates
      const [existing] = await db
        .select({ id: studentFees.id })
        .from(studentFees)
        .where(
          and(
            eq(studentFees.studentId, studentId),
            eq(studentFees.feePlanId, fee_plan_id),
            eq(studentFees.month, m),
            eq(studentFees.year, y)
          )
        );

      if (existing) {
        skippedCount++;
        continue;
      }

      // Due date is 10th of the month
      const dueDate = new Date(y, m - 1, 10).toISOString();

      const [record] = await db
        .insert(studentFees)
        .values({
          studentId,
          feePlanId: fee_plan_id,
          month: m,
          year: y,
          amountDue,
          amountPaid: 0,
          status: "pending",
          dueDate,
        })
        .returning();

      createdRecords.push(record);
    }

    return c.json({
      assigned_count: createdRecords.length,
      skipped_count: skippedCount,
      records: createdRecords,
    }, 201);
  } catch (err: any) {
    console.error("Error assigning fee plan:", err);
    return c.json({ error: "Failed to assign fee plan" }, 500);
  }
});

// ===================== FEE MANAGEMENT =====================

// GET /fees - List all student fees with filters and pagination
app.get("/fees", async (c) => {
  try {
    const branchIdParam = c.req.query("branch_id");
    const batchIdParam = c.req.query("batch_id");
    const monthParam = c.req.query("month");
    const yearParam = c.req.query("year");
    const statusParam = c.req.query("status");
    const searchParam = c.req.query("search");
    const page = Number(c.req.query("page") || "1");
    const limit = Number(c.req.query("limit") || "20");
    const offset = (page - 1) * limit;

    // Build conditions
    const conditions: any[] = [];

    if (monthParam) conditions.push(sql`${studentFees.month} = ${Number(monthParam)}`);
    if (yearParam) conditions.push(sql`${studentFees.year} = ${Number(yearParam)}`);
    if (statusParam) conditions.push(eq(studentFees.status, statusParam));
    if (branchIdParam) conditions.push(eq(users.branchId, Number(branchIdParam)));
    if (batchIdParam) conditions.push(eq(batchStudents.batchId, Number(batchIdParam)));
    if (searchParam) conditions.push(ilike(users.name, `%${searchParam}%`));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Count total
    const [totalResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(studentFees)
      .innerJoin(users, eq(studentFees.studentId, users.id))
      .leftJoin(branches, eq(users.branchId, branches.id))
      .leftJoin(batchStudents, eq(users.id, batchStudents.studentId))
      .leftJoin(batches, eq(batchStudents.batchId, batches.id))
      .leftJoin(feePlans, eq(studentFees.feePlanId, feePlans.id))
      .where(whereClause);

    // Get data with joins
    const data = await db
      .select({
        id: studentFees.id,
        student_name: users.name,
        student_id: studentFees.studentId,
        branch_name: branches.name,
        batch_name: batches.name,
        course_type: feePlans.courseType,
        month: studentFees.month,
        year: studentFees.year,
        amount_due: studentFees.amountDue,
        amount_paid: studentFees.amountPaid,
        status: studentFees.status,
        due_date: studentFees.dueDate,
        paid_date: studentFees.paidDate,
      })
      .from(studentFees)
      .innerJoin(users, eq(studentFees.studentId, users.id))
      .leftJoin(branches, eq(users.branchId, branches.id))
      .leftJoin(batchStudents, eq(users.id, batchStudents.studentId))
      .leftJoin(batches, eq(batchStudents.batchId, batches.id))
      .leftJoin(feePlans, eq(studentFees.feePlanId, feePlans.id))
      .where(whereClause)
      .orderBy(desc(studentFees.year), desc(studentFees.month))
      .limit(limit)
      .offset(offset);

    const formatted = data.map((d) => ({
      ...d,
      due_date: formatDate(d.due_date),
      paid_date: formatDate(d.paid_date),
    }));

    return c.json({
      data: formatted,
      total: totalResult?.count ?? 0,
      page,
      limit,
    });
  } catch (err: any) {
    console.error("Error fetching fees:", err);
    return c.json({ error: "Failed to fetch fees" }, 500);
  }
});

// PUT /fees/:id/mark-paid - Mark a fee as paid
app.put("/fees/:id/mark-paid", async (c) => {
  try {
    const id = Number(c.req.param("id"));
    if (isNaN(id)) return c.json({ error: "Invalid fee ID" }, 400);

    const body = await c.req.json();
    const { amount_paid, paid_date } = body;

    if (amount_paid === undefined || amount_paid === null) {
      return c.json({ error: "amount_paid is required" }, 400);
    }

    const paidDateValue = paid_date ? new Date(paid_date).toISOString() : new Date().toISOString();

    const [updated] = await db
      .update(studentFees)
      .set({
        amountPaid: amount_paid,
        status: "paid",
        paidDate: paidDateValue,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(studentFees.id, id))
      .returning();

    if (!updated) return c.json({ error: "Fee record not found" }, 404);

    return c.json(updated);
  } catch (err: any) {
    console.error("Error marking fee as paid:", err);
    return c.json({ error: "Failed to mark fee as paid" }, 500);
  }
});

// GET /fees/report/:month/:year - Generate fee report
app.get("/fees/report/:month/:year", async (c) => {
  try {
    const month = Number(c.req.param("month"));
    const year = Number(c.req.param("year"));

    if (isNaN(month) || isNaN(year) || month < 1 || month > 12) {
      return c.json({ error: "Invalid month or year" }, 400);
    }

    // Aggregate student fees for this month/year
    const allFees = await db
      .select({
        id: studentFees.id,
        student_id: studentFees.studentId,
        student_name: users.name,
        branch_id: users.branchId,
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
          eq(studentFees.month, month),
          eq(studentFees.year, year)
        )
      );

    // Summary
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

    // Student list
    const students = allFees.map((f) => ({
      student_name: f.student_name,
      branch: f.branch_name ?? "Unknown",
      batch: f.batch_name ?? "Unknown",
      amount_due: f.amount_due,
      amount_paid: f.amount_paid ?? 0,
      status: f.status,
    }));

    return c.json({
      month,
      year,
      summary: {
        total_collected: totalCollected,
        total_pending: totalPending,
        total_overdue: totalOverdue,
        total_students: studentIds.size,
      },
      branch_breakdown: branchBreakdown,
      students,
    });
  } catch (err: any) {
    console.error("Error generating fee report:", err);
    return c.json({ error: "Failed to generate fee report" }, 500);
  }
});

// GET /fees/report/download/:month/:year - Download fee report (same data, frontend handles CSV)
app.get("/fees/report/download/:month/:year", async (c) => {
  try {
    const month = Number(c.req.param("month"));
    const year = Number(c.req.param("year"));

    if (isNaN(month) || isNaN(year) || month < 1 || month > 12) {
      return c.json({ error: "Invalid month or year" }, 400);
    }

    const allFees = await db
      .select({
        id: studentFees.id,
        student_id: studentFees.studentId,
        student_name: users.name,
        branch_id: users.branchId,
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
          eq(studentFees.month, month),
          eq(studentFees.year, year)
        )
      );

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

    const students = allFees.map((f) => ({
      student_name: f.student_name,
      branch: f.branch_name ?? "Unknown",
      batch: f.batch_name ?? "Unknown",
      amount_due: f.amount_due,
      amount_paid: f.amount_paid ?? 0,
      status: f.status,
    }));

    return c.json({
      month,
      year,
      summary: {
        total_collected: totalCollected,
        total_pending: totalPending,
        total_overdue: totalOverdue,
        total_students: studentIds.size,
      },
      branch_breakdown: branchBreakdown,
      students,
    });
  } catch (err: any) {
    console.error("Error downloading fee report:", err);
    return c.json({ error: "Failed to download fee report" }, 500);
  }
});

export default app;
